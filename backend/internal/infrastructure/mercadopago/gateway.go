package mercadopago

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"lojado-conde/backend/internal/domain"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

type Gateway struct {
	Token, Secret, StoreURL, WebhookURL string
	Client                              *http.Client
}

func (g *Gateway) Validate() error {
	if g.Token == "" || len(g.Secret) < 16 {
		return errors.New("Mercado Pago credentials incomplete")
	}
	for _, raw := range []string{g.StoreURL, g.WebhookURL} {
		u, e := url.Parse(raw)
		if e != nil || u.Scheme != "https" || u.Host == "" {
			return errors.New("payment URLs must use HTTPS")
		}
	}
	return nil
}
func (g *Gateway) request(ctx context.Context, method, path string, payload any, out any) error {
	var body io.Reader
	if payload != nil {
		b, e := json.Marshal(payload)
		if e != nil {
			return e
		}
		body = bytes.NewReader(b)
	}
	req, e := http.NewRequestWithContext(ctx, method, "https://api.mercadopago.com"+path, body)
	if e != nil {
		return e
	}
	req.Header.Set("Authorization", "Bearer "+g.Token)
	req.Header.Set("Content-Type", "application/json")
	res, e := g.Client.Do(req)
	if e != nil {
		return e
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return errors.New("payment provider unavailable")
	}
	return json.NewDecoder(io.LimitReader(res.Body, 256<<10)).Decode(out)
}
func (g *Gateway) CreatePayment(order domain.Order, method domain.PaymentMethod) (domain.Payment, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	// Hosted checkout accepts payment details only on the provider's own page.
	payload := map[string]any{"external_reference": order.ID, "items": []map[string]any{{"id": order.ID, "title": "Pedido " + order.Number, "quantity": 1, "currency_id": "BRL", "unit_price": float64(order.TotalCents) / 100}}, "payer": map[string]string{"email": order.CustomerEmail}, "notification_url": g.WebhookURL, "back_urls": map[string]string{"success": g.StoreURL + "/pedidos", "pending": g.StoreURL + "/pedidos", "failure": g.StoreURL + "/pedidos"}}
	var result struct {
		ID  string `json:"id"`
		URL string `json:"init_point"`
	}
	if e := g.request(ctx, "POST", "/checkout/preferences", payload, &result); e != nil {
		return domain.Payment{}, e
	}
	u, e := url.Parse(result.URL)
	if e != nil || u.Scheme != "https" || !(u.Hostname() == "mercadopago.com.br" || strings.HasSuffix(u.Hostname(), ".mercadopago.com.br")) {
		return domain.Payment{}, errors.New("invalid payment URL")
	}
	return domain.Payment{ID: order.ID, OrderID: order.ID, Method: method, Status: domain.PaymentPending, AmountCents: order.TotalCents, GatewayRef: result.ID, CheckoutURL: result.URL}, nil
}
func (g *Gateway) Verify(signature, requestID, dataID string) bool {
	if g.Secret == "" || requestID == "" || dataID == "" {
		return false
	}
	var ts, v1 string
	for _, part := range strings.Split(signature, ",") {
		k, v, ok := strings.Cut(strings.TrimSpace(part), "=")
		if ok {
			if k == "ts" {
				ts = v
			}
			if k == "v1" {
				v1 = v
			}
		}
	}
	timestamp, e := strconv.ParseInt(ts, 10, 64)
	if e != nil {
		return false
	}
	if timestamp > 1e12 {
		timestamp /= 1000
	}
	if timestamp <= 0 {
		return false
	}
	// Authenticated retries may arrive long after the original event. The
	// provider lookup and atomic settlement make replayed events harmless.

	manifest := fmt.Sprintf("id:%s;request-id:%s;ts:%s;", strings.ToLower(dataID), requestID, ts)
	mac := hmac.New(sha256.New, []byte(g.Secret))
	mac.Write([]byte(manifest))
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(v1))
}

// FetchPayment never trusts amount, order or status supplied by the webhook.
func (g *Gateway) FetchPayment(ctx context.Context, id string) (domain.Payment, error) {
	var result struct {
		ID        int64   `json:"id"`
		Status    string  `json:"status"`
		Method    string  `json:"payment_method_id"`
		Reference string  `json:"external_reference"`
		Currency  string  `json:"currency_id"`
		Amount    float64 `json:"transaction_amount"`
		Refunded  float64 `json:"transaction_amount_refunded"`
	}
	if e := g.request(ctx, "GET", "/v1/payments/"+url.PathEscape(id), nil, &result); e != nil {
		return domain.Payment{}, e
	}
	if result.Currency != "BRL" || result.Reference == "" || strconv.FormatInt(result.ID, 10) != id {
		return domain.Payment{}, errors.New("invalid provider payment")
	}
	review := result.Refunded > 0
	status := domain.PaymentPending
	switch result.Status {
	case "approved":
		status = domain.PaymentApproved
	case "rejected":
		status = domain.PaymentDenied
	case "cancelled":
		status = domain.PaymentCancelled
	case "pending", "in_process", "authorized":
	default:
		review = true
	}
	method := domain.PaymentCard
	if result.Method == "pix" {
		method = domain.PaymentPIX
	}
	return domain.Payment{ID: result.Reference, OrderID: result.Reference, Method: method, Status: status, AmountCents: int64(math.Round(result.Amount * 100)), GatewayRef: id, Review: review, RawStatus: result.Status}, nil
}
