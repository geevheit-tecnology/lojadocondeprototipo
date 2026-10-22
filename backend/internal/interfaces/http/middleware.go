package http

import (
	"context"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
)

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(status int) {
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}

func requestLog(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(sw, r)
		logger.Info("http_request", "method", r.Method, "path", r.URL.Path, "status", sw.status, "duration_ms", time.Since(start).Milliseconds())
	})
}

func recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if recover() != nil {
				writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Erro interno")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func errorEnvelope(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		next.ServeHTTP(w, r)
	})
}

func cors(allowedOrigins []string, next http.Handler) http.Handler {
	allowed := map[string]bool{}
	for _, origin := range allowedOrigins {
		allowed[origin] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if allowed[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key, X-Webhook-Signature")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

type rateBucket struct {
	count      int
	windowEnds time.Time
}

func rateLimit(next http.Handler) http.Handler {
	return rateLimitWithLimit(next, 120)
}

func rateLimitWithLimit(next http.Handler, maxRequests int) http.Handler {
	var mu sync.Mutex
	buckets := map[string]rateBucket{}
	const window = time.Minute

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ip := clientIP(r)
		now := time.Now()
		mu.Lock()
		if len(buckets) > 10000 {
			for key, entry := range buckets {
				if entry.windowEnds.Before(now) {
					delete(buckets, key)
				}
			}
		}
		bucket := buckets[ip]
		if bucket.windowEnds.Before(now) {
			bucket = rateBucket{windowEnds: now.Add(window)}
		}
		bucket.count++
		buckets[ip] = bucket
		mu.Unlock()
		if bucket.count > maxRequests {
			w.Header().Set("Retry-After", "60")
			writeError(w, http.StatusTooManyRequests, "RATE_LIMITED", "Muitas requisicoes. Tente novamente em instantes.")
			return
		}
		next.ServeHTTP(w, r)
	})
}

type userContextKey struct{}

func requireRole(auth application.AuthService, handler http.HandlerFunc, roles ...domain.Role) http.Handler {
	allowed := map[domain.Role]bool{}
	for _, role := range roles {
		allowed[role] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := bearerToken(r.Header.Get("Authorization"))
		if token == "" {
			writeError(w, http.StatusUnauthorized, "AUTH_REQUIRED", "Autenticacao obrigatoria")
			return
		}
		user, err := auth.Verify(token)
		if err != nil {
			writeError(w, http.StatusUnauthorized, "INVALID_TOKEN", "Sessao invalida")
			return
		}
		if !allowed[user.Role] {
			writeError(w, http.StatusForbidden, "FORBIDDEN", "Acesso nao autorizado")
			return
		}
		ctx := context.WithValue(domain.WithAuditActor(r.Context(), user.ID), userContextKey{}, user)
		handler(w, r.WithContext(ctx))
	})
}

func currentUser(ctx context.Context) (domain.AuthUser, bool) {
	user, ok := ctx.Value(userContextKey{}).(domain.AuthUser)
	return user, ok
}

func bearerToken(header string) string {
	const prefix = "Bearer "
	if !strings.HasPrefix(header, prefix) {
		return ""
	}
	return strings.TrimSpace(strings.TrimPrefix(header, prefix))
}

func clientIP(r *http.Request) string {

	host := r.RemoteAddr
	if idx := strings.LastIndex(host, ":"); idx > 0 {
		return host[:idx]
	}
	return host
}
