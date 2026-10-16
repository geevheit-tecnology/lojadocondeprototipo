package memory

import (
	"context"
	"sync"
)

type WebhookEventRepository struct {
	mu     sync.RWMutex
	events map[string]bool
}

func NewWebhookEventRepository() *WebhookEventRepository {
	return &WebhookEventRepository{events: map[string]bool{}}
}

func (r *WebhookEventRepository) Seen(ctx context.Context, eventID string) (bool, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return r.events[eventID], nil
}

func (r *WebhookEventRepository) MarkProcessed(ctx context.Context, eventID string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.events[eventID] = true
	return nil
}
