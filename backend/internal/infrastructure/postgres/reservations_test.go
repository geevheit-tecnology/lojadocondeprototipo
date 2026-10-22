package postgres

import (
	"context"
	"strings"
	"sync"
	"testing"
	"time"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
)

func TestReservationExpiryConcurrentAndLatePayment(t *testing.T) {
	db := testDatabase(t)
	ctx := context.Background()
	products := NewProductRepository(db)
	orders := NewOrderRepository(db)
	payments := NewPaymentRepository(db)
	product, err := products.Save(ctx, domain.Product{Name: "Reserva", Slug: "reserva", SKU: "RES", PriceCents: 1000, Status: domain.ProductPublished, Variants: []domain.ProductVariant{{SKU: "RES-U", Stock: 10}}})
	if err != nil {
		t.Fatal(err)
	}
	service := application.NewOrderService(orders, products)
	var created []domain.Order
	for _, key := range []string{"expire-a", "expire-b", "paid", "review", "future"} {
		o, e := service.Create(ctx, application.CreateOrderInput{IdempotencyKey: key, CustomerName: "Teste", CustomerEmail: "test@example.com", Items: []application.CreateOrderItemInput{{ProductID: product.ID, VariantID: product.Variants[0].ID, Quantity: 1}}})
		if e != nil {
			t.Fatal(e)
		}
		created = append(created, o)
		if _, e = db.Exec(`UPDATE orders SET reservation_expires_at=$2 WHERE id=$1`, o.ID, time.Now().Add(-time.Hour)); e != nil {
			t.Fatal(e)
		}
		if _, e = payments.Save(ctx, domain.Payment{ID: o.ID, OrderID: o.ID, Status: domain.PaymentPending, Method: domain.PaymentPIX, AmountCents: 1000}); e != nil {
			t.Fatal(e)
		}
	}
	approved := domain.Payment{OrderID: created[2].ID, Status: domain.PaymentApproved, Method: domain.PaymentPIX, AmountCents: 1000, GatewayRef: "paid", RawStatus: "approved"}
	if err = payments.Settle(ctx, approved); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`UPDATE orders SET payment_review=true WHERE id=$1`, created[3].ID); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`UPDATE orders SET reservation_expires_at=$2 WHERE id=$1`, created[4].ID, time.Now().Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, e := orders.ExpireReservations(ctx, time.Now()); e != nil {
				t.Error(e)
			}
		}()
	}
	wg.Wait()
	if n, e := orders.ExpireReservations(ctx, time.Now()); e != nil || n != 0 {
		t.Fatalf("repeat expiry: %d %v", n, e)
	}
	p, err := products.FindByID(ctx, product.ID)
	if err != nil || p.Variants[0].Stock != 7 {
		t.Fatalf("expected 7 units after exactly two returns: %+v %v", p.Variants, err)
	}
	for i, o := range created {
		saved, e := orders.FindByID(ctx, o.ID)
		if e != nil {
			t.Fatal(e)
		}
		want := domain.OrderPendingPayment
		if i < 2 {
			want = domain.OrderCancelled
		}
		if i == 2 {
			want = domain.OrderPaid
		}
		if saved.Status != want {
			t.Fatalf("order %d: %s", i, saved.Status)
		}
	}
	approved.OrderID = created[0].ID
	approved.GatewayRef = "late"
	if err = payments.Settle(ctx, approved); err != nil {
		t.Fatal(err)
	}
	late, err := orders.FindByID(ctx, created[0].ID)
	if err != nil || late.Status != domain.OrderCancelled || !late.PaymentReview {
		t.Fatal("late approval must require review without reactivating order")
	}
	var returns int
	if err = db.QueryRow(`SELECT count(*) FROM inventory_movements WHERE type='cancelamento'`).Scan(&returns); err != nil || returns != 2 {
		t.Fatalf("duplicated returns: %d %v", returns, err)
	}
	// Race provider approval against expiry: payment wins and keeps the reserved
	// unit, or cancellation wins and flags the late payment for owner review.
	racing, err := service.Create(ctx, application.CreateOrderInput{IdempotencyKey: "race-payment", CustomerName: "Teste", CustomerEmail: "test@example.com", Items: []application.CreateOrderItemInput{{ProductID: product.ID, VariantID: product.Variants[0].ID, Quantity: 1}}})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`UPDATE orders SET reservation_expires_at=$2 WHERE id=$1`, racing.ID, time.Now().Add(-time.Hour)); err != nil {
		t.Fatal(err)
	}
	if _, err = payments.Save(ctx, domain.Payment{ID: racing.ID, OrderID: racing.ID, Status: domain.PaymentPending, Method: domain.PaymentPIX, AmountCents: 1000}); err != nil {
		t.Fatal(err)
	}
	start := make(chan struct{})
	wg.Add(2)
	go func() {
		defer wg.Done()
		<-start
		if _, e := orders.ExpireReservations(ctx, time.Now()); e != nil {
			t.Error(e)
		}
	}()
	go func() {
		defer wg.Done()
		<-start
		if e := payments.Settle(ctx, domain.Payment{OrderID: racing.ID, Status: domain.PaymentApproved, Method: domain.PaymentPIX, AmountCents: 1000, GatewayRef: "race", RawStatus: "approved"}); e != nil {
			t.Error(e)
		}
	}()
	close(start)
	wg.Wait()
	final, err := orders.FindByID(ctx, racing.ID)
	if err != nil {
		t.Fatal(err)
	}
	wantStock := 6
	if final.Status == domain.OrderCancelled && final.PaymentReview {
		wantStock = 7
	} else if final.Status != domain.OrderPaid || final.PaymentReview {
		t.Fatalf("unsafe race outcome: %+v", final)
	}
	p, err = products.FindByID(ctx, product.ID)
	if err != nil || p.Variants[0].Stock != wantStock {
		t.Fatalf("payment race stock: %+v %v", p.Variants, err)
	}
}

func TestAllStoreTablesHaveRLSWithoutPublicPolicies(t *testing.T) {
	db := testDatabase(t)
	var disabled, policies int
	if err := db.QueryRow(`SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=current_schema() AND c.relkind='r' AND NOT c.relrowsecurity`).Scan(&disabled); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(`SELECT count(*) FROM pg_policies WHERE schemaname=current_schema()`).Scan(&policies); err != nil {
		t.Fatal(err)
	}
	if disabled != 0 || policies != 0 {
		t.Fatalf("RLS disabled on %d tables; %d policies found", disabled, policies)
	}
	// Even with SELECT granted, an unprivileged role sees no rows without policies.
	tx, err := db.Begin()
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	role := "rls_test_" + strings.ReplaceAll(domain.NewID(), "-", "")
	var schema string
	if err = tx.QueryRow(`SELECT current_schema()`).Scan(&schema); err != nil {
		t.Fatal(err)
	}
	for _, sql := range []string{`CREATE ROLE ` + role + ` NOLOGIN`, `GRANT USAGE ON SCHEMA ` + schema + ` TO ` + role, `GRANT SELECT ON ALL TABLES IN SCHEMA ` + schema + ` TO ` + role, `SET LOCAL ROLE ` + role} {
		if _, err = tx.Exec(sql); err != nil {
			t.Fatal(err)
		}
	}
	var rows int
	if err = tx.QueryRow(`SELECT count(*) FROM automation_settings`).Scan(&rows); err != nil || rows != 0 {
		t.Fatalf("RLS leaked seeded settings: %d %v", rows, err)
	}
}
