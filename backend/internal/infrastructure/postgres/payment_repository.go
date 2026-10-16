package postgres

import (
	"context"
	"database/sql"
	"fmt"
	"lojado-conde/backend/internal/domain"
)

type PaymentRepository struct{ db *sql.DB }

func NewPaymentRepository(db *sql.DB) PaymentRepository { return PaymentRepository{db: db} }
func (r PaymentRepository) Save(ctx context.Context, p domain.Payment) (domain.Payment, error) {
	if p.ID == "" {
		p.ID = domain.NewID()
	}
	_, err := r.db.ExecContext(ctx, `INSERT INTO payments(id,order_id,method,status,amount_cents,gateway_ref,checkout_url) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET status=EXCLUDED.status,gateway_ref=EXCLUDED.gateway_ref,checkout_url=CASE WHEN EXCLUDED.checkout_url='' THEN payments.checkout_url ELSE EXCLUDED.checkout_url END WHERE payments.order_id=EXCLUDED.order_id AND payments.amount_cents=EXCLUDED.amount_cents AND payments.status!='APPROVED'`, p.ID, p.OrderID, p.Method, p.Status, p.AmountCents, p.GatewayRef, p.CheckoutURL)
	return p, err
}
func (r PaymentRepository) FindByID(ctx context.Context, id string) (domain.Payment, error) {
	var p domain.Payment
	err := r.db.QueryRowContext(ctx, `SELECT id,order_id,method,status,amount_cents,COALESCE(gateway_ref,''),checkout_url FROM payments WHERE id=$1`, id).Scan(&p.ID, &p.OrderID, &p.Method, &p.Status, &p.AmountCents, &p.GatewayRef, &p.CheckoutURL)
	return p, err
}

// Settle applies verified provider state and order state atomically. Duplicated
// or late approvals are kept for owner review instead of shipping twice.
func (r PaymentRepository) Settle(ctx context.Context, p domain.Payment) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var status domain.OrderStatus
	var total int64
	if err = tx.QueryRowContext(ctx, `SELECT status,total_cents FROM orders WHERE id=$1 FOR UPDATE`, p.OrderID).Scan(&status, &total); err != nil {
		return err
	}
	if total != p.AmountCents {
		return fmt.Errorf("provider amount mismatch")
	}
	var previousStatus domain.PaymentStatus
	var previousRef string
	err = tx.QueryRowContext(ctx, `SELECT status,COALESCE(gateway_ref,'') FROM payments WHERE id=$1`, p.OrderID).Scan(&previousStatus, &previousRef)
	if err != nil {
		return err
	}
	review := p.Review || (p.Status == domain.PaymentApproved && ((previousStatus == domain.PaymentApproved && previousRef != p.GatewayRef) || status == domain.OrderCancelled || status == domain.OrderRefunded))
	if review {
		if _, err = tx.ExecContext(ctx, `UPDATE orders SET payment_review=true,updated_at=now() WHERE id=$1`, p.OrderID); err != nil {
			return err
		}
	} else {
		if previousStatus != domain.PaymentApproved {
			_, err = tx.ExecContext(ctx, `UPDATE payments SET status=$2,gateway_ref=$3,method=$4 WHERE id=$1`, p.OrderID, p.Status, p.GatewayRef, p.Method)
			if err != nil {
				return err
			}
		}
		if p.Status == domain.PaymentApproved && status == domain.OrderPendingPayment {
			_, err = tx.ExecContext(ctx, `UPDATE orders SET status='PAID',updated_at=now() WHERE id=$1`, p.OrderID)
			if err != nil {
				return err
			}
		}
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO payment_transactions(payment_id,status,provider_event_key) VALUES($1,$2,$3) ON CONFLICT(provider_event_key) DO NOTHING`, p.OrderID, p.RawStatus, p.GatewayRef+":"+p.RawStatus)
	if err != nil {
		return err
	}
	return tx.Commit()
}
