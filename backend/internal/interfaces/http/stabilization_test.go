package http

import (
	"encoding/json"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestCheckoutCollisionDoesNotIssueTokenOrExposeKey(t *testing.T) {
	router := testRouter()
	checkout := func(customer string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("POST", "/api/v1/orders", strings.NewReader(`{"CustomerName":"`+customer+`","CustomerEmail":"`+customer+`@example.com","Items":[{"ProductID":"prod_camisa_linho","VariantID":"var_cam_p","Quantity":1}]}`))
		r.Header.Set("Idempotency-Key", "private-idempotency-value")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		return w
	}
	first := checkout("Alice")
	if first.Code != 201 {
		t.Fatal(first.Body.String())
	}
	if strings.Contains(first.Body.String(), "private-idempotency-value") || strings.Contains(first.Body.String(), "IdempotencyKey") {
		t.Fatal("internal checkout key exposed in JSON")
	}
	if first.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("checkout response can be cached")
	}
	conflict := checkout("Bob")
	if conflict.Code != 409 || strings.Contains(conflict.Body.String(), "access_token") || strings.Contains(conflict.Body.String(), "Alice") {
		t.Fatalf("unsafe collision: %d %s", conflict.Code, conflict.Body.String())
	}
	if retry := checkout("Alice"); retry.Code != 201 {
		t.Fatal("identical retry rejected")
	}
}

func TestPrivateTrackingRejectsForeignExpiredAndInvalidTokens(t *testing.T) {
	router := testRouter()
	request := httptest.NewRequest("POST", "/api/v1/orders", strings.NewReader(`{"CustomerName":"Alice","CustomerEmail":"alice@example.com","Items":[{"ProductID":"prod_camisa_linho","VariantID":"var_cam_p","Quantity":1}]}`))
	request.Header.Set("Idempotency-Key", "tracking-security")
	created := httptest.NewRecorder()
	router.ServeHTTP(created, request)
	if created.Code != 201 {
		t.Fatal(created.Body.String())
	}
	var result struct {
		Data struct {
			Order struct{ ID string }
			Token string `json:"access_token"`
		}
	}
	if err := json.Unmarshal(created.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	auth := application.NewAuthService("test-jwt-secret-with-enough-length")
	foreign, _ := auth.Issue(domain.AuthUser{ID: "other-order", Email: "bob@example.com", Role: domain.RoleCustomer}, time.Hour)
	expired, _ := auth.Issue(domain.AuthUser{ID: result.Data.Order.ID, Email: "alice@example.com", Role: domain.RoleCustomer}, -time.Hour)
	for _, token := range []string{"", "invalid-token", foreign, expired} {
		r := httptest.NewRequest("GET", "/api/v1/orders/"+result.Data.Order.ID, nil)
		r.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		if w.Code != 401 || strings.Contains(w.Body.String(), "Alice") {
			t.Fatalf("tracking leaked customer data: %d", w.Code)
		}
	}
	r := httptest.NewRequest("GET", "/api/v1/orders/"+result.Data.Order.ID, nil)
	r.Header.Set("Authorization", "Bearer "+result.Data.Token)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, r)
	if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("valid private tracking failed or can be cached")
	}
	missing, _ := auth.Issue(domain.AuthUser{ID: "missing-order", Email: "alice@example.com", Role: domain.RoleCustomer}, time.Hour)
	r = httptest.NewRequest("GET", "/api/v1/orders/missing-order", nil)
	r.Header.Set("Authorization", "Bearer "+missing)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, r)
	if w.Code != 404 {
		t.Fatal("missing order not handled")
	}
}

func TestLoginHasDedicatedRateLimit(t *testing.T) {
	router := testRouter()
	for i := 0; i < 11; i++ {
		r := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{"Email":"unknown@example.com","Password":"wrong"}`))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		want := 401
		if i == 10 {
			want = 429
		}
		if w.Code != want {
			t.Fatalf("attempt %d: %d", i+1, w.Code)
		}
		if i == 10 && w.Header().Get("Retry-After") == "" {
			t.Fatal("rate limit lacks retry guidance")
		}
	}
	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/health", nil))
	if w.Code != 200 {
		t.Fatal("login bucket blocks the catalog API")
	}
}
