package postgres

import (
	"context"
	"database/sql"
	"errors"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/sqltx"
	"sort"
)

type OrderRepository struct{ db *sql.DB }

func NewOrderRepository(db *sql.DB) OrderRepository { return OrderRepository{db: db} }

// The idempotency lock serializes concurrent retries before reserving stock.
func (r OrderRepository) Save(ctx context.Context, order domain.Order) (domain.Order, error) {
	tx, err := sqltx.Begin(ctx, r.db)
	if err != nil {
		return domain.Order{}, err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, order.IdempotencyKey); err != nil {
		return domain.Order{}, err
	}
	var existingID string
	err = tx.QueryRowContext(ctx, `SELECT id FROM orders WHERE idempotency_key=$1`, order.IdempotencyKey).Scan(&existingID)
	if err == nil {
		if existingID != order.ID {
			tx.Rollback()
			existing, findErr := r.FindByID(ctx, existingID)
			if findErr != nil {
				return domain.Order{}, findErr
			}
			if !existing.SameCheckoutRequest(order) {
				return domain.Order{}, domain.ErrIdempotencyConflict
			}
			return existing, nil
		}
		var previous domain.OrderStatus
		var review bool
		if err = tx.QueryRowContext(ctx, `SELECT status,payment_review FROM orders WHERE id=$1 FOR UPDATE`, order.ID).Scan(&previous, &review); err != nil {
			return domain.Order{}, err
		}
		if review && previous != order.Status {
			return domain.Order{}, errors.New("order requires payment review")
		}
		if previous != order.Status {
			old := domain.Order{Status: previous}
			if err = old.TransitionTo(order.Status); err != nil {
				return domain.Order{}, err
			}
			if order.Status == domain.OrderCancelled || order.Status == domain.OrderRefunded {
				_, err = tx.ExecContext(ctx, `UPDATE inventory i SET quantity=i.quantity+oi.quantity,updated_at=now() FROM order_items oi WHERE oi.order_id=$1 AND oi.product_variant_id=i.product_variant_id`, order.ID)
				if err != nil {
					return domain.Order{}, err
				}
				_, err = tx.ExecContext(ctx, `INSERT INTO inventory_movements(product_variant_id,type,quantity,reference_id) SELECT product_variant_id,'cancelamento',quantity,order_id FROM order_items WHERE order_id=$1`, order.ID)
				if err != nil {
					return domain.Order{}, err
				}
			}
			if _, err = tx.ExecContext(ctx, `UPDATE orders SET status=$2,updated_at=now() WHERE id=$1`, order.ID, order.Status); err != nil {
				return domain.Order{}, err
			}
		}
	} else if errors.Is(err, sql.ErrNoRows) {
		// Catalog writers lock product then variant then inventory. Use that same
		// order and stable IDs to validate the quoted price before reserving stock.
		items := append([]domain.OrderItem(nil), order.Items...)
		sort.Slice(items, func(i, j int) bool {
			if items[i].ProductID == items[j].ProductID {
				return items[i].VariantID < items[j].VariantID
			}
			return items[i].ProductID < items[j].ProductID
		})
		for _, item := range items {
			var unit int64
			err = tx.QueryRowContext(ctx, `SELECT COALESCE(v.price_cents,CASE WHEN p.promotional_price_cents > 0 AND p.promotional_price_cents < p.price_cents THEN p.promotional_price_cents ELSE p.price_cents END)
				FROM products p JOIN product_variants v ON v.product_id=p.id WHERE p.id=$1 AND v.id=$2 AND p.status='PUBLISHED' AND p.deleted_at IS NULL FOR SHARE OF p,v`, item.ProductID, item.VariantID).Scan(&unit)
			if err != nil || unit != item.UnitCents {
				return domain.Order{}, errors.New("catalog changed; reload before checkout")
			}
		}
		_, err = tx.ExecContext(ctx, `INSERT INTO orders(id,number,status,subtotal_cents,shipping_cents,discount_cents,total_cents,idempotency_key,customer_name,customer_email,customer_phone,address) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, order.ID, order.Number, order.Status, order.SubtotalCents, order.ShippingCents, order.DiscountCents, order.TotalCents, order.IdempotencyKey, order.CustomerName, order.CustomerEmail, order.CustomerPhone, order.Address)
		if err != nil {
			return domain.Order{}, err
		}
		for _, item := range items {
			result, e := tx.ExecContext(ctx, `UPDATE inventory SET quantity=quantity-$2,updated_at=now() WHERE product_variant_id=$1 AND quantity >= $2`, item.VariantID, item.Quantity)
			if e != nil {
				return domain.Order{}, e
			}
			n, e := result.RowsAffected()
			if e != nil {
				return domain.Order{}, e
			}
			if n != 1 {
				return domain.Order{}, errors.New("insufficient stock")
			}
			_, err = tx.ExecContext(ctx, `INSERT INTO order_items(order_id,product_variant_id,name,sku,quantity,unit_cents,total_cents) VALUES($1,$2,$3,$4,$5,$6,$7)`, order.ID, item.VariantID, item.Name, item.SKU, item.Quantity, item.UnitCents, item.TotalCents)
			if err != nil {
				return domain.Order{}, err
			}
			_, err = tx.ExecContext(ctx, `INSERT INTO inventory_movements(product_variant_id,type,quantity,reference_id) VALUES($1,'venda',$2,$3)`, item.VariantID, -item.Quantity, order.ID)
			if err != nil {
				return domain.Order{}, err
			}
		}
	} else {
		return domain.Order{}, err
	}
	if err = tx.Commit(); err != nil {
		return domain.Order{}, err
	}
	return order, nil
}

const orderColumns = `id,number,status,customer_name,customer_email,customer_phone,address,subtotal_cents,shipping_cents,discount_cents,total_cents,idempotency_key,created_at,payment_review`

func scanOrder(row interface{ Scan(...any) error }) (domain.Order, error) {
	var o domain.Order
	err := row.Scan(&o.ID, &o.Number, &o.Status, &o.CustomerName, &o.CustomerEmail, &o.CustomerPhone, &o.Address, &o.SubtotalCents, &o.ShippingCents, &o.DiscountCents, &o.TotalCents, &o.IdempotencyKey, &o.CreatedAt, &o.PaymentReview)
	return o, err
}
func (r OrderRepository) FindByID(ctx context.Context, id string) (domain.Order, error) {
	return r.findOne(ctx, "id=$1", id)
}
func (r OrderRepository) FindByIdempotencyKey(ctx context.Context, key string) (domain.Order, bool, error) {
	o, err := r.findOne(ctx, "idempotency_key=$1", key)
	if errors.Is(err, sql.ErrNoRows) {
		return o, false, nil
	}
	return o, err == nil, err
}
func (r OrderRepository) findOne(ctx context.Context, where string, arg any) (domain.Order, error) {
	o, err := scanOrder(r.db.QueryRowContext(ctx, `SELECT `+orderColumns+` FROM orders WHERE `+where, arg))
	if err != nil {
		return o, err
	}
	rows, err := r.db.QueryContext(ctx, `SELECT v.product_id,i.product_variant_id,i.name,i.sku,i.quantity,i.unit_cents,i.total_cents FROM order_items i JOIN product_variants v ON v.id=i.product_variant_id WHERE order_id=$1`, o.ID)
	if err != nil {
		return o, err
	}
	defer rows.Close()
	for rows.Next() {
		var i domain.OrderItem
		if err = rows.Scan(&i.ProductID, &i.VariantID, &i.Name, &i.SKU, &i.Quantity, &i.UnitCents, &i.TotalCents); err != nil {
			return o, err
		}
		o.Items = append(o.Items, i)
	}
	return o, rows.Err()
}
func (r OrderRepository) List(ctx context.Context) ([]domain.Order, error) {
	rows, err := r.db.QueryContext(ctx, `SELECT `+orderColumns+` FROM orders ORDER BY created_at DESC LIMIT 200`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Order{}
	for rows.Next() {
		o, e := scanOrder(rows)
		if e != nil {
			return nil, e
		}
		out = append(out, o)
	}
	return out, rows.Err()
}
