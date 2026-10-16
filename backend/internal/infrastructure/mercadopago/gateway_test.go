package mercadopago

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestWebhookSignature(t *testing.T) {
	g := Gateway{Secret: "test-secret"}
	ts := fmt.Sprint(time.Now().UnixMilli())
	mac := hmac.New(sha256.New, []byte(g.Secret))
	mac.Write([]byte("id:123;request-id:req;ts:" + ts + ";"))
	signature := "ts=" + ts + ",v1=" + hex.EncodeToString(mac.Sum(nil))
	if !g.Verify(signature, "req", "123") {
		t.Fatal("valid signature rejected")
	}
	if g.Verify(signature, "req", "456") || g.Verify(signature, "", "123") {
		t.Fatal("forged signature accepted")
	}
}
func TestGatewayRequiresSecureURLs(t *testing.T) {
	if (&Gateway{Token: "t", Secret: "1234567890123456", StoreURL: "http://store", WebhookURL: "https://api"}).Validate() == nil {
		t.Fatal("insecure URL accepted")
	}
}

func TestPartialRefundRequiresReview(t *testing.T) {
	g := Gateway{Client: &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"id":123,"status":"approved","payment_method_id":"pix","external_reference":"order-1","currency_id":"BRL","transaction_amount":100,"transaction_amount_refunded":20}`)), Header: make(http.Header)}, nil
	})}}
	payment, err := g.FetchPayment(context.Background(), "123")
	if err != nil {
		t.Fatal(err)
	}
	if !payment.Review {
		t.Fatal("partial refund was not flagged")
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
