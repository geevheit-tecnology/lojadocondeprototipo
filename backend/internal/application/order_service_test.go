package application

import (
	"context"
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
