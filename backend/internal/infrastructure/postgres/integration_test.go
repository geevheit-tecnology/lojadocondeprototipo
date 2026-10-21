package postgres

import (
	"context"
	"database/sql"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

// Uses an isolated temporary schema; never runs unless explicitly configured.
func testDatabase(t *testing.T) *sql.DB {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL not configured; PostgreSQL integration not verified")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	base := stdlib.OpenDB(*cfg)
	schema := "conde_test_" + strings.ReplaceAll(domain.NewID(), "-", "")
	if _, err = base.Exec(`CREATE SCHEMA ` + schema); err != nil {
		base.Close()
		t.Fatal(err)
	}
	cfg.RuntimeParams["search_path"] = schema + ",public"
	db := stdlib.OpenDB(*cfg)
	t.Cleanup(func() { db.Close(); base.Exec(`DROP SCHEMA ` + schema + ` CASCADE`); base.Close() })
	files, err := filepath.Glob("../../../../migrations/*.sql")
	if err != nil || len(files) == 0 {
		t.Fatal("migrations not found")
	}
	for _, file := range files {
		body, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = db.Exec(string(body)); err != nil {
			t.Fatalf("migration %s: %v", file, err)
		}
	}
	return db
}
func TestPostgresCheckoutStockIdempotencyAndCancellation(t *testing.T) {
	db := testDatabase(t)
	ctx := context.Background()
	products := NewProductRepository(db)
	orders := NewOrderRepository(db)
	p, err := products.Save(ctx, domain.Product{Name: "Camisa", Slug: "camisa", SKU: "CAM", PriceCents: 1000, Status: domain.ProductPublished, Variants: []domain.ProductVariant{{SKU: "CAM-M", Size: "M", Stock: 2}}, Images: []domain.ProductImage{{URL: "https://example.com/camisa.png"}}})
	if err != nil {
		t.Fatal(err)
	}
	if len(p.Variants) != 1 || p.Variants[0].Stock != 2 || len(p.Images) != 1 {
		t.Fatal("product hydration lost variants or images")
	}
	service := application.NewOrderService(orders, products)
	input := application.CreateOrderInput{IdempotencyKey: "same-key", CustomerName: "Cliente", CustomerEmail: "client@example.com", Items: []application.CreateOrderItemInput{{ProductID: p.ID, VariantID: p.Variants[0].ID, Quantity: 1}}}
	var wg sync.WaitGroup
	result := make(chan domain.Order, 2)
	errs := make(chan error, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); o, e := service.Create(ctx, input); result <- o; errs <- e }()
	}
	wg.Wait()
	close(result)
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}
	id := ""
	for o := range result {
		if id != "" && o.ID != id {
			t.Fatal("concurrent retry created duplicate")
		}
		id = o.ID
	}
	stored, err := orders.FindByID(ctx, id)
	if err != nil || len(stored.Items) != 1 || stored.CustomerEmail != "client@example.com" {
		t.Fatalf("order persistence lost customer/items: %v", err)
	}
	p, err = products.FindByID(ctx, p.ID)
	if err != nil || p.Variants[0].Stock != 1 {
		t.Fatal("stock decremented more than once")
	}
	input.IdempotencyKey = "oversell"
	input.Items[0].Quantity = 2
	if _, err = service.Create(ctx, input); err == nil {
		t.Fatal("oversell accepted")
	}
	if err = stored.TransitionTo(domain.OrderCancelled); err != nil {
		t.Fatal(err)
	}
	if _, err = orders.Save(ctx, stored); err != nil {
		t.Fatal(err)
	}
	if _, err = orders.Save(ctx, stored); err != nil {
		t.Fatal(err)
	}
	p, err = products.FindByID(ctx, p.ID)
	if err != nil || p.Variants[0].Stock != 2 {
		t.Fatal("cancel did not restore stock exactly once")
	}
	var enabled bool
	if err = db.QueryRow(`SELECT relrowsecurity FROM pg_class WHERE oid='orders'::regclass`).Scan(&enabled); err != nil || !enabled {
		t.Fatal("RLS disabled")
	}
}

