package memory

import (
	"context"
	"errors"
	"sync"

	"lojado-conde/backend/internal/domain"
)

type OrderRepository struct {
	mu     sync.RWMutex
	orders map[string]domain.Order
	byKey  map[string]string
}

func NewOrderRepository() *OrderRepository {
	return &OrderRepository{orders: map[string]domain.Order{}, byKey: map[string]string{}}
}

func (r *OrderRepository) List(ctx context.Context) ([]domain.Order, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	result := make([]domain.Order, 0, len(r.orders))
	for _, order := range r.orders {
		result = append(result, order)
	}
	return result, nil
}

func (r *OrderRepository) Save(ctx context.Context, order domain.Order) (domain.Order, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if order.IdempotencyKey != "" {
		if id, ok := r.byKey[order.IdempotencyKey]; ok && id != order.ID {
			existing := r.orders[id]
			if !existing.SameCheckoutRequest(order) {
				return domain.Order{}, domain.ErrIdempotencyConflict
			}
			return existing, nil
		}
	}
	r.orders[order.ID] = order
	if order.IdempotencyKey != "" {
		r.byKey[order.IdempotencyKey] = order.ID
	}
	return order, nil
}

func (r *OrderRepository) FindByID(ctx context.Context, id string) (domain.Order, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	order, ok := r.orders[id]
	if !ok {
		return domain.Order{}, errors.New("order not found")
	}
	return order, nil
}

func (r *OrderRepository) FindByIdempotencyKey(ctx context.Context, key string) (domain.Order, bool, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	id, ok := r.byKey[key]
	if !ok {
		return domain.Order{}, false, nil
	}
	return r.orders[id], true, nil
}
