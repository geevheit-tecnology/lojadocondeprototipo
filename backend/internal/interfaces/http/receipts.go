package http

import (
	"encoding/json"
	"errors"
	"fmt"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/receipts"
	"net/http"
)

type ReceiptHandler struct {
	Service  *receipts.Service
	Delivery *receipts.Delivery
	Auth     application.AuthService
}

func (h *ReceiptHandler) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/orders/{id}/receipt", h.customerPDF)
	mux.HandleFunc("POST /api/v1/orders/{id}/receipt/email", h.email)
	mux.Handle("GET /api/v1/admin/orders/{id}/export", requireRole(h.Auth, h.export, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("POST /api/v1/admin/orders/{id}/receipt/whatsapp", requireRole(h.Auth, h.whatsapp, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("GET /api/v1/admin/receipt-settings", requireRole(h.Auth, h.settings, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PUT /api/v1/admin/receipt-settings", requireRole(h.Auth, h.saveSettings, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.HandleFunc("GET /api/v1/receipts/capabilities", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, response{Success: true, Data: map[string]bool{"email_enabled": h.Delivery != nil && h.Delivery.EmailEnabled, "whatsapp_enabled": h.Delivery != nil && h.Delivery.WhatsAppEnabled}})
	})
}
func (h *ReceiptHandler) authorized(w http.ResponseWriter, r *http.Request) bool {
	u, e := h.Auth.Verify(bearerToken(r.Header.Get("Authorization")))
	if e != nil || !((u.Role == domain.RoleCustomer && u.ID == r.PathValue("id")) || u.Role == domain.RoleAdmin || u.Role == domain.RoleSuperAdmin) {
		writeError(w, 401, "AUTH_REQUIRED", "Acesso ao pedido obrigatorio")
		return false
	}
	return true
}
func (h *ReceiptHandler) customerPDF(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r) {
		return
	}
	format := r.URL.Query().Get("format")
	if format != "" && format != "pdf" {
		writeError(w, 403, "ADMIN_ONLY", "Exportacao tecnica exclusiva do lojista")
		return
	}
	h.file(w, r, "pdf")
}
func (h *ReceiptHandler) export(w http.ResponseWriter, r *http.Request) {
	format := r.URL.Query().Get("format")
	if format == "" {
		format = "pdf"
	}
	if format != "pdf" && format != "json" && format != "txt" {
		writeError(w, 400, "INVALID_FORMAT", "Formato invalido")
		return
	}
	h.file(w, r, format)
}
func (h *ReceiptHandler) file(w http.ResponseWriter, r *http.Request, format string) {
	doc, err := h.Service.Document(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, 404, "NOT_FOUND", "Pedido nao encontrado")
		return
	}
	var data []byte
	mime := "application/pdf"
	switch format {
	case "pdf":
		data, err = receipts.PDF(doc)
	case "json":
		data, err = json.MarshalIndent(doc, "", "  ")
		mime = "application/json; charset=utf-8"
	case "txt":
		data = []byte(receipts.Text(doc))
		mime = "text/plain; charset=utf-8"
	}
	if err != nil {
		writeError(w, 500, "DOCUMENT_FAILED", "Nao foi possivel gerar o documento")
		return
	}
	w.Header().Set("Content-Type", mime)
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, receipts.Filename(doc, format)))
	w.Header().Set("Cache-Control", "no-store, private")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(200)
	w.Write(data)
}
func (h *ReceiptHandler) email(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r) {
		return
	}
	h.send(w, r, "email")
}
func (h *ReceiptHandler) whatsapp(w http.ResponseWriter, r *http.Request) { h.send(w, r, "whatsapp") }
func (h *ReceiptHandler) send(w http.ResponseWriter, r *http.Request, channel string) {
	if h.Delivery == nil || (channel == "email" && !h.Delivery.EmailEnabled) || (channel == "whatsapp" && !h.Delivery.WhatsAppEnabled) {
		writeError(w, 503, "DELIVERY_DISABLED", "Envio externo ainda nao ativado pela loja")
		return
	}
	doc, err := h.Service.Document(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, 404, "NOT_FOUND", "Pedido nao encontrado")
		return
	}
	pdf, err := receipts.PDF(doc)
	if err != nil {
		writeError(w, 500, "DOCUMENT_FAILED", "Falha ao gerar PDF")
		return
	}
	ref, already, err := h.Delivery.Send(r.Context(), doc, channel, pdf)
	if err != nil {
		switch {
		case errors.Is(err, receipts.ErrWindowClosed):
			writeError(w, 409, "WHATSAPP_WINDOW_CLOSED", "Cliente precisa iniciar uma conversa no WhatsApp; use o compartilhamento manual do PDF")
		case errors.Is(err, receipts.ErrDeliveryPending):
			writeError(w, 409, "DELIVERY_UNCERTAIN", "Envio anterior precisa ser conferido no provedor antes de repetir")
		default:
			writeError(w, 503, "DELIVERY_FAILED", "Nao foi possivel confirmar o envio; confira o provedor antes de repetir")
		}
		return
	}
	writeJSON(w, 202, response{Success: true, Data: map[string]any{"provider_reference": ref, "already_sent": already, "message": "PDF aceito pelo provedor para envio; a entrega ao destinatario depende do servico"}})
}
func (h *ReceiptHandler) settings(w http.ResponseWriter, r *http.Request) {
	business, err := h.Service.Business.Load(r.Context())
	if err != nil {
		writeError(w, 500, "SETTINGS_FAILED", "Falha ao consultar dados da loja")
		return
	}
	writeJSON(w, 200, response{Success: true, Data: business})
}
func (h *ReceiptHandler) saveSettings(w http.ResponseWriter, r *http.Request) {
	var business receipts.Business
	if decodeBody(w, r, &business) != nil {
		writeError(w, 400, "INVALID_BODY", "Dados invalidos")
		return
	}
	if h.Service.Business.Save(r.Context(), business) != nil {
		writeError(w, 400, "INVALID_SETTINGS", "Confira os dados da loja")
		return
	}
	h.settings(w, r)
}
