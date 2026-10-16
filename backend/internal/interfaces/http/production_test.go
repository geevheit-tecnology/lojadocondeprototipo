package http

import (
	"context"
	"encoding/json"
	"golang.org/x/crypto/bcrypt"
	"log/slog"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/automation"
	"lojado-conde/backend/internal/infrastructure/memory"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestProductionHasNoPublicAdminToken(t *testing.T) {
	router := NewRouter(application.Services{}, slog.Default(), RouterConfig{AppEnv: "production"})
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest("POST", "/api/v1/auth/dev-admin-token", nil))
	if rec.Code != 404 {
		t.Fatalf("unsafe endpoint exposed: %d", rec.Code)
	}
}
func TestOwnerLoginValidatesPassword(t *testing.T) {
	hash, _ := bcrypt.GenerateFromPassword([]byte("owner-test-password"), bcrypt.MinCost)
	router := NewRouter(application.Services{Auth: application.NewAuthService("test-signing-secret")}, slog.Default(), RouterConfig{AdminEmail: "owner@example.com", AdminPasswordHash: string(hash)})
	for _, item := range []struct {
		password string
		status   int
	}{{"wrong", 401}, {"owner-test-password", 200}} {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(`{"Email":"owner@example.com","Password":"`+item.password+`"}`)))
		if rec.Code != item.status {
			t.Fatalf("login returned %d", rec.Code)
		}
	}
}
func TestOrderCheckoutAndPrivateTracking(t *testing.T) {
	router := testRouter()
	rec := httptest.NewRecorder()
	req := httptest.NewRequest("POST", "/api/v1/orders", strings.NewReader(`{"CustomerName":"Cliente","CustomerEmail":"client@example.com","ShippingCents":0,"DiscountCents":12990,"Items":[{"ProductID":"prod_camisa_linho","VariantID":"var_cam_p","Quantity":1}]}`))
	req.Header.Set("Idempotency-Key", "private-checkout-test")
	router.ServeHTTP(rec, req)
	if rec.Code != 201 {
		t.Fatalf("checkout: %d %s", rec.Code, rec.Body.String())
	}
	var result struct {
		Data struct {
			Order struct {
				ID         string
				TotalCents int64
			}
			Token string `json:"access_token"`
		}
	}
	json.Unmarshal(rec.Body.Bytes(), &result)
	if result.Data.Order.TotalCents != 12990 {
		t.Fatal("client changed authoritative price")
	}
	for _, item := range []struct {
		token  string
		status int
	}{{"", 401}, {result.Data.Token, 200}} {
		r := httptest.NewRequest("GET", "/api/v1/orders/"+result.Data.Order.ID, nil)
		r.Header.Set("Authorization", "Bearer "+item.token)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		if w.Code != item.status {
			t.Fatalf("tracking returned %d", w.Code)
		}
	}
	req = httptest.NewRequest("POST", "/api/v1/payments", strings.NewReader(`{"order_id":"`+result.Data.Order.ID+`","method":"PIX"}`))
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != 401 {
		t.Fatal("anonymous payment creation accepted")
	}
}
func TestDisabledWhatsAppWebhookRejectsRequests(t *testing.T) {
	h := &AutomationHandler{Service: automation.New(nil, automation.Config{}, nil)}
	router := NewRouter(application.Services{}, slog.Default(), RouterConfig{Automation: h})
	for _, method := range []string{"GET", "POST"} {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(method, "/api/v1/webhooks/whatsapp", nil))
		if rec.Code != 503 {
			t.Fatalf("disabled webhook returned %d", rec.Code)
		}
	}
}
func TestReadinessReportsDatabaseFailure(t *testing.T) {
	router := NewRouter(application.Services{}, slog.Default(), RouterConfig{Readiness: func(context.Context) error { return context.DeadlineExceeded }})
	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/ready", nil))
	if w.Code != 503 {
		t.Fatal("readiness ignored DB failure")
	}
}
func TestRejectsForeignVariant(t *testing.T) {
	service := application.NewOrderService(memory.NewOrderRepository(), memory.NewProductRepository())
	_, err := service.Create(context.Background(), application.CreateOrderInput{IdempotencyKey: "foreign", CustomerName: "Cliente", CustomerEmail: "client@example.com", Items: []application.CreateOrderItemInput{{ProductID: "prod_camisa_linho", VariantID: "var_perf_100", Quantity: 1}}})
	if err == nil {
		t.Fatal("foreign variant accepted")
	}
}
