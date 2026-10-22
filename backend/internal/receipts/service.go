// Package receipts produces non-fiscal customer documents from server records.
package receipts

import (
	"bytes"
	"codeberg.org/go-pdf/fpdf"
	"context"
	"database/sql"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/sqltx"
	"os"
	"strings"
	"sync"
	"time"
	"unicode"
)

//go:embed assets/*
var assets embed.FS

type Business struct {
	Name     string `json:"name"`
	Document string `json:"document"`
	Address  string `json:"address"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
}
type BusinessStore struct {
	DB    *sql.DB
	mu    sync.RWMutex
	value Business
}

func NewBusinessStore(db *sql.DB) *BusinessStore {
	name := os.Getenv("RECEIPT_STORE_NAME")
	if name == "" {
		name = "Loja do Conde"
	}
	address := os.Getenv("RECEIPT_STORE_ADDRESS")
	if address == "" {
		address = "São Paulo/SP"
	}
	return &BusinessStore{DB: db, value: Business{Name: name, Document: os.Getenv("RECEIPT_STORE_DOCUMENT"), Address: address, Email: os.Getenv("RECEIPT_STORE_EMAIL"), Phone: os.Getenv("RECEIPT_STORE_PHONE")}}
}
func (s *BusinessStore) Load(ctx context.Context) (Business, error) {
	if s.DB == nil {
		s.mu.RLock()
		defer s.mu.RUnlock()
		return s.value, nil
	}
	var raw []byte
	err := s.DB.QueryRowContext(ctx, `SELECT value FROM store_settings WHERE key='receipt_business'`).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return s.value, nil
	}
	if err != nil {
		return Business{}, err
	}
	var b Business
	err = json.Unmarshal(raw, &b)
	return b, err
}
func (s *BusinessStore) Save(ctx context.Context, b Business) error {
	b.Name = strings.TrimSpace(b.Name)
	if b.Name == "" {
		return errors.New("store name required")
	}
	for _, v := range []string{b.Name, b.Document, b.Address, b.Email, b.Phone} {
		if len([]rune(v)) > 240 {
			return errors.New("business field too long")
		}
		for _, r := range v {
			if unicode.IsControl(r) {
				return errors.New("invalid character")
			}
		}
	}
	if s.DB == nil {
		s.mu.Lock()
		s.value = b
		s.mu.Unlock()
		return nil
	}
	data, err := json.Marshal(b)
	if err != nil {
		return err
	}
	tx, err := sqltx.Begin(ctx, s.DB)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, `INSERT INTO store_settings(key,value) VALUES('receipt_business',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, string(data)); err != nil {
		return err
	}
	return tx.Commit()
}

type Customer struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
}
type Item struct {
	Name       string `json:"name"`
	SKU        string `json:"sku"`
	Quantity   int    `json:"quantity"`
	UnitCents  int64  `json:"unit_cents"`
	TotalCents int64  `json:"total_cents"`
}
type Totals struct {
	SubtotalCents int64 `json:"subtotal_cents"`
	ShippingCents int64 `json:"shipping_cents"`
	DiscountCents int64 `json:"discount_cents"`
	TotalCents    int64 `json:"total_cents"`
}
type Document struct {
	SchemaVersion    string             `json:"schema_version"`
	Type             string             `json:"document_type"`
	Title            string             `json:"title"`
	OrderID          string             `json:"order_id"`
	OrderNumber      string             `json:"order_number"`
	OrderDate        time.Time          `json:"order_date"`
	GeneratedAt      time.Time          `json:"generated_at"`
	Currency         string             `json:"currency"`
	Status           domain.OrderStatus `json:"status"`
	StatusLabel      string             `json:"status_label"`
	PaymentConfirmed bool               `json:"payment_confirmed"`
	PaymentReview    bool               `json:"payment_review"`
	Business         Business           `json:"business"`
	Customer         Customer           `json:"customer"`
	Items            []Item             `json:"items"`
	Totals           Totals             `json:"totals"`
	Notice           string             `json:"notice"`
}
type Service struct {
	Orders   domain.OrderRepository
	Business *BusinessStore
}

