package domain

import "context"

type auditActorKey struct{}

// Audit actor is a server-authenticated identifier, never an email or token.
func WithAuditActor(ctx context.Context, actor string) context.Context {
	return context.WithValue(ctx, auditActorKey{}, actor)
}
func AuditActor(ctx context.Context) string {
	actor, _ := ctx.Value(auditActorKey{}).(string)
	if actor == "" {
		return "system"
	}
	return actor
}
