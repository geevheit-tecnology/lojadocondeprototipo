package memory

import (
	"context"
	"errors"
	"sync"

	"lojado-conde/backend/internal/domain"
)

type PaymentRepository struct {
	mu       sync.RWMutex
	payments map[string]domain.Payment
}

func NewPaymentRepository() *PaymentRepository {
	return &PaymentRepository{payments: map[string]domain.Payment{}}
}

func (r *PaymentRepository) Save(ctx context.Context, payment domain.Payment) (domain.Payment, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if payment.ID == "" {
		payment.ID = domain.NewID()
	}
	r.payments[payment.ID] = payment
	return payment, nil
}

func (r *PaymentRepository) FindByID(ctx context.Context, id string) (domain.Payment, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	payment, ok := r.payments[id]
	if !ok {
		return domain.Payment{}, errors.New("payment not found")
	}
	return payment, nil
}

type MockPaymentGateway struct{}

func NewMockPaymentGateway() MockPaymentGateway {
	return MockPaymentGateway{}
}

func (MockPaymentGateway) CreatePayment(order domain.Order, method domain.PaymentMethod) (domain.Payment, error) {
	payment := domain.Payment{
		ID:          domain.NewID(),
		OrderID:     order.ID,
		Method:      method,
		Status:      domain.PaymentPending,
		AmountCents: order.TotalCents,
		GatewayRef:  "mock",
	}
	if method == domain.PaymentPIX {
		payment.QRCode = "mock-pix-qrcode"
		payment.CopyPaste = "00020101021226880014br.gov.bcb.pix"
	}
	return payment, nil
}
