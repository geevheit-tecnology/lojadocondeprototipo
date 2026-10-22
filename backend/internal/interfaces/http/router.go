package http

import (
	"context"
	"crypto/subtle"
	"golang.org/x/crypto/bcrypt"
	"log/slog"
	"net/http"
	"time"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/mercadopago"
)

type RouterConfig struct {
	MediaUpload        func(context.Context, string, []byte) (string, error)
	MediaDir           string
	DatabaseConfigured bool
	Receipts           *ReceiptHandler
	SettlePayment      func(context.Context, domain.Payment) error
	MercadoPago        *mercadopago.Gateway
	AllowedOrigins     []string
	AppEnv             string
	AdminEmail         string
	AdminPasswordHash  string
	Readiness          func(context.Context) error
	Automation         *AutomationHandler
}

func NewRouter(app application.Services, logger *slog.Logger, cfg RouterConfig) http.Handler {
	api := apiHandler{app: app, logger: logger}
	mux := http.NewServeMux()
	mux.Handle("GET /api/v1/admin/system", requireRole(app.Auth, func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, response{Success: true, Data: map[string]any{"database": cfg.DatabaseConfigured, "media": cfg.MediaDir != "" || cfg.MediaUpload != nil, "payments": cfg.MercadoPago != nil, "environment": cfg.AppEnv}})
	}, domain.RoleAdmin, domain.RoleSuperAdmin))
	registerMedia(mux, app.Auth, cfg.MediaDir, cfg.MediaUpload)
	if cfg.Receipts != nil {
		cfg.Receipts.Register(mux)
	}
	mux.HandleFunc("GET /api/v1/health", api.health)
	if cfg.AppEnv == "development" {
		mux.HandleFunc("POST /api/v1/auth/dev-admin-token", api.devAdminToken)
	}
	mux.HandleFunc("GET /api/v1/ready", func(w http.ResponseWriter, r *http.Request) {
		if cfg.Readiness != nil {
			if err := cfg.Readiness(r.Context()); err != nil {
				writeError(w, 503, "NOT_READY", "Banco indisponivel")
				return
			}
		}
		writeJSON(w, 200, response{Success: true})
	})
	mux.Handle("POST /api/v1/auth/login", rateLimitWithLimit(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			Email    string
			Password string
		}
		if decodeBody(w, r, &input) != nil {
			writeError(w, 400, "INVALID_BODY", "Dados invalidos")
			return
		}
		validPassword := bcrypt.CompareHashAndPassword([]byte(cfg.AdminPasswordHash), []byte(input.Password)) == nil
		if cfg.AdminEmail == "" || subtle.ConstantTimeCompare([]byte(input.Email), []byte(cfg.AdminEmail)) != 1 || !validPassword {
			writeError(w, 401, "INVALID_LOGIN", "E-mail ou senha invalidos")
			return
		}
		token, err := app.Auth.Issue(domain.AuthUser{ID: "owner", Email: cfg.AdminEmail, Role: domain.RoleAdmin}, 2*time.Hour)
		if err != nil {
			writeError(w, 500, "LOGIN_FAILED", "Falha no login")
			return
		}
		writeJSON(w, 200, response{Success: true, Data: map[string]string{"access_token": token}})
	}), 10))
	mux.HandleFunc("GET /api/v1/orders/{id}", api.getOrder)
	mux.Handle("GET /api/v1/admin/orders", requireRole(app.Auth, api.listOrders, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PATCH /api/v1/admin/orders/{id}", requireRole(app.Auth, api.updateOrder, domain.RoleAdmin, domain.RoleSuperAdmin))
	if cfg.Automation != nil {
		cfg.Automation.Register(mux, app.Auth)
	}
	mux.HandleFunc("GET /api/v1/products", api.listProducts)
	mux.HandleFunc("GET /api/v1/products/{slug}", api.getProduct)
	mux.HandleFunc("POST /api/v1/orders", api.createOrder)
	mux.HandleFunc("POST /api/v1/payments", api.createPayment)
	if cfg.AppEnv == "development" {
		mux.HandleFunc("POST /api/v1/webhooks/payment", api.paymentWebhook)
	}
	if cfg.MercadoPago != nil {
		mux.HandleFunc("POST /api/v1/webhooks/mercadopago", func(w http.ResponseWriter, r *http.Request) {
			id := r.URL.Query().Get("data.id")
			if !cfg.MercadoPago.Verify(r.Header.Get("X-Signature"), r.Header.Get("X-Request-Id"), id) {
				writeError(w, 401, "INVALID_SIGNATURE", "Assinatura invalida")
				return
			}
			payment, err := cfg.MercadoPago.FetchPayment(r.Context(), id)
			if err != nil {
				writeError(w, 503, "PROVIDER_FAILED", "Falha ao consultar pagamento")
				return
			}
			if cfg.SettlePayment != nil {
				if err = cfg.SettlePayment(r.Context(), payment); err != nil {
					writeError(w, 503, "SETTLEMENT_FAILED", "Pagamento exige verificacao")
					return
				}
				writeJSON(w, 200, response{Success: true})
				return
			}
			order, err := app.OrderRepository.FindByID(r.Context(), payment.OrderID)
			if err != nil || payment.AmountCents != order.TotalCents {
				writeError(w, 409, "PAYMENT_MISMATCH", "Pagamento divergente")
				return
			}
			if _, err = app.Payments.Save(r.Context(), payment); err != nil {
				writeError(w, 503, "SAVE_FAILED", "Falha ao registrar pagamento")
				return
			}
			if payment.Status == domain.PaymentApproved && order.Status == domain.OrderPendingPayment {
				if _, err = app.Orders.MarkPaid(r.Context(), order.ID); err != nil {
					writeError(w, 503, "UPDATE_FAILED", "Falha ao atualizar pedido")
					return
				}
			}
			writeJSON(w, 200, response{Success: true})
		})
	}
	mux.Handle("GET /api/v1/admin/dashboard", requireRole(app.Auth, api.adminDashboard, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("GET /api/v1/admin/products", requireRole(app.Auth, func(w http.ResponseWriter, r *http.Request) {
		products, err := app.AdminProducts.List(r.Context())
		if err != nil {
			writeError(w, 500, "LIST_FAILED", "Falha ao listar produtos")
			return
		}
		writeJSON(w, 200, response{Success: true, Data: products})
	}, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("POST /api/v1/admin/products", requireRole(app.Auth, api.saveAdminProduct, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PATCH /api/v1/admin/products/{id}", requireRole(app.Auth, api.saveAdminProduct, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PATCH /api/v1/admin/products/{id}/status", requireRole(app.Auth, api.setProductStatus, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PATCH /api/v1/admin/products/{id}/variants/{variantID}/stock", requireRole(app.Auth, api.adjustStock, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("DELETE /api/v1/admin/products/{id}", requireRole(app.Auth, api.archiveAdminProduct, domain.RoleAdmin, domain.RoleSuperAdmin))
	return requestLog(logger, cors(cfg.AllowedOrigins, rateLimit(recoverer(errorEnvelope(mux)))))
}
