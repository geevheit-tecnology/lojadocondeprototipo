package http

import (
	"context"
	"encoding/json"
	"log/slog"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/memory"
	"lojado-conde/backend/internal/receipts"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func receiptRouter(t *testing.T) (http.Handler, string, string, string) {
	t.Helper()
	orders := memory.NewOrderRepository()
	o := domain.Order{ID: domain.NewID(), Number: "LC-TEST", Status: domain.OrderPendingPayment, CustomerName: "Cliente", CustomerEmail: "client@example.com", Items: []domain.OrderItem{{Name: "Camisa", SKU: "CAM", Quantity: 1, UnitCents: 10000, TotalCents: 10000}}, SubtotalCents: 10000, TotalCents: 10000}
	orders.Save(context.Background(), o)
	auth := application.NewAuthService("test-private-key")
	customer, _ := auth.Issue(domain.AuthUser{ID: o.ID, Email: o.CustomerEmail, Role: domain.RoleCustomer}, time.Hour)
	admin, _ := auth.Issue(domain.AuthUser{ID: "owner", Email: "owner@example.com", Role: domain.RoleAdmin}, time.Hour)
	h := &ReceiptHandler{Service: &receipts.Service{Orders: orders, Business: receipts.NewBusinessStore(nil)}, Delivery: receipts.NewDelivery(nil), Auth: auth}
	h.Delivery.EmailEnabled = false
	h.Delivery.WhatsAppEnabled = false
	return NewRouter(application.Services{Auth: auth}, slog.Default(), RouterConfig{Receipts: h}), o.ID, customer, admin
}
func TestReceiptFormatsAreRoleProtected(t *testing.T) {
	router, id, customer, admin := receiptRouter(t)
	for _, tc := range []struct {
		path, token string
		status      int
	}{{"/orders/" + id + "/receipt", "", 401}, {"/orders/" + id + "/receipt", customer, 200}, {"/orders/" + id + "/receipt?format=json", customer, 403}, {"/admin/orders/" + id + "/export?format=json", customer, 403}, {"/admin/orders/" + id + "/export?format=txt", customer, 403}, {"/admin/orders/" + id + "/export?format=json", admin, 200}, {"/admin/orders/" + id + "/export?format=txt", admin, 200}} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("GET", "/api/v1"+tc.path, nil)
		r.Header.Set("Authorization", "Bearer "+tc.token)
		router.ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Fatalf("%s: expected %d got %d: %s", tc.path, tc.status, w.Code, w.Body.String())
		}
		if tc.status == 200 && strings.Contains(tc.path, "receipt") && !strings.Contains(tc.path, "json") {
			if !strings.HasPrefix(w.Body.String(), "%PDF-") {
				t.Fatal("not PDF")
			}
			if w.Header().Get("Cache-Control") != "no-store, private" {
				t.Fatal("private document can be cached")
			}
		}
	}
}
func TestReceiptCannotReadAnotherCustomersOrder(t *testing.T) {
	router, id, _, _ := receiptRouter(t)
	auth := application.NewAuthService("test-private-key")
	other, _ := auth.Issue(domain.AuthUser{ID: "different-order", Email: "other@example.com", Role: domain.RoleCustomer}, time.Hour)
	r := httptest.NewRequest("GET", "/api/v1/orders/"+id+"/receipt", nil)
	r.Header.Set("Authorization", "Bearer "+other)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, r)
	if w.Code != 401 {
		t.Fatal("cross-customer receipt access accepted")
	}
}
func TestReceiptDeliveryStaysDisabled(t *testing.T) {
	router, id, customer, _ := receiptRouter(t)
	w := httptest.NewRecorder()
	r := httptest.NewRequest("POST", "/api/v1/orders/"+id+"/receipt/email", nil)
	r.Header.Set("Authorization", "Bearer "+customer)
	router.ServeHTTP(w, r)
	if w.Code != 503 {
		t.Fatal("disabled email adapter was used")
	}
	w = httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/receipts/capabilities", nil))
	var result struct{ Data map[string]bool }
	json.Unmarshal(w.Body.Bytes(), &result)
	if result.Data["email_enabled"] || result.Data["whatsapp_enabled"] {
		t.Fatal("external sending enabled unexpectedly")
	}
}
