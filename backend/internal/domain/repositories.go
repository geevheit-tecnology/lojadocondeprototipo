package domain

import "context"

type ProductSearch struct {
	IncludeHidden bool
	Query         string
	Page          int
	PageSize      int
}

type ProductRepository interface {
	List(ctx context.Context, search ProductSearch) ([]Product, int, error)
	FindBySlug(ctx context.Context, slug string) (Product, error)
	FindByID(ctx context.Context, id string) (Product, error)
}

type ProductWriter interface {
	ProductRepository
	Save(ctx context.Context, product Product) (Product, error)
	UpdateStatus(ctx context.Context, id string, status ProductStatus) (Product, error)
	AdjustStock(ctx context.Context, productID, variantID string, quantity, expected int) (Product, error)
}

type OrderRepository interface {
	List(ctx context.Context) ([]Order, error)
	Save(ctx context.Context, order Order) (Order, error)
	FindByID(ctx context.Context, id string) (Order, error)
	FindByIdempotencyKey(ctx context.Context, key string) (Order, bool, error)
}

type PaymentRepository interface {
	Save(ctx context.Context, payment Payment) (Payment, error)
	FindByID(ctx context.Context, id string) (Payment, error)
}

type WebhookEventRepository interface {
	Seen(ctx context.Context, eventID string) (bool, error)
	MarkProcessed(ctx context.Context, eventID string) error
}
