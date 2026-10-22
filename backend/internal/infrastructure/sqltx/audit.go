package sqltx

import (
	"context"
	"database/sql"
	"lojado-conde/backend/internal/domain"
)

// LOCAL configuration is transaction-scoped, so pooled connections never leak
// the previous administrator's identity to another request.
func Begin(ctx context.Context, db *sql.DB) (*sql.Tx, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	if _, err = tx.ExecContext(ctx, `SELECT set_config('app.audit_actor',$1,true)`, domain.AuditActor(ctx)); err != nil {
		tx.Rollback()
		return nil, err
	}
	return tx, nil
}
