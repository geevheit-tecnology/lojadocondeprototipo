package http

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
)

type apiHandler struct {
	app    application.Services
	logger *slog.Logger
}

type response struct {
	Success bool        `json:"success"`
	Data    any         `json:"data,omitempty"`
	Error   *apiError   `json:"error,omitempty"`
	Meta    interface{} `json:"meta,omitempty"`
}

type apiError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (h apiHandler) health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, response{Success: true, Data: map[string]string{"status": "ok"}})
}

func (h apiHandler) devAdminToken(w http.ResponseWriter, r *http.Request) {
	token, err := h.app.Auth.Issue(domain.AuthUser{
		ID: "dev-admin", Email: "admin@lojdoconde.local", Role: domain.RoleAdmin,
	}, 2*time.Hour)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "TOKEN_CREATE_FAILED", "Nao foi possivel criar token")
		return
	}
	writeJSON(w, http.StatusCreated, response{Success: true, Data: map[string]string{"access_token": token, "token_type": "Bearer"}})
}

func (h apiHandler) listProducts(w http.ResponseWriter, r *http.Request) {
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	pageSize, _ := strconv.Atoi(r.URL.Query().Get("page_size"))
	products, total, err := h.app.Products.List(r.Context(), domain.ProductSearch{
		Query: r.URL.Query().Get("q"), Page: page, PageSize: pageSize,
	})
	if err != nil {
		writeError(w, http.StatusBadRequest, "PRODUCT_LIST_FAILED", "Nao foi possivel listar produtos")
		return
	}
	writeJSON(w, http.StatusOK, response{Success: true, Data: products, Meta: map[string]int{"total": total}})
}

func (h apiHandler) adminDashboard(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r.Context())
	orders, err := h.app.OrderRepository.List(r.Context())
	if err != nil {
		writeError(w, 500, "DASHBOARD_FAILED", "Falha no painel")
		return
	}
	var revenue int64
	pending := 0
	for _, o := range orders {
		if o.Status == domain.OrderPendingPayment {
			pending++
		}
		if o.Status == domain.OrderPaid || o.Status == domain.OrderProcessing || o.Status == domain.OrderShipped || o.Status == domain.OrderDelivered {
			revenue += o.TotalCents
		}
	}
	writeJSON(w, 200, response{Success: true, Data: map[string]any{"actor": user.Email, "orders_pending_payment": pending, "orders": len(orders), "revenue_cents": revenue}})
}

func (h apiHandler) saveAdminProduct(w http.ResponseWriter, r *http.Request) {
	var input application.SaveProductInput
	if err := decodeBody(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_BODY", "Dados invalidos")
		return
	}
	if id := r.PathValue("id"); id != "" {
		input.ID = id
	}
	product, err := h.app.AdminProducts.Save(r.Context(), input)
	if err != nil {
		writeError(w, http.StatusBadRequest, "PRODUCT_SAVE_FAILED", "Nao foi possivel salvar o produto")
		return
	}
	status := http.StatusCreated
	if r.Method == http.MethodPatch {
		status = http.StatusOK
	}
	writeJSON(w, status, response{Success: true, Data: product})
}

func (h apiHandler) archiveAdminProduct(w http.ResponseWriter, r *http.Request) {
	product, err := h.app.AdminProducts.Archive(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusNotFound, "PRODUCT_NOT_FOUND", "Produto nao encontrado")
		return
	}
	writeJSON(w, http.StatusOK, response{Success: true, Data: product})
}

func (h apiHandler) getProduct(w http.ResponseWriter, r *http.Request) {
	product, err := h.app.Products.FindBySlug(r.Context(), r.PathValue("slug"))
	if err != nil {
		writeError(w, http.StatusNotFound, "PRODUCT_NOT_FOUND", "Produto nao encontrado")
		return
	}
	writeJSON(w, http.StatusOK, response{Success: true, Data: product})
}

func (h apiHandler) createOrder(w http.ResponseWriter, r *http.Request) {
	var input application.CreateOrderInput
	if err := decodeBody(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_BODY", "Dados invalidos")
		return
	}
	input.IdempotencyKey = r.Header.Get("Idempotency-Key")
	order, err := h.app.Orders.Create(r.Context(), input)
	if err != nil {
		if errors.Is(err, domain.ErrIdempotencyConflict) {
			writeError(w, http.StatusConflict, "CHECKOUT_CONFLICT", "Esta tentativa já foi usada com outros dados. Confira seus pedidos antes de iniciar uma nova compra.")
			return
		}
		writeError(w, http.StatusBadRequest, "ORDER_CREATE_FAILED", "Nao foi possivel criar o pedido")
		return
	}
	token, err := h.app.Auth.Issue(domain.AuthUser{ID: order.ID, Email: order.CustomerEmail, Role: domain.RoleCustomer}, 30*24*time.Hour)
	if err != nil {
		writeError(w, 500, "TOKEN_FAILED", "Falha ao emitir acompanhamento")
		return
	}
	writeJSON(w, http.StatusCreated, response{Success: true, Data: map[string]any{"order": order, "access_token": token}})
}

