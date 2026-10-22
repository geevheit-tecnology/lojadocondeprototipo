package domain

import (
	"errors"
	"math"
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
	IdempotencyKey string `json:"-"`
}

var ErrIdempotencyConflict = errors.New("idempotency key belongs to a different checkout")

// SameCheckoutRequest compares customer-supplied data, not mutable catalog prices.
// Legacy requests may omit the variant only for a single item of that product.
func (o Order) SameCheckoutRequest(request Order) bool {
	if o.CustomerName != request.CustomerName || o.CustomerEmail != request.CustomerEmail || o.CustomerPhone != request.CustomerPhone || o.Address != request.Address || len(o.Items) != len(request.Items) {
		return false
	}
	used := make([]bool, len(o.Items))
	for _, wanted := range request.Items {
		matches, selected := 0, -1
		for i, item := range o.Items {
			if !used[i] && item.ProductID == wanted.ProductID && item.Quantity == wanted.Quantity && (item.VariantID == wanted.VariantID || wanted.VariantID == "") {
				matches++
				selected = i
			}
		}
		if matches != 1 {
			return false
		}
		used[selected] = true
	}
	return true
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
		if int64(o.Items[i].Quantity) > math.MaxInt64/o.Items[i].UnitCents {
			return errors.New("item total exceeds monetary limit")
		}
		o.Items[i].TotalCents = int64(o.Items[i].Quantity) * o.Items[i].UnitCents
		if subtotal > math.MaxInt64-o.Items[i].TotalCents {
			return errors.New("subtotal exceeds monetary limit")
		}
		subtotal += o.Items[i].TotalCents
	}
	o.SubtotalCents = subtotal
	if o.ShippingCents < 0 || o.DiscountCents < 0 || subtotal > math.MaxInt64-o.ShippingCents {
		return errors.New("invalid order adjustments")
	}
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
