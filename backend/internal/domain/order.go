package domain

import (
	"errors"
	"time"
)

type OrderStatus string

const (
	OrderPendingPayment OrderStatus = "PENDING_PAYMENT"
	OrderPaid           OrderStatus = "PAID"
	OrderProcessing     OrderStatus = "PROCESSING"
	OrderShipped        OrderStatus = "SHIPPED"
	OrderDelivered      OrderStatus = "DELIVERED"
	OrderCancelled      OrderStatus = "CANCELLED"
	OrderRefunded       OrderStatus = "REFUNDED"
)

type Order struct {
	ID             string
	Number         string
	Status         OrderStatus
	CustomerName   string
	CustomerEmail  string
	CustomerPhone  string
	Address        string
	CreatedAt      time.Time
	PaymentReview  bool
	Items          []OrderItem
	SubtotalCents  int64
	ShippingCents  int64
	DiscountCents  int64
	TotalCents     int64
	IdempotencyKey string
}

type OrderItem struct {
	ProductID  string
	VariantID  string
	Name       string
	SKU        string
	Quantity   int
	UnitCents  int64
	TotalCents int64
}

func (o *Order) CalculateTotals() error {
	var subtotal int64
	for i := range o.Items {
		if o.Items[i].Quantity <= 0 {
			return errors.New("item quantity must be positive")
		}
		if o.Items[i].UnitCents <= 0 {
			return errors.New("item price must be positive")
		}
		o.Items[i].TotalCents = int64(o.Items[i].Quantity) * o.Items[i].UnitCents
		subtotal += o.Items[i].TotalCents
	}
	o.SubtotalCents = subtotal
	o.TotalCents = subtotal + o.ShippingCents - o.DiscountCents
	if o.TotalCents < 0 {
		o.TotalCents = 0
	}
	return nil
}

func (o *Order) TransitionTo(next OrderStatus) error {
	if validOrderTransitions[o.Status][next] {
		o.Status = next
		return nil
	}
	return errors.New("invalid order status transition")
}

var validOrderTransitions = map[OrderStatus]map[OrderStatus]bool{
	OrderPendingPayment: {OrderPaid: true, OrderCancelled: true},
	OrderPaid:           {OrderProcessing: true, OrderRefunded: true},
	OrderProcessing:     {OrderShipped: true, OrderCancelled: true},
	OrderShipped:        {OrderDelivered: true},
	OrderDelivered:      {OrderRefunded: true},
	OrderCancelled:      {},
	OrderRefunded:       {},
}