func TestPostgresPaymentSettlementAndReview(t *testing.T) {
	db := testDatabase(t)
	ctx := context.Background()
	products := NewProductRepository(db)
	orders := NewOrderRepository(db)
	payments := NewPaymentRepository(db)
	product, err := products.Save(ctx, domain.Product{Name: "Perfume", Slug: "perfume", SKU: "PER", PriceCents: 5000, Status: domain.ProductPublished, Variants: []domain.ProductVariant{{SKU: "PER-U", Stock: 3}}})
	if err != nil {
		t.Fatal(err)
	}
	input := application.CreateOrderInput{IdempotencyKey: "payment", CustomerName: "Cliente", CustomerEmail: "client@example.com", Items: []application.CreateOrderItemInput{{ProductID: product.ID, VariantID: product.Variants[0].ID, Quantity: 1}}}
	order, err := application.NewOrderService(orders, products).Create(ctx, input)
	if err != nil {
		t.Fatal(err)
	}
	p := domain.Payment{ID: order.ID, OrderID: order.ID, Status: domain.PaymentPending, Method: domain.PaymentPIX, AmountCents: 5000, GatewayRef: "preference", CheckoutURL: "https://www.mercadopago.com.br/checkout"}
	if _, err = payments.Save(ctx, p); err != nil {
		t.Fatal(err)
	}
	p.Status = domain.PaymentApproved
	p.GatewayRef = "provider-payment-1"
	p.RawStatus = "approved"
	if err = payments.Settle(ctx, p); err != nil {
		t.Fatal(err)
	}
	if err = payments.Settle(ctx, p); err != nil {
		t.Fatal(err)
	}
	saved, err := orders.FindByID(ctx, order.ID)
	if err != nil || saved.Status != domain.OrderPaid || saved.PaymentReview {
		t.Fatal("approval or idempotency failed")
	}
	p.GatewayRef = "provider-payment-2"
	if err = payments.Settle(ctx, p); err != nil {
		t.Fatal(err)
	}
	saved, err = orders.FindByID(ctx, order.ID)
	if err != nil || !saved.PaymentReview {
		t.Fatal("duplicate charge was not flagged")
	}
	p.AmountCents = 1
	if payments.Settle(ctx, p) == nil {
		t.Fatal("wrong amount accepted")
	}
	previous := 3
	product.Variants[0].ExpectedStock = &previous
	product.Variants[0].Stock = 10
	if _, err = products.Save(ctx, product); err == nil {
		t.Fatal("stale stock edit accepted")
	}
}

func TestPostgresAdminGalleryAndConcurrentStockAdjustments(t *testing.T) {
	db := testDatabase(t)
	ctx := context.Background()
	repo := NewProductRepository(db)
	service := application.NewAdminProductService(repo)
	images := []domain.ProductImage{{URL: "https://example.com/front.jpg", Alt: "Frente"}, {URL: "https://example.com/back.jpg", Alt: "Costas"}}
	p, err := service.Save(ctx, application.SaveProductInput{Name: "Camisa Admin", SKU: "ADM", PriceCents: 10000, Status: "PUBLISHED", Images: &images, Variants: []domain.ProductVariant{{SKU: "ADM-M", Size: "M", Stock: 2}, {SKU: "ADM-G", Size: "G", Stock: 3}}})
	if err != nil {
		t.Fatal(err)
	}
	if len(p.Images) != 2 || p.Images[1].Position != 1 || len(p.Variants) != 2 {
		t.Fatal("gallery or variants not hydrated")
	}
	variant := p.Variants[0]
	var before int
	if err = db.QueryRow(`SELECT count(*) FROM inventory_movements WHERE product_variant_id=$1`, variant.ID).Scan(&before); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	results := make(chan error, 2)
	for _, quantity := range []int{10, 11} {
		wg.Add(1)
		go func(q int) {
			defer wg.Done()
			_, err := service.AdjustStock(ctx, p.ID, variant.ID, q, variant.Stock)
			results <- err
		}(quantity)
	}
	wg.Wait()
	close(results)
	success := 0
	for err := range results {
		if err == nil {
			success++
		}
	}
	if success != 1 {
		t.Fatalf("expected one successful adjustment, got %d", success)
	}
	latest, err := repo.FindByID(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if latest.Variants[0].Stock != 10 && latest.Variants[0].Stock != 11 {
		t.Fatal("incorrect final stock")
	}
	var after int
	if err = db.QueryRow(`SELECT count(*) FROM inventory_movements WHERE product_variant_id=$1`, variant.ID).Scan(&after); err != nil || after != before+1 {
		t.Fatalf("stock movement duplicated or missing: %d -> %d %v", before, after, err)
	}
	images[0], images[1] = images[1], images[0]
	updated, err := service.Save(ctx, application.SaveProductInput{ID: p.ID, Name: p.Name, Slug: p.Slug, SKU: p.SKU, PriceCents: p.PriceCents, Status: "PUBLISHED", Images: &images})
	if err != nil || updated.Images[0].Alt != "Costas" || updated.Variants[0].Stock != latest.Variants[0].Stock {
		t.Fatalf("gallery reordering changed stock: %v", err)
	}
}
