package application

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"

	"lojado-conde/backend/internal/domain"
)

type WebhookService struct {
	events   domain.WebhookEventRepository
	payments domain.PaymentRepository
	orders   domain.OrderRepository
	secret   string
}

type PaymentWebhookInput struct {
	EventID   string
	Payment   domain.Payment
	Body      []byte
	Signature string
}

func NewWebhookService(events domain.WebhookEventRepository, payments domain.PaymentRepository, orders domain.OrderRepository, secret string) WebhookService {
	if secret == "" {
		secret = "dev-webhook-secret"
	}
	return WebhookService{events: events, payments: payments, orders: orders, secret: secret}
}

func (s WebhookService) HandlePayment(ctx context.Context, input PaymentWebhookInput) error {
	if input.EventID == "" {
		return errors.New("event id is required")
	}
	if input.Payment.ID == "" || input.Payment.OrderID == "" {
		return errors.New("payment payload is required")
	}
	if input.Payment.Status != domain.PaymentPending && input.Payment.Status != domain.PaymentApproved && input.Payment.Status != domain.PaymentDenied && input.Payment.Status != domain.PaymentCancelled {
		return errors.New("unsupported payment status")
	}
	if !s.validSignature(input.Body, input.Signature) {
		return errors.New("invalid webhook signature")
	}
	seen, err := s.events.Seen(ctx, input.EventID)
	if err != nil || seen {
		return err
	}
	if _, err := s.payments.Save(ctx, input.Payment); err != nil {
		return err
	}
	if input.Payment.Status == domain.PaymentApproved {
		order, err := s.orders.FindByID(ctx, input.Payment.OrderID)
		if err != nil {
			return err
		}
		if order.Status == domain.OrderPendingPayment {
			if err := order.TransitionTo(domain.OrderPaid); err != nil {
				return err
			}
			if _, err := s.orders.Save(ctx, order); err != nil {
				return err
			}
		}
	}
	return s.events.MarkProcessed(ctx, input.EventID)
}

func (s WebhookService) validSignature(body []byte, signature string) bool {
	mac := hmac.New(sha256.New, []byte(s.secret))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(signature))
}
