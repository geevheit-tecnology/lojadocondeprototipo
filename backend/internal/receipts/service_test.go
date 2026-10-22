package receipts

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/memory"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

func testService(t *testing.T, status domain.OrderStatus, review bool) (*Service, string) {
	t.Helper()
	orders := memory.NewOrderRepository()
	order := domain.Order{ID: domain.NewID(), Number: "LC-TESTE-001", Status: status, PaymentReview: review, CustomerName: "João da Conceição", CustomerEmail: "joao@example.com", CustomerPhone: "11999999999", Address: "Retirada na loja", CreatedAt: time.Date(2026, 10, 16, 15, 30, 0, 0, time.UTC), Items: []domain.OrderItem{{Name: "Camisa de Linho — edição especial", SKU: "CAM-001", Quantity: 2, UnitCents: 12990, TotalCents: 25980}}, SubtotalCents: 25980, TotalCents: 25980, IdempotencyKey: "never-export-this-secret"}
	orders.Save(context.Background(), order)
	return &Service{Orders: orders, Business: NewBusinessStore(nil)}, order.ID
}
func TestDocumentStatusAndNoSecrets(t *testing.T) {
	for _, tc := range []struct {
		status       domain.OrderStatus
		review, paid bool
	}{{domain.OrderPendingPayment, false, false}, {domain.OrderPaid, false, true}, {domain.OrderDelivered, false, true}, {domain.OrderCancelled, false, false}, {domain.OrderRefunded, false, false}, {domain.OrderPaid, true, false}} {
		s, id := testService(t, tc.status, tc.review)
		d, err := s.Document(context.Background(), id)
		if err != nil {
			t.Fatal(err)
		}
		if d.PaymentConfirmed != tc.paid {
			t.Fatalf("wrong payment declaration for %s", tc.status)
		}
		b, _ := json.Marshal(d)
		if bytes.Contains(b, []byte("never-export")) {
			t.Fatal("private idempotency key exported")
		}
		if !strings.Contains(Text(d), "2 x R$ 129,90 = R$ 259,80") {
			t.Fatal("incorrect product totals")
		}
	}
}
func TestPDFContainsEmbeddedLogoAndPages(t *testing.T) {
	s, id := testService(t, domain.OrderPaid, false)
	d, _ := s.Document(context.Background(), id)
	pdf, err := PDF(d)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.HasPrefix(pdf, []byte("%PDF-")) || !bytes.Contains(pdf, []byte("/Subtype /Image")) {
		t.Fatal("not a PDF with embedded logo")
	}
	if path := os.Getenv("RECEIPT_PREVIEW_PATH"); path != "" {
		d.OrderNumber = "EXEMPLO-SEM-VALIDADE"
		d.Title = "Exemplo de recibo"
		d.Notice = "DOCUMENTO DE DEMONSTRAÇÃO. Não comprova compra ou pagamento."
		preview, e := PDF(d)
		if e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(path, preview, 0600); e != nil {
			t.Fatal(e)
		}
	}
	d.Items = make([]Item, 90)
	for i := range d.Items {
		d.Items[i] = Item{Name: "Produto com acentuação e descrição longa para verificar paginação", SKU: "SKU-123", Quantity: 1, UnitCents: 100, TotalCents: 100}
	}
	pdf, err = PDF(d)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Count(pdf, []byte("/Type /Page\n")) < 2 {
		t.Fatal("long document was not paginated")
	}
}

