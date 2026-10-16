package automation

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"strings"
	"testing"
)

type transportFunc func(*http.Request) (*http.Response, error)

func (f transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestDisabledAutomationMakesNoCalls(t *testing.T) {
	called := false
	s := New(nil, Config{}, nil)
	s.Client = &http.Client{Transport: transportFunc(func(r *http.Request) (*http.Response, error) { called = true; return nil, nil })}
	s.Run(context.Background())
	if called {
		t.Fatal("disabled automation made external call")
	}
}
func TestSignatureRejectsTamperedBody(t *testing.T) {
	s := New(nil, Config{AppSecret: "test-secret"}, nil)
	body := []byte(`{"object":"whatsapp_business_account"}`)
	mac := hmac.New(sha256.New, []byte("test-secret"))
	mac.Write(body)
	signature := "sha256=" + hex.EncodeToString(mac.Sum(nil))
	if !s.Signature(body, signature) {
		t.Fatal("valid signature rejected")
	}
	if s.Signature([]byte("tampered"), signature) || s.Signature(body, "") {
		t.Fatal("tampered signature accepted")
	}
}
func TestAIQuotaFailureCanUseCatalogFallback(t *testing.T) {
	s := New(nil, Config{AIKey: "fake", AIModel: "fake-model"}, nil)
	s.Client = &http.Client{Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
		if r.Header.Get("x-goog-api-key") != "fake" {
			t.Fatal("missing auth")
		}
		return &http.Response{StatusCode: 429, Body: io.NopCloser(strings.NewReader(`{}`)), Header: make(http.Header)}, nil
	})}
	if _, err := s.generate(context.Background(), "qual preco?", "Camisa R$ 10"); err == nil {
		t.Fatal("quota error ignored")
	}
}