func (h apiHandler) createPayment(w http.ResponseWriter, r *http.Request) {
	var input struct {
		OrderID string               `json:"order_id"`
		Method  domain.PaymentMethod `json:"method"`
	}
	if err := decodeBody(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_BODY", "Dados invalidos")
		return
	}
	user, authErr := h.app.Auth.Verify(bearerToken(r.Header.Get("Authorization")))
	if authErr != nil || (user.ID != input.OrderID && user.Role != domain.RoleAdmin) {
		writeError(w, http.StatusUnauthorized, "AUTH_REQUIRED", "Autenticacao obrigatoria")
		return
	}
	payment, err := h.app.Payments.Create(r.Context(), input.OrderID, input.Method)
	if err != nil {
		writeError(w, http.StatusBadRequest, "PAYMENT_CREATE_FAILED", "Nao foi possivel criar o pagamento")
		return
	}
	writeJSON(w, http.StatusCreated, response{Success: true, Data: payment})
}

func (h apiHandler) paymentWebhook(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_BODY", "Dados invalidos")
		return
	}
	var input struct {
		EventID string         `json:"event_id"`
		Payment domain.Payment `json:"payment"`
	}
	if err := json.Unmarshal(body, &input); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_BODY", "Dados invalidos")
		return
	}
	err = h.app.Webhooks.HandlePayment(r.Context(), application.PaymentWebhookInput{
		EventID: input.EventID, Payment: input.Payment, Body: body, Signature: r.Header.Get("X-Webhook-Signature"),
	})
	if err != nil {
		writeError(w, http.StatusUnauthorized, "WEBHOOK_REJECTED", "Webhook rejeitado")
		return
	}
	writeJSON(w, http.StatusAccepted, response{Success: true})
}

func writeJSON(w http.ResponseWriter, status int, payload response) {
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, response{Success: false, Error: &apiError{Code: code, Message: message}})
}

func signWebhookForTests(secret string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

func decodeBody(w http.ResponseWriter, r *http.Request, v any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(v); err != nil {
		return err
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		return fmt.Errorf("unexpected trailing data")
	}
	return nil
}
func (h apiHandler) getOrder(w http.ResponseWriter, r *http.Request) {
	user, err := h.app.Auth.Verify(bearerToken(r.Header.Get("Authorization")))
	if err != nil || (user.ID != r.PathValue("id") && user.Role != domain.RoleAdmin && user.Role != domain.RoleSuperAdmin) {
		writeError(w, 401, "AUTH_REQUIRED", "Link de acompanhamento invalido")
		return
	}
	order, err := h.app.OrderRepository.FindByID(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, 404, "NOT_FOUND", "Pedido nao encontrado")
		return
	}
	order.IdempotencyKey = ""
	writeJSON(w, 200, response{Success: true, Data: order})
}
func (h apiHandler) listOrders(w http.ResponseWriter, r *http.Request) {
	orders, err := h.app.OrderRepository.List(r.Context())
	if err != nil {
		writeError(w, 500, "LIST_FAILED", "Falha ao listar pedidos")
		return
	}
	writeJSON(w, 200, response{Success: true, Data: orders})
}
func (h apiHandler) updateOrder(w http.ResponseWriter, r *http.Request) {
	var input struct{ Status domain.OrderStatus }
	if decodeBody(w, r, &input) != nil {
		writeError(w, 400, "INVALID_BODY", "Dados invalidos")
		return
	}
	order, err := h.app.OrderRepository.FindByID(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, 404, "NOT_FOUND", "Pedido nao encontrado")
		return
	}
	// Payment approval belongs exclusively to the verified gateway webhook.
	if input.Status == domain.OrderPaid || input.Status == domain.OrderRefunded {
		writeError(w, 400, "PAYMENT_REQUIRED", "Status depende de confirmacao do gateway")
		return
	}
	if order.PaymentReview {
		writeError(w, 409, "PAYMENT_REVIEW", "Pagamento exige revisao antes de movimentar pedido")
		return
	}
	if order.TransitionTo(input.Status) != nil {
		writeError(w, 400, "INVALID_TRANSITION", "Transicao de status invalida")
		return
	}
	order, err = h.app.OrderRepository.Save(r.Context(), order)
	if err != nil {
		writeError(w, 409, "UPDATE_FAILED", "Nao foi possivel atualizar")
		return
	}
	writeJSON(w, 200, response{Success: true, Data: order})
}