func TestPDFLongBusinessAndProductNames(t *testing.T) {
	s, id := testService(t, domain.OrderPendingPayment, false)
	d, err := s.Document(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	d.Business = Business{Name: strings.Repeat("São João ", 26), Address: strings.Repeat("Endereço São Paulo/SP ", 11), Document: strings.Repeat("Documento ", 24), Email: strings.Repeat("contato ", 30), Phone: strings.Repeat("telefone ", 26)}
	d.Items = []Item{{Name: strings.Repeat("Descrição longa com acentuação e variações ", 80) + "FINAL-DO-PRODUTO", SKU: "EXTREMO-001", Quantity: 1, UnitCents: 1000, TotalCents: 1000}}
	pdf, err := PDF(d)
	if err != nil || !bytes.HasPrefix(pdf, []byte("%PDF-")) || bytes.Count(pdf, []byte("/Type /Page\n")) < 2 {
		t.Fatalf("long PDF pagination failed: %v", err)
	}
	if path := os.Getenv("RECEIPT_LONG_PREVIEW_PATH"); path != "" {
		if err = os.WriteFile(path, pdf, 0600); err != nil {
			t.Fatal(err)
		}
	}
}
func TestBusinessSettingsAndDisabledDelivery(t *testing.T) {
	s, id := testService(t, domain.OrderPaid, false)
	if s.Business.Save(context.Background(), Business{}) == nil {
		t.Fatal("empty business name accepted")
	}
	address := "Praça da Sé, 25 - Sala 2 - Sé - São Paulo/SP - CEP 01001-000"
	if err := s.Business.Save(context.Background(), Business{Name: "Loja de João", Document: "Documento informado pela loja", Address: address}); err != nil {
		t.Fatal(err)
	}
	doc, _ := s.Document(context.Background(), id)
	if doc.Business.Name != "Loja de João" {
		t.Fatal("branding not updated")
	}
	order, err := s.Orders.FindByID(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	order.Address = "Retirada na loja. Endereço cadastral: " + address
	if _, err = s.Orders.Save(context.Background(), order); err != nil {
		t.Fatal(err)
	}
	doc, err = s.Document(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	if doc.Business.Address != address || doc.Customer.Address != order.Address || strings.Count(Text(doc), address) != 2 {
		t.Fatal("receipt lost the store or customer address, city, UF or CEP")
	}
	if pdf, err := PDF(doc); err != nil || !bytes.HasPrefix(pdf, []byte("%PDF-")) {
		t.Fatalf("PDF with postal addresses: %v", err)
	}
	d := NewDelivery(nil)
	d.EmailEnabled = false
	d.WhatsAppEnabled = false
	d.Client = &http.Client{Transport: transport(func(r *http.Request) (*http.Response, error) {
		t.Fatal("external call while disabled")
		return nil, nil
	})}
	if _, _, err := d.Send(context.Background(), doc, "email", nil); err != ErrDisabled {
		t.Fatalf("expected disabled, got %v", err)
	}
}

type transport func(*http.Request) (*http.Response, error)

func (f transport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestEmailContainsOnlyPDFAndOriginalCustomer(t *testing.T) {
	s, id := testService(t, domain.OrderPendingPayment, false)
	doc, _ := s.Document(context.Background(), id)
	pdf, _ := PDF(doc)
	d := &Delivery{EmailKey: "fake-key", EmailFrom: "Loja <loja@example.com>"}
	d.Client = &http.Client{Transport: transport(func(r *http.Request) (*http.Response, error) {
		var payload struct {
			To          []string                             `json:"to"`
			Attachments []struct{ Filename, Content string } `json:"attachments"`
			Subject     string                               `json:"subject"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			t.Fatal(err)
		}
		if len(payload.To) != 1 || payload.To[0] != doc.Customer.Email {
			t.Fatal("email sent to wrong customer")
		}
		if len(payload.Attachments) != 1 || !strings.HasSuffix(payload.Attachments[0].Filename, ".pdf") {
			t.Fatal("customer did not receive PDF only")
		}
		decoded, _ := base64.StdEncoding.DecodeString(payload.Attachments[0].Content)
		if !bytes.HasPrefix(decoded, []byte("%PDF-")) {
			t.Fatal("bad PDF attachment")
		}
		if !strings.Contains(payload.Subject, "Resumo do pedido") {
			t.Fatal("pending payment was described as paid")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"id":"email-provider-test"}`)), Header: make(http.Header)}, nil
	})}
	ref, err := d.sendEmail(context.Background(), doc, pdf, "stable-key")
	if err != nil || ref != "email-provider-test" {
		t.Fatalf("email adapter failed: %v", err)
	}
}
func TestBrazilPhoneValidation(t *testing.T) {
	for _, v := range []string{"(11) 99999-9999", "5511999999999"} {
		if p, e := BrazilPhone(v); e != nil || p != "5511999999999" {
			t.Fatal("phone not normalized")
		}
	}
	if _, e := BrazilPhone("123"); e == nil {
		t.Fatal("invalid phone accepted")
	}
}

func TestWhatsAppUploadsAndSendsPDFDocument(t *testing.T) {
	s, id := testService(t, domain.OrderPaid, false)
	doc, _ := s.Document(context.Background(), id)
	pdf, _ := PDF(doc)
	calls := 0
	delivery := &Delivery{MetaToken: "fake-token", MetaPhoneID: "test-phone", MetaVersion: "test-version"}
	delivery.Client = &http.Client{Transport: transport(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.Header.Get("Authorization") != "Bearer fake-token" {
			t.Fatal("WhatsApp request lacks authentication")
		}
		if strings.HasSuffix(r.URL.Path, "/media") {
			if err := r.ParseMultipartForm(4 << 20); err != nil {
				t.Fatal(err)
			}
			defer r.MultipartForm.RemoveAll()
			f, header, err := r.FormFile("file")
			if err != nil {
				t.Fatal(err)
			}
			defer f.Close()
			data, _ := io.ReadAll(f)
			if header.Header.Get("Content-Type") != "application/pdf" || !bytes.HasPrefix(data, []byte("%PDF-")) {
				t.Fatal("WhatsApp attachment is not a PDF")
			}
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"id":"test-media"}`)), Header: make(http.Header)}, nil
		}
		var payload struct {
			To       string                        `json:"to"`
			Type     string                        `json:"type"`
			Document struct{ ID, Filename string } `json:"document"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			t.Fatal(err)
		}
		if payload.To != "5511999999999" || payload.Type != "document" || payload.Document.ID != "test-media" || !strings.HasSuffix(payload.Document.Filename, ".pdf") {
			t.Fatal("wrong WhatsApp document payload")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"messages":[{"id":"test-message"}]}`)), Header: make(http.Header)}, nil
	})}
	ref, err := delivery.sendWhatsApp(context.Background(), doc, pdf, "5511999999999")
	if err != nil || ref != "test-message" || calls != 2 {
		t.Fatalf("WhatsApp adapter failed: %v", err)
	}
}
