package domain

import (
	"math"
	"testing"
)

func TestOrderTransitionRejectsInvalidFlow(t *testing.T) {
	order := Order{Status: OrderPendingPayment}
	if err := order.TransitionTo(OrderShipped); err == nil {
		t.Fatal("expected invalid transition error")
	}
	if order.Status != OrderPendingPayment {
		t.Fatalf("status changed after invalid transition: %s", order.Status)
	}
}

func TestOrderRejectsMonetaryOverflow(t *testing.T) {
	for _, order := range []Order{
		{Items: []OrderItem{{Quantity: 2, UnitCents: math.MaxInt64}}},
		{Items: []OrderItem{{Quantity: 1, UnitCents: math.MaxInt64}, {Quantity: 1, UnitCents: 1}}},
		{Items: []OrderItem{{Quantity: 1, UnitCents: math.MaxInt64}}, ShippingCents: 1},
		{Items: []OrderItem{{Quantity: 1, UnitCents: 100}}, DiscountCents: -1},
	} {
		if order.CalculateTotals() == nil {
			t.Fatal("unsafe monetary arithmetic accepted")
		}
	}
}

func TestOrderCalculateTotals(t *testing.T) {
	order := Order{ShippingCents: 1000, DiscountCents: 500, Items: []OrderItem{{Quantity: 2, UnitCents: 2500}}}
	if err := order.CalculateTotals(); err != nil {
		t.Fatal(err)
	}
	if order.TotalCents != 5500 {
		t.Fatalf("expected total 5500, got %d", order.TotalCents)
	}
}
