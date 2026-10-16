package postgres

import (
	"context"
	"database/sql"
)

type WebhookEventRepository struct {
	db *sql.DB
}

func NewWebhookEventRepository(db *sql.DB) WebhookEventRepository {
	return WebhookEventRepository{db: db}
}

func (r WebhookEventRepository) Seen(ctx context.Context, eventID string) (bool, error) {
	var exists bool
	err := r.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM webhook_events WHERE id = $1)`, eventID).Scan(&exists)
	return exists, err
}

func (r WebhookEventRepository) MarkProcessed(ctx context.Context, eventID string) error {
	_, err := r.db.ExecContext(ctx, `
		INSERT INTO webhook_events (id, provider)
		VALUES ($1, 'payment')
		ON CONFLICT (id) DO NOTHING
	`, eventID)
	return err
}
