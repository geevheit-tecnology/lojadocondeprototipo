package application

import (
	"context"
	"testing"

	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/memory"
)

func TestPaymentRejectsUnsupportedMethod(t *testing.T) {
	orders := memory.NewOrderRepository()
	service := NewPaymentService(memory.NewPaymentRepository(), orders, memory.NewMockPaymentGateway())
	_, err := service.Create(context.Background(), "ord_1", domain.PaymentMethod("BOLETO"))
	if err == nil {
		t.Fatal("expected unsupported payment method error")
	}
}
