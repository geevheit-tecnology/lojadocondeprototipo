package http

import (
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestAdminStockAndPublicationAreProtected(t *testing.T) {
	router := testRouter()
	owner := issueDevToken(t, router)
	customer, err := application.NewAuthService("test-jwt-secret-with-enough-length").Issue(domain.AuthUser{ID: "buyer", Email: "buyer@example.com", Role: domain.RoleCustomer}, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	for _, endpoint := range []string{"/api/v1/admin/products/prod_camisa_linho/status", "/api/v1/admin/products/prod_camisa_linho/variants/var_cam_p/stock"} {
		for _, token := range []string{"", customer} {
			req := httptest.NewRequest("PATCH", endpoint, strings.NewReader(`{"status":"DRAFT","quantity":10,"expected_stock":8}`))
			if token != "" {
				req.Header.Set("Authorization", "Bearer "+token)
			}
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != 401 && rec.Code != 403 {
				t.Fatalf("unprotected admin operation: %d", rec.Code)
			}
		}
	}
	for _, item := range []struct {
		path, body string
		want       int
	}{
		{"/api/v1/admin/products/prod_camisa_linho/variants/var_cam_p/stock", `{"quantity":10,"expected_stock":8}`, 200},
		{"/api/v1/admin/products/prod_camisa_linho/variants/var_cam_p/stock", `{"quantity":12,"expected_stock":8}`, 409},
		{"/api/v1/admin/products/prod_camisa_linho/variants/var_cam_p/stock", `{"quantity":12}`, 400},
		{"/api/v1/admin/products/prod_camisa_linho/status", `{"status":"DRAFT"}`, 200},
		{"/api/v1/admin/products/prod_camisa_linho/status", `{"status":"BOGUS"}`, 400},
	} {
		req := httptest.NewRequest("PATCH", item.path, strings.NewReader(item.body))
		req.Header.Set("Authorization", "Bearer "+owner)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != item.want {
			t.Fatalf("want %d got %d %s", item.want, rec.Code, rec.Body.String())
		}
	}
}
