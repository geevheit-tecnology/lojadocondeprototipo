package application

import (
	"context"
	"errors"
	"fmt"
	"net/mail"
	"strings"
	"time"

	"lojado-conde/backend/internal/domain"
)

type OrderService struct {
	orders   domain.OrderRepository
	products domain.ProductRepository
}

type CreateOrderInput struct {
	IdempotencyKey string
	CustomerName   string
	CustomerEmail  string
	CustomerPhone  string
	Address        string
	ShippingCents  int64
	DiscountCents  int64
	Items          []CreateOrderItemInput
}

type CreateOrderItemInput struct {
	ProductID string
	VariantID string
	Quantity  int
}

func NewOrderService(orders domain.OrderRepository, products domain.ProductRepository) OrderService {
	return OrderService{orders: orders, products: products}
}

func (s OrderService) Create(ctx context.Context, input CreateOrderInput) (domain.Order, error) {
	if strings.TrimSpace(input.IdempotencyKey) == "" || len(input.IdempotencyKey) > 200 {
		return domain.Order{}, errors.New("idempotency key is required")
	}
	if strings.TrimSpace(input.CustomerName) == "" || len([]rune(input.CustomerName)) > 120 || len(input.CustomerEmail) > 254 || len(input.CustomerPhone) > 30 || len([]rune(input.Address)) > 400 {
		return domain.Order{}, errors.New("customer name is required")
	}
	if _, err := mail.ParseAddress(input.CustomerEmail); err != nil {
		return domain.Order{}, errors.New("valid customer email is required")
	}
	if len(input.Items) == 0 || len(input.Items) > 100 {
		return domain.Order{}, errors.New("order requires at least one item")
	}
	request := domain.Order{CustomerName: input.CustomerName, CustomerEmail: input.CustomerEmail, CustomerPhone: input.CustomerPhone, Address: input.Address}
	for _, item := range input.Items {
		request.Items = append(request.Items, domain.OrderItem{ProductID: item.ProductID, VariantID: item.VariantID, Quantity: item.Quantity})
	}
	if existing, ok, err := s.orders.FindByIdempotencyKey(ctx, input.IdempotencyKey); err != nil || ok {
		if err != nil {
			return domain.Order{}, err
		}
		if !existing.SameCheckoutRequest(request) {
			return domain.Order{}, domain.ErrIdempotencyConflict
		}
		return existing, nil
	}

	order := domain.Order{
		ID:             domain.NewID(),
		Number:         fmt.Sprintf("LC-%s", domain.NewID()),
		Status:         domain.OrderPendingPayment,
		CustomerName:   input.CustomerName,
		CustomerEmail:  input.CustomerEmail,
		CustomerPhone:  input.CustomerPhone,
		Address:        input.Address,
		CreatedAt:      time.Now(),
		IdempotencyKey: input.IdempotencyKey,
	}

	seen := map[string]bool{}
	for _, item := range input.Items {
		if strings.TrimSpace(item.ProductID) == "" {
			return domain.Order{}, errors.New("product id is required")
		}
		product, err := s.products.FindByID(ctx, item.ProductID)
		if err != nil {
			return domain.Order{}, err
		}
		if item.Quantity <= 0 || item.Quantity > 100 {
			return domain.Order{}, errors.New("quantity must be positive")
		}
		if product.Status != domain.ProductPublished {
			return domain.Order{}, errors.New("product unavailable")
		}
		var selected *domain.ProductVariant
		for i := range product.Variants {
			if product.Variants[i].ID == item.VariantID || (item.VariantID == "" && len(product.Variants) == 1) {
				selected = &product.Variants[i]
				break
			}
		}
		if selected == nil || selected.Stock < item.Quantity {
			return domain.Order{}, errors.New("variant unavailable or insufficient stock")
		}
		if seen[selected.ID] {
			return domain.Order{}, errors.New("duplicate variant in order")
		}
		seen[selected.ID] = true
		unit := product.EffectivePriceCents()
		if selected.PriceCents != nil {
			unit = *selected.PriceCents
		}
		order.Items = append(order.Items, domain.OrderItem{
			ProductID: product.ID,
			VariantID: selected.ID,
			Name:      product.Name,
			SKU:       selected.SKU,
			Quantity:  item.Quantity,
			UnitCents: unit,
		})
	}

	if err := order.CalculateTotals(); err != nil {
		return domain.Order{}, err
	}
	return s.orders.Save(ctx, order)
}

func (s OrderService) MarkPaid(ctx context.Context, orderID string) (domain.Order, error) {
	order, err := s.orders.FindByID(ctx, orderID)
	if err != nil {
		return domain.Order{}, err
	}
	if err := order.TransitionTo(domain.OrderPaid); err != nil {
		return domain.Order{}, err
	}
	return s.orders.Save(ctx, order)
}
