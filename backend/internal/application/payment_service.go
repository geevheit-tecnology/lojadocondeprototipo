package application

import (
	"context"
	"errors"

	"lojado-conde/backend/internal/domain"
)

type PaymentService struct {
	payments domain.PaymentRepository
	orders   domain.OrderRepository
	gateway  domain.PaymentGateway
}

func NewPaymentService(payments domain.PaymentRepository, orders domain.OrderRepository, gateway domain.PaymentGateway) PaymentService {
	return PaymentService{payments: payments, orders: orders, gateway: gateway}
}

func (s PaymentService) Create(ctx context.Context, orderID string, method domain.PaymentMethod) (domain.Payment, error) {
	if orderID == "" {
		return domain.Payment{}, errors.New("order id is required")
	}
	if method != domain.PaymentPIX && method != domain.PaymentCard {
		return domain.Payment{}, errors.New("unsupported payment method")
	}
	order, err := s.orders.FindByID(ctx, orderID)
	if err != nil {
		return domain.Payment{}, err
	}
	if order.Status != domain.OrderPendingPayment {
		return domain.Payment{}, errors.New("order is not awaiting payment")
	}
	if existing, err := s.payments.FindByID(ctx, order.ID); err == nil && existing.CheckoutURL != "" {
		return existing, nil
	}
	payment, err := s.gateway.CreatePayment(order, method)
	if err != nil {
		return domain.Payment{}, err
	}
	return s.payments.Save(ctx, payment)
}

func (s PaymentService) Save(ctx context.Context, payment domain.Payment) (domain.Payment, error) {
	return s.payments.Save(ctx, payment)
}

// DisabledPaymentGateway never returns a fake payment in production.
type DisabledPaymentGateway struct{}

func (DisabledPaymentGateway) CreatePayment(order domain.Order, method domain.PaymentMethod) (domain.Payment, error) {
	return domain.Payment{}, errors.New("payment gateway not configured")
}
