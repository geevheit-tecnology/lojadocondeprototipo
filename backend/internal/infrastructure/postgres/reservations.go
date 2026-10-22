package postgres

import (
	"context"
	"time"
)

// ExpireReservations shares the order row lock used by payment settlement and
// manual cancellation. Each batch is atomic and safe to retry across API replicas.
func (r OrderRepository) ExpireReservations(ctx context.Context, now time.Time) (int64, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	rows, err := tx.QueryContext(ctx, `SELECT o.id FROM orders o
		WHERE o.status='PENDING_PAYMENT' AND NOT o.payment_review AND o.reservation_expires_at <= $1
		AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='APPROVED')
		ORDER BY o.reservation_expires_at,o.id LIMIT 100 FOR UPDATE OF o SKIP LOCKED`, now)
	if err != nil {
		return 0, err
	}
	var ids []string
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			rows.Close()
			return 0, err
		}
		ids = append(ids, id)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return 0, err
	}
	if len(ids) == 0 {
		return 0, nil
	}
	// Aggregate quantities so multiple orders containing the same SKU restore all
	// units. Lock inventory in stable order to avoid cross-batch lock inversions.
	_, err = tx.ExecContext(ctx, `SELECT product_variant_id FROM inventory WHERE product_variant_id IN
		(SELECT product_variant_id FROM order_items WHERE order_id=ANY($1::uuid[])) ORDER BY product_variant_id FOR UPDATE`, ids)
	if err != nil {
		return 0, err
	}
	_, err = tx.ExecContext(ctx, `UPDATE inventory i SET quantity=i.quantity+reserved.quantity,updated_at=now()
		FROM (SELECT product_variant_id,sum(quantity)::integer AS quantity FROM order_items WHERE order_id=ANY($1::uuid[]) GROUP BY product_variant_id) reserved
		WHERE i.product_variant_id=reserved.product_variant_id`, ids)
	if err != nil {
		return 0, err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO inventory_movements(product_variant_id,type,quantity,reference_id)
		SELECT product_variant_id,'cancelamento',quantity,order_id FROM order_items WHERE order_id=ANY($1::uuid[])`, ids)
	if err != nil {
		return 0, err
	}
	_, err = tx.ExecContext(ctx, `UPDATE orders SET status='CANCELLED',updated_at=now() WHERE id=ANY($1::uuid[])`, ids)
	if err != nil {
		return 0, err
	}
	if err = tx.Commit(); err != nil {
		return 0, err
	}
	return int64(len(ids)), nil
}
