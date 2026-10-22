package application

import (
	"context"
	"errors"
	"lojado-conde/backend/internal/domain"
	"testing"

	"lojado-conde/backend/internal/infrastructure/memory"
)

func TestCreateOrderIsIdempotent(t *testing.T) {
	products := memory.NewProductRepository()
	orders := memory.NewOrderRepository()
	service := NewOrderService(orders, products)
	input := CreateOrderInput{
		IdempotencyKey: "same-key",
		CustomerName:   "Cliente",
		CustomerEmail:  "cliente@example.com",
		Items:          []CreateOrderItemInput{{ProductID: "prod_camisa_linho", Quantity: 1}},
	}
	first, err := service.Create(context.Background(), input)
	if err != nil {
		t.Fatal(err)
	}
	second, err := service.Create(context.Background(), input)
	if err != nil {
		t.Fatal(err)
	}
	if first.ID != second.ID {
		t.Fatalf("expected same order for idempotency key")
	}
}

func TestCheckoutKeyCannotRecoverDifferentCustomersOrder(t *testing.T) {
	s := NewOrderService(memory.NewOrderRepository(), memory.NewProductRepository())
	input := CreateOrderInput{IdempotencyKey: "shared-key", CustomerName: "Alice", CustomerEmail: "alice@example.com", Address: "Endereço de Alice", Items: []CreateOrderItemInput{{ProductID: "prod_camisa_linho", Quantity: 1}}}
	if _, err := s.Create(context.Background(), input); err != nil {
		t.Fatal(err)
	}
	changed := input
	changed.CustomerName = "Bob"
	changed.CustomerEmail = "bob@example.com"
	if order, err := s.Create(context.Background(), changed); !errors.Is(err, domain.ErrIdempotencyConflict) || order.ID != "" {
		t.Fatal("checkout collision leaked an order")
	}
	changed = input
	changed.Items = []CreateOrderItemInput{{ProductID: "prod_camisa_linho", Quantity: 2}}
	if _, err := s.Create(context.Background(), changed); !errors.Is(err, domain.ErrIdempotencyConflict) {
		t.Fatal("modified checkout reused an existing order")
	}
}

func TestCreateOrderValidatesCustomerEmail(t *testing.T) {
	service := NewOrderService(memory.NewOrderRepository(), memory.NewProductRepository())
	_, err := service.Create(context.Background(), CreateOrderInput{
		IdempotencyKey: "invalid-email",
		CustomerName:   "Cliente",
		CustomerEmail:  "email-invalido",
		Items:          []CreateOrderItemInput{{ProductID: "prod_camisa_linho", Quantity: 1}},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}
}
