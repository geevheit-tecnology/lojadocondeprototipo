package http

import "net/http"

func (h apiHandler) setProductStatus(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Status string `json:"status"`
	}
	if decodeBody(w, r, &input) != nil {
		writeError(w, 400, "INVALID_BODY", "Dados inválidos")
		return
	}
	p, err := h.app.AdminProducts.SetStatus(r.Context(), r.PathValue("id"), input.Status)
	if err != nil {
		writeError(w, 400, "STATUS_FAILED", "Não foi possível alterar a publicação.")
		return
	}
	writeJSON(w, 200, response{Success: true, Data: p})
}

func (h apiHandler) adjustStock(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Quantity *int `json:"quantity"`
		Expected *int `json:"expected_stock"`
	}
	if decodeBody(w, r, &input) != nil || input.Quantity == nil || input.Expected == nil {
		writeError(w, 400, "INVALID_BODY", "Informe a quantidade e o estoque consultado.")
		return
	}
	p, err := h.app.AdminProducts.AdjustStock(r.Context(), r.PathValue("id"), r.PathValue("variantID"), *input.Quantity, *input.Expected)
	if err != nil {
		writeError(w, 409, "STOCK_CONFLICT", "Não foi possível ajustar. O estoque pode ter mudado; atualize a lista antes de tentar novamente.")
		return
	}
	writeJSON(w, 200, response{Success: true, Data: p})
}