func (s *Service) Document(ctx context.Context, id string) (Document, error) {
	order, err := s.Orders.FindByID(ctx, id)
	if err != nil {
		return Document{}, err
	}
	business, err := s.Business.Load(ctx)
	if err != nil {
		return Document{}, err
	}
	paid := !order.PaymentReview && (order.Status == domain.OrderPaid || order.Status == domain.OrderProcessing || order.Status == domain.OrderShipped || order.Status == domain.OrderDelivered)
	kind, title, notice := "order_summary", "Resumo do pedido", "Documento não fiscal. Este resumo não confirma pagamento."
	if paid {
		kind = "payment_receipt"
		title = "Recibo de pagamento"
		notice = "Documento não fiscal. Pagamento confirmado no sistema da loja."
	}
	if order.PaymentReview {
		notice = "Documento não fiscal. Pagamento em revisão; este documento não confirma quitação."
	}
	label := map[domain.OrderStatus]string{domain.OrderPendingPayment: "Aguardando pagamento", domain.OrderPaid: "Pagamento confirmado", domain.OrderProcessing: "Em preparação", domain.OrderShipped: "Enviado", domain.OrderDelivered: "Entregue", domain.OrderCancelled: "Cancelado", domain.OrderRefunded: "Reembolsado"}[order.Status]
	if order.PaymentReview {
		label = "Pagamento em revisão"
	}
	items := make([]Item, 0, len(order.Items))
	for _, i := range order.Items {
		items = append(items, Item{Name: i.Name, SKU: i.SKU, Quantity: i.Quantity, UnitCents: i.UnitCents, TotalCents: i.TotalCents})
	}
	return Document{SchemaVersion: "1.0", Type: kind, Title: title, OrderID: order.ID, OrderNumber: order.Number, OrderDate: order.CreatedAt, GeneratedAt: time.Now().UTC(), Currency: "BRL", Status: order.Status, StatusLabel: label, PaymentConfirmed: paid, PaymentReview: order.PaymentReview, Business: business, Customer: Customer{Name: order.CustomerName, Email: order.CustomerEmail, Phone: order.CustomerPhone, Address: order.Address}, Items: items, Totals: Totals{SubtotalCents: order.SubtotalCents, ShippingCents: order.ShippingCents, DiscountCents: order.DiscountCents, TotalCents: order.TotalCents}, Notice: notice}, nil
}
func Money(v int64) string { return fmt.Sprintf("R$ %d,%02d", v/100, v%100) }
func Text(d Document) string {
	var b strings.Builder
	fmt.Fprintf(&b, "%s\n%s\n", d.Business.Name, strings.ToUpper(d.Title))
	if d.Business.Document != "" {
		fmt.Fprintf(&b, "Documento da loja: %s\n", d.Business.Document)
	}
	if d.Business.Address != "" {
		fmt.Fprintf(&b, "Endereço da loja: %s\n", d.Business.Address)
	}
	fmt.Fprintf(&b, "Pedido: %s\nStatus: %s\nData da compra: %s\n\nCliente: %s\nE-mail: %s\nTelefone: %s\nRetirada/endereço: %s\n\nPRODUTOS\n", d.OrderNumber, d.StatusLabel, displayDate(d.OrderDate), d.Customer.Name, d.Customer.Email, d.Customer.Phone, d.Customer.Address)
	for _, i := range d.Items {
		fmt.Fprintf(&b, "%s | SKU %s | %d x %s = %s\n", i.Name, i.SKU, i.Quantity, Money(i.UnitCents), Money(i.TotalCents))
	}
	fmt.Fprintf(&b, "\nSubtotal: %s\nFrete: %s\nDesconto: %s\nTOTAL: %s\n\n%s\n", Money(d.Totals.SubtotalCents), Money(d.Totals.ShippingCents), Money(d.Totals.DiscountCents), Money(d.Totals.TotalCents), d.Notice)
	return b.String()
}
func displayDate(t time.Time) string {
	if t.IsZero() {
		return "Não informado"
	}
	location := time.FixedZone("BRT", -3*60*60)
	return t.In(location).Format("02/01/2006 15:04") + " (Brasília)"
}
func clean(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsControl(r) && r != '\n' {
			return -1
		}
		return r
	}, s)
}
func PDF(d Document) ([]byte, error) {
	regular, err := assets.ReadFile("assets/NotoSans-Regular.ttf")
	if err != nil {
		return nil, err
	}
	bold, err := assets.ReadFile("assets/NotoSans-Bold.ttf")
	if err != nil {
		return nil, err
	}
	logo, err := assets.ReadFile("assets/logo.jpg")
	if err != nil {
		return nil, err
	}
	p := fpdf.New("P", "mm", "A4", "")
	p.SetMargins(16, 16, 16)
	p.SetAutoPageBreak(false, 18)
	p.AddUTF8FontFromBytes("Noto", "", regular)
	p.AddUTF8FontFromBytes("Noto", "B", bold)
	p.SetTitle(d.Title+" - "+d.OrderNumber, true)
	p.SetAuthor(d.Business.Name, true)
	p.AliasNbPages("")
	p.RegisterImageOptionsReader("store-logo", fpdf.ImageOptions{ImageType: "JPG"}, bytes.NewReader(logo))
	p.SetFooterFunc(func() {
		p.SetY(277)
		p.SetDrawColor(224, 229, 234)
		p.Line(16, 275, 194, 275)
		p.SetFont("Noto", "", 8)
		p.SetTextColor(110, 120, 130)
		footer := p.SplitText("Documento não fiscal · "+clean(d.Business.Name), 145)
		footerText := "Documento não fiscal"
		if len(footer) > 0 {
			footerText = footer[0]
			if len(footer) > 1 {
				footerText += "…"
			}
		}
		p.CellFormat(150, 5, footerText, "", 0, "L", false, 0, "")
		p.CellFormat(28, 5, fmt.Sprintf("%d / {nb}", p.PageNo()), "", 0, "R", false, 0, "")
	})
	header := func() {
		p.AddPage()
		p.ImageOptions("store-logo", 16, 14, 24, 27, false, fpdf.ImageOptions{ImageType: "JPG"}, 0, "")
		p.SetXY(47, 16)
		p.SetFont("Noto", "B", 17)
		p.SetTextColor(17, 40, 56)
		p.MultiCell(147, 8, clean(d.Business.Name), "", "L", false)
		p.SetFont("Noto", "", 9)
		p.SetTextColor(100, 114, 125)
		for _, line := range []string{d.Business.Document, d.Business.Address, strings.TrimSpace(d.Business.Email + "  " + d.Business.Phone)} {
			if line != "" {
				p.SetX(47)
				p.MultiCell(147, 4.5, clean(line), "", "L", false)
			}
		}
		y := p.GetY() + 8
		if y < 49 {
			y = 49
		}
		p.SetFillColor(17, 40, 56)
		p.RoundedRect(16, y, 178, 22, 2, "1234", "F")
		p.SetXY(21, y+3)
		p.SetFont("Noto", "B", 14)
		p.SetTextColor(255, 255, 255)
		p.CellFormat(168, 7, d.Title, "", 1, "L", false, 0, "")
		p.SetX(21)
		p.SetFont("Noto", "", 8)
		p.CellFormat(168, 5, "Pedido "+d.OrderNumber, "", 0, "L", false, 0, "")
		p.SetXY(16, y+29)
		p.SetTextColor(17, 40, 56)
	}
	header()
	p.SetFont("Noto", "B", 10)
	p.MultiCell(178, 6, "DADOS DA COMPRA", "", "L", false)
	p.SetFont("Noto", "", 9)
	p.MultiCell(178, 5, "Cliente: "+clean(d.Customer.Name)+"\nE-mail: "+clean(d.Customer.Email)+"\nTelefone: "+clean(d.Customer.Phone)+"\nRetirada/endereço: "+clean(d.Customer.Address)+"\nData da compra: "+displayDate(d.OrderDate)+"\nStatus: "+d.StatusLabel, "", "L", false)
	p.Ln(7)
	tableHeader := func() {
		p.SetFont("Noto", "B", 8)
		p.SetFillColor(239, 242, 245)
		p.CellFormat(92, 9, "PRODUTO / SKU", "", 0, "L", true, 0, "")
		p.CellFormat(16, 9, "QTD.", "", 0, "C", true, 0, "")
		p.CellFormat(34, 9, "UNITÁRIO", "", 0, "R", true, 0, "")
		p.CellFormat(36, 9, "TOTAL", "", 1, "R", true, 0, "")
		p.SetFont("Noto", "", 9)
	}
	tableHeader()
	for _, i := range d.Items {
		lines := p.SplitText(clean(i.Name)+"\nSKU: "+clean(i.SKU), 86)
		if len(lines) == 0 {
			lines = []string{""}
		}
		firstPart := true
		for len(lines) > 0 {
			if p.GetY()+17 > 258 {
				header()
				tableHeader()
			}
			// Size each fragment using the space after the actual repeated header.
			capacity := max(1, int((258-p.GetY()-9)/5))
			count := min(capacity, len(lines))
			name := strings.Join(lines[:count], "\n")
			lines = lines[count:]
			height := max(17, float64(count)*5+9)
			y := p.GetY()
			p.SetXY(16, y+3)
			p.MultiCell(90, 5, name, "", "L", false)
			p.SetTextColor(17, 40, 56)
			p.SetFont("Noto", "", 9)
			p.SetXY(108, y+4)
			if firstPart {
				p.CellFormat(16, 6, fmt.Sprint(i.Quantity), "", 0, "C", false, 0, "")
				p.CellFormat(34, 6, Money(i.UnitCents), "", 0, "R", false, 0, "")
				p.CellFormat(36, 6, Money(i.TotalCents), "", 0, "R", false, 0, "")
			}
			p.SetDrawColor(230, 234, 238)
			p.Line(16, y+height, 194, y+height)
			p.SetXY(16, y+height+1)
			firstPart = false
		}
	}
	if p.GetY()+60 > 265 {
		header()
	}
	p.Ln(7)
	p.SetFont("Noto", "", 9)
	for _, row := range []struct {
		label string
		value int64
	}{{"Subtotal", d.Totals.SubtotalCents}, {"Frete", d.Totals.ShippingCents}, {"Desconto", d.Totals.DiscountCents}} {
		p.SetX(114)
		p.CellFormat(42, 7, row.label, "", 0, "L", false, 0, "")
		p.CellFormat(38, 7, Money(row.value), "", 1, "R", false, 0, "")
	}
	p.SetX(114)
	p.SetFont("Noto", "B", 12)
	p.CellFormat(42, 10, "TOTAL", "", 0, "L", false, 0, "")
	p.CellFormat(38, 10, Money(d.Totals.TotalCents), "", 1, "R", false, 0, "")
	p.Ln(6)
	p.SetFont("Noto", "", 8)
	p.SetTextColor(115, 124, 132)
	p.MultiCell(178, 5, d.Notice+"\nGerado em "+displayDate(d.GeneratedAt), "", "L", false)
	var output bytes.Buffer
	err = p.Output(&output)
	return output.Bytes(), err
}
