package http

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/infrastructure/memory"
)

func testRouter() http.Handler {
	products := memory.NewProductRepository()
	orders := memory.NewOrderRepository()
	payments := memory.NewPaymentRepository()
	app := application.Services{
		Products:        application.NewProductService(products),
		AdminProducts:   application.NewAdminProductService(products),
		Orders:          application.NewOrderService(orders, products),
		Payments:        application.NewPaymentService(payments, orders, memory.NewMockPaymentGateway()),
		Webhooks:        application.NewWebhookService(memory.NewWebhookEventRepository(), payments, orders, "test-webhook-secret"),
		OrderRepository: orders,
		Auth:            application.NewAuthService("test-jwt-secret-with-enough-length"),
	}
	return NewRouter(app, slog.Default(), RouterConfig{AppEnv: "development", AllowedOrigins: []string{"https://store.local"}})
}

func TestAdminCreateProduct(t *testing.T) {
	router := testRouter()
	token := issueDevToken(t, router)
	body := `{"name":"Calca Social Conde","description":"Calca alfaiataria","sku":"CAL-SOC-CON","price_cents":18990,"status":"PUBLISHED"}`
	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()

	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d body=%s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
}

func issueDevToken(t *testing.T, router http.Handler) string {
	t.Helper()
	tokenReq := httptest.NewRequest(http.MethodPost, "/api/v1/auth/dev-admin-token", nil)
	tokenRec := httptest.NewRecorder()
	router.ServeHTTP(tokenRec, tokenReq)
	if tokenRec.Code != http.StatusCreated {
		t.Fatalf("expected token status 201, got %d", tokenRec.Code)
	}
	var payload struct {
		Success bool `json:"success"`
		Data    struct {
			AccessToken string `json:"access_token"`
		} `json:"data"`
	}
	if err := json.NewDecoder(tokenRec.Body).Decode(&payload); err != nil {
		t.Fatal(err)
	}
	if !payload.Success || payload.Data.AccessToken == "" {
		t.Fatalf("expected token payload")
	}
	return payload.Data.AccessToken
}

func TestHealthCORS(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	req.Header.Set("Origin", "https://store.local")
	rec := httptest.NewRecorder()

	testRouter().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://store.local" {
		t.Fatalf("expected cors origin, got %q", got)
	}
}

func TestAdminDashboardRequiresAuth(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/dashboard", nil)
	rec := httptest.NewRecorder()

	testRouter().ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", rec.Code)
	}
}

func TestAdminDashboardWithDevToken(t *testing.T) {
	router := testRouter()
	token := issueDevToken(t, router)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/dashboard", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d body=%s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
}
