package http

import (
	"crypto/subtle"
	"io"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/automation"
	"lojado-conde/backend/internal/domain"
	"net/http"
)

type AutomationHandler struct{ Service *automation.Service }

func (h *AutomationHandler) Register(mux *http.ServeMux, auth application.AuthService) {
	mux.HandleFunc("GET /api/v1/webhooks/whatsapp", h.verify)
	mux.HandleFunc("POST /api/v1/webhooks/whatsapp", h.receive)
	mux.Handle("GET /api/v1/admin/automation", requireRole(auth, h.status, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PATCH /api/v1/admin/automation", requireRole(auth, h.settings, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.Handle("PATCH /api/v1/admin/automation/inbox/{id}", requireRole(auth, h.resolve, domain.RoleAdmin, domain.RoleSuperAdmin))
}
func (h *AutomationHandler) verify(w http.ResponseWriter, r *http.Request) {
	c := h.Service.Config
	if !c.Enabled || c.VerifyToken == "" {
		writeError(w, 503, "DISABLED", "Integracao desativada")
		return
	}
	if r.URL.Query().Get("hub.mode") != "subscribe" || subtle.ConstantTimeCompare([]byte(r.URL.Query().Get("hub.verify_token")), []byte(c.VerifyToken)) != 1 {
		writeError(w, 403, "INVALID_TOKEN", "Verificacao rejeitada")
		return
	}
	w.Header().Set("Content-Type", "text/plain")
	w.Write([]byte(r.URL.Query().Get("hub.challenge")))
}
func (h *AutomationHandler) receive(w http.ResponseWriter, r *http.Request) {
	if !h.Service.Config.Enabled || h.Service.DB == nil {
		writeError(w, 503, "DISABLED", "Integracao desativada")
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 256<<10))
	if err != nil {
		writeError(w, 413, "INVALID_BODY", "Corpo invalido")
		return
	}
	if !h.Service.Signature(body, r.Header.Get("X-Hub-Signature-256")) {
		writeError(w, 401, "INVALID_SIGNATURE", "Assinatura invalida")
		return
	}
	if h.Service.Enqueue(r.Context(), body) != nil {
		writeError(w, 503, "QUEUE_FAILED", "Falha ao registrar evento")
		return
	}
	writeJSON(w, 200, response{Success: true})
}
func (h *AutomationHandler) status(w http.ResponseWriter, r *http.Request) {
	data := map[string]any{"available": h.Service.Config.Enabled, "database": h.Service.DB != nil, "enabled": false, "daily_ai_limit": 0, "ai_configured": h.Service.Config.AIKey != "", "billing_note": "Contadores de uso, nao fatura. Confira cobrancas nos provedores.", "inbox": []any{}}
	if h.Service.DB == nil {
		writeJSON(w, 200, response{Success: true, Data: data})
		return
	}
	var enabled bool
	var limit int
	if h.Service.DB.QueryRowContext(r.Context(), `SELECT enabled,daily_ai_limit FROM automation_settings WHERE id=true`).Scan(&enabled, &limit) != nil {
		writeError(w, 503, "DATABASE_NOT_READY", "Aplique as migrations")
		return
	}
	data["enabled"] = enabled
	data["daily_ai_limit"] = limit
	var ai, failures, replies, sendFailures int
	err := h.Service.DB.QueryRowContext(r.Context(), `SELECT COALESCE(sum(ai_requests),0),COALESCE(sum(ai_failures),0),COALESCE(sum(replies),0),COALESCE(sum(send_failures),0) FROM automation_usage WHERE day=CURRENT_DATE`).Scan(&ai, &failures, &replies, &sendFailures)
	if err != nil {
		writeError(w, 500, "USAGE_FAILED", "Falha ao consultar uso")
		return
	}
	data["ai_requests_today"] = ai
	data["ai_failures_today"] = failures
	data["replies_today"] = replies
	data["send_failures_today"] = sendFailures
	rows, err := h.Service.DB.QueryContext(r.Context(), `SELECT id,sender,body,status,handoff,reply FROM whatsapp_inbox WHERE handoff=true OR status='failed' ORDER BY received_at DESC LIMIT 50`)
	if err != nil {
		writeError(w, 500, "INBOX_FAILED", "Falha ao consultar atendimentos")
		return
	}
	defer rows.Close()
	inbox := []map[string]any{}
	for rows.Next() {
		var id, sender, body, status, reply string
		var handoff bool
		if rows.Scan(&id, &sender, &body, &status, &handoff, &reply) != nil {
			writeError(w, 500, "INBOX_FAILED", "Falha ao ler atendimento")
			return
		}
		inbox = append(inbox, map[string]any{"id": id, "sender": sender, "body": body, "status": status, "handoff": handoff, "reply": reply})
	}
	if rows.Err() != nil {
		writeError(w, 500, "INBOX_FAILED", "Falha ao ler atendimento")
		return
	}
	data["inbox"] = inbox
	writeJSON(w, 200, response{Success: true, Data: data})
}
func (h *AutomationHandler) settings(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Enabled bool `json:"enabled"`
		Limit   int  `json:"daily_ai_limit"`
	}
	if decodeBody(w, r, &input) != nil || input.Limit < 0 || input.Limit > 1000 {
		writeError(w, 400, "INVALID_SETTINGS", "Limite deve ser entre 0 e 1000")
		return
	}
	if h.Service.DB == nil || (!h.Service.Config.Enabled && input.Enabled) {
		writeError(w, 409, "DISABLED", "Ativacao externa ainda nao configurada")
		return
	}
	if _, err := h.Service.DB.ExecContext(r.Context(), `UPDATE automation_settings SET enabled=$1,daily_ai_limit=$2 WHERE id=true`, input.Enabled, input.Limit); err != nil {
		writeError(w, 500, "SAVE_FAILED", "Falha ao salvar")
		return
	}
	h.status(w, r)
}
func (h *AutomationHandler) resolve(w http.ResponseWriter, r *http.Request) {
	if h.Service.DB == nil {
		writeError(w, 409, "DISABLED", "Banco nao configurado")
		return
	}
	result, err := h.Service.DB.ExecContext(r.Context(), `UPDATE whatsapp_inbox SET handoff=false,status=CASE WHEN status='failed' THEN 'resolved' ELSE status END WHERE sender=(SELECT sender FROM whatsapp_inbox WHERE id=$1)`, r.PathValue("id"))
	if err != nil {
		writeError(w, 500, "UPDATE_FAILED", "Falha ao atualizar")
		return
	}
	n, _ := result.RowsAffected()
	if n == 0 {
		writeError(w, 404, "NOT_FOUND", "Atendimento nao encontrado")
		return
	}
	writeJSON(w, 200, response{Success: true})
}
