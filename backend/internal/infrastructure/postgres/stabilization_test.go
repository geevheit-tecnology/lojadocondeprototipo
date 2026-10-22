package postgres

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/receipts"
)

func TestLastUnitAndConflictingConcurrentCheckouts(t *testing.T) {
	db := testDatabase(t)
	ctx := context.Background()
	products := NewProductRepository(db)
	orders := NewOrderRepository(db)
	p, err := products.Save(ctx, domain.Product{Name: "Última unidade", Slug: "ultima", SKU: "ULT", PriceCents: 1000, Status: domain.ProductPublished, Variants: []domain.ProductVariant{{SKU: "ULT-U", Stock: 1}}})
	if err != nil {
		t.Fatal(err)
	}
	service := application.NewOrderService(orders, products)
	var wg sync.WaitGroup
	errs := make(chan error, 2)
	for _, key := range []string{"last-a", "last-b"} {
		wg.Add(1)
		go func(key string) {
			defer wg.Done()
			_, e := service.Create(ctx, application.CreateOrderInput{IdempotencyKey: key, CustomerName: "Cliente", CustomerEmail: "customer@example.com", Items: []application.CreateOrderItemInput{{ProductID: p.ID, VariantID: p.Variants[0].ID, Quantity: 1}}})
			errs <- e
		}(key)
	}
	wg.Wait()
	close(errs)
	successes := 0
	for err := range errs {
		if err == nil {
			successes++
		}
	}
	if successes != 1 {
		t.Fatalf("last unit sold %d times", successes)
	}
	p, err = products.FindByID(ctx, p.ID)
	if err != nil || p.Variants[0].Stock != 0 {
		t.Fatal("last unit inventory inconsistent")
	}
	// Direct repository calls force the collision path that can occur after both
	// application requests passed the first idempotency lookup concurrently.
	if _, err = products.AdjustStock(ctx, p.ID, p.Variants[0].ID, 1, 0); err != nil {
		t.Fatal(err)
	}
	errs = make(chan error, 2)
	for _, customer := range []string{"Alice", "Bob"} {
		wg.Add(1)
		go func(customer string) {
			defer wg.Done()
			candidate := domain.Order{ID: domain.NewID(), Number: domain.NewID(), Status: domain.OrderPendingPayment, IdempotencyKey: "collision", CustomerName: customer, CustomerEmail: customer + "@example.com", Items: []domain.OrderItem{{ProductID: p.ID, VariantID: p.Variants[0].ID, Name: p.Name, SKU: p.Variants[0].SKU, Quantity: 1, UnitCents: 1000}}}
			if e := candidate.CalculateTotals(); e != nil {
				errs <- e
				return
			}
			got, e := orders.Save(ctx, candidate)
			if e == nil && got.CustomerName != customer {
				t.Error("collision disclosed another customer")
			}
			errs <- e
		}(customer)
	}
	wg.Wait()
	close(errs)
	successes, conflicts := 0, 0
	for err := range errs {
		if err == nil {
			successes++
		} else if errors.Is(err, domain.ErrIdempotencyConflict) {
			conflicts++
		} else {
			t.Fatal(err)
		}
	}
	if successes != 1 || conflicts != 1 {
		t.Fatalf("concurrent collision: successes=%d conflicts=%d", successes, conflicts)
	}
}

func TestCheckoutRevalidatesCatalogAndReviewInsideTransaction(t *testing.T) {
	db := testDatabase(t)
	ctx := context.Background()
	products := NewProductRepository(db)
	orders := NewOrderRepository(db)
	p, err := products.Save(ctx, domain.Product{Name: "Catálogo", Slug: "catalogo", SKU: "CAT", PriceCents: 1000, Status: domain.ProductPublished, Variants: []domain.ProductVariant{{SKU: "CAT-U", Stock: 3}}})
	if err != nil {
		t.Fatal(err)
	}
	candidate := domain.Order{ID: domain.NewID(), Number: domain.NewID(), Status: domain.OrderPendingPayment, IdempotencyKey: "stale", CustomerName: "Cliente", CustomerEmail: "customer@example.com", Items: []domain.OrderItem{{ProductID: p.ID, VariantID: p.Variants[0].ID, Name: p.Name, SKU: p.Variants[0].SKU, Quantity: 1, UnitCents: 1000}}}
	if err = candidate.CalculateTotals(); err != nil {
		t.Fatal(err)
	}
	if _, err = products.UpdateStatus(ctx, p.ID, domain.ProductDraft); err != nil {
		t.Fatal(err)
	}
	if _, err = orders.Save(ctx, candidate); err == nil {
		t.Fatal("unpublished product purchased with stale application snapshot")
	}
	p.PriceCents = 2000
	if _, err = products.Save(ctx, p); err != nil {
		t.Fatal(err)
	}
	if _, err = orders.Save(ctx, candidate); err == nil {
		t.Fatal("stale price accepted")
	}
	service := application.NewOrderService(orders, products)
	o, err := service.Create(ctx, application.CreateOrderInput{IdempotencyKey: "fresh", CustomerName: "Cliente", CustomerEmail: "customer@example.com", Items: []application.CreateOrderItemInput{{ProductID: p.ID, VariantID: p.Variants[0].ID, Quantity: 1}}})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`UPDATE orders SET payment_review=true WHERE id=$1`, o.ID); err != nil {
		t.Fatal(err)
	}
	o.Status = domain.OrderCancelled
	if _, err = orders.Save(ctx, o); err == nil {
		t.Fatal("stale admin snapshot bypassed payment review")
	}
	p, err = products.FindByID(ctx, p.ID)
	if err != nil || p.Variants[0].Stock != 2 {
		t.Fatal("failed operations changed stock")
	}
}

func TestOperationalAuditIsAtomicAttributedAndPrivate(t *testing.T) {
	db := testDatabase(t)
	ctx := domain.WithAuditActor(context.Background(), "owner-test")
	products := NewProductRepository(db)
	p, err := products.Save(ctx, domain.Product{Name: "Produto auditado", Slug: "auditoria", SKU: "AUD", PriceCents: 1000, Status: domain.ProductPublished, Variants: []domain.ProductVariant{{SKU: "AUD-U", Stock: 2}}})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = products.AdjustStock(ctx, p.ID, p.Variants[0].ID, 5, 2); err != nil {
		t.Fatal(err)
	}
	if _, err = products.UpdateStatus(ctx, p.ID, domain.ProductDraft); err != nil {
		t.Fatal(err)
	}
	store := receipts.NewBusinessStore(db)
	if err = store.Save(ctx, receipts.Business{Name: "Loja", Document: "private-document", Email: "private-email@example.com", Address: "private-address"}); err != nil {
		t.Fatal(err)
	}
	var attributed int
	if err = db.QueryRow(`SELECT count(*) FROM audit_logs WHERE actor_ref='owner-test'`).Scan(&attributed); err != nil || attributed < 6 {
		t.Fatalf("missing attribution: %d %v", attributed, err)
	}
	var before int
	if err = db.QueryRow(`SELECT count(*) FROM audit_logs`).Scan(&before); err != nil {
		t.Fatal(err)
	}
	p.PriceCents = 3000
	stockBefore := 0
	p.Variants[0].ExpectedStock = &stockBefore
	if _, err = products.Save(ctx, p); err == nil {
		t.Fatal("expected stale stock failure")
	}
	var after int
	if err = db.QueryRow(`SELECT count(*) FROM audit_logs`).Scan(&after); err != nil || before != after {
		t.Fatal("rollback left a false audit record")
	}
	var private string
	if err = db.QueryRow(`SELECT string_agg(COALESCE(old_value::text,'')||COALESCE(new_value::text,''),'') FROM audit_logs`).Scan(&private); err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{"private-email", "private-document", "private-address"} {
		if strings.Contains(private, secret) {
			t.Fatal("audit leaked personal data")
		}
	}
	// Reused pooled connections must reset the authenticated actor after commit.
	if _, err = products.UpdateStatus(context.Background(), p.ID, domain.ProductPublished); err != nil {
		t.Fatal(err)
	}
	var system int
	if err = db.QueryRow(`SELECT count(*) FROM audit_logs WHERE actor_ref='system' AND entity='products' AND entity_id=$1`, p.ID).Scan(&system); err != nil || system != 1 {
		t.Fatal("pooled connection retained previous actor")
	}
}
