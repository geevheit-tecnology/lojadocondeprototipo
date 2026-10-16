package receipts

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/mail"
	"net/textproto"
	"os"
	"regexp"
	"strings"
	"time"
)

var ErrDisabled = errors.New("receipt delivery disabled")
var ErrDeliveryPending = errors.New("previous delivery requires verification")
var ErrWindowClosed = errors.New("customer must start a WhatsApp conversation first")

type Delivery struct {
	DB                                                       *sql.DB
	Client                                                   *http.Client
	EmailEnabled, WhatsAppEnabled                            bool
	EmailKey, EmailFrom, MetaToken, MetaPhoneID, MetaVersion string
}

func NewDelivery(db *sql.DB) *Delivery {
	return &Delivery{DB: db, Client: &http.Client{Timeout: 15 * time.Second}, EmailEnabled: os.Getenv("RECEIPT_EMAIL_ENABLED") == "true", WhatsAppEnabled: os.Getenv("RECEIPT_WHATSAPP_ENABLED") == "true" && os.Getenv("WHATSAPP_ENABLED") == "true", EmailKey: os.Getenv("RESEND_API_KEY"), EmailFrom: os.Getenv("RECEIPT_EMAIL_FROM"), MetaToken: os.Getenv("WHATSAPP_ACCESS_TOKEN"), MetaPhoneID: os.Getenv("WHATSAPP_PHONE_NUMBER_ID"), MetaVersion: os.Getenv("WHATSAPP_GRAPH_VERSION")}
}
func (d *Delivery) Validate() error {
	if d.EmailEnabled {
		if d.DB == nil || d.EmailKey == "" {
			return errors.New("email delivery requires PostgreSQL and Resend credentials")
		}
		if _, err := mail.ParseAddress(d.EmailFrom); err != nil {
			return errors.New("invalid receipt sender address")
		}
	}
	if d.WhatsAppEnabled && (d.DB == nil || d.MetaToken == "" || d.MetaPhoneID == "" || d.MetaVersion == "") {
		return errors.New("WhatsApp receipt delivery requires PostgreSQL and credentials")
	}
	return nil
}
func (d *Delivery) Send(ctx context.Context, doc Document, channel string, pdf []byte) (string, bool, error) {
	if d.DB == nil || (channel == "email" && !d.EmailEnabled) || (channel == "whatsapp" && !d.WhatsAppEnabled) {
		return "", false, ErrDisabled
	}
	if channel != "email" && channel != "whatsapp" {
		return "", false, errors.New("invalid channel")
	}
	if channel == "email" {
		if _, err := mail.ParseAddress(doc.Customer.Email); err != nil {
			return "", false, errors.New("invalid customer email")
		}
	}
	recipient := ""
	if channel == "whatsapp" {
		var err error
		recipient, err = BrazilPhone(doc.Customer.Phone)
		if err != nil {
			return "", false, err
		}
		var recent bool
		err = d.DB.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM whatsapp_inbox WHERE sender=$1 AND received_at>now()-interval '23 hours')`, recipient).Scan(&recent)
		if err != nil {
			return "", false, err
		}
		if !recent {
			return "", false, ErrWindowClosed
		}
	}
	canonical := doc
	canonical.GeneratedAt = time.Time{}
	data, _ := json.Marshal(canonical)
	sum := sha256.Sum256(append([]byte(channel+":"), data...))
	key := fmt.Sprintf("%x", sum)
	result, err := d.DB.ExecContext(ctx, `INSERT INTO receipt_deliveries(idempotency_key,order_id,channel,status) VALUES($1,$2,$3,'processing') ON CONFLICT(idempotency_key) DO NOTHING`, key, doc.OrderID, channel)
	if err != nil {
		return "", false, err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return "", false, err
	}
	if n == 0 {
		var state, ref string
		if err = d.DB.QueryRowContext(ctx, `SELECT status,provider_ref FROM receipt_deliveries WHERE idempotency_key=$1`, key).Scan(&state, &ref); err != nil {
			return "", false, err
		}
		if state == "sent" {
			return ref, true, nil
		}
		return "", false, ErrDeliveryPending
	}
	var ref string
	if channel == "email" {
		ref, err = d.sendEmail(ctx, doc, pdf, key)
	} else {
		ref, err = d.sendWhatsApp(ctx, doc, pdf, recipient)
	}
	state := "sent"
	if err != nil {
		state = "unknown"
	}
	if _, saveErr := d.DB.ExecContext(ctx, `UPDATE receipt_deliveries SET status=$2,provider_ref=$3,updated_at=now() WHERE idempotency_key=$1`, key, state, ref); saveErr != nil {
		return "", false, saveErr
	}
	return ref, false, err
}
func (d *Delivery) sendEmail(ctx context.Context, doc Document, pdf []byte, key string) (string, error) {
	body, _ := json.Marshal(map[string]any{"from": d.EmailFrom, "to": []string{doc.Customer.Email}, "subject": doc.Business.Name + " — " + doc.Title + " " + doc.OrderNumber, "text": Text(doc), "attachments": []map[string]string{{"filename": Filename(doc, "pdf"), "content": base64.StdEncoding.EncodeToString(pdf)}}})
	req, err := http.NewRequestWithContext(ctx, "POST", "https://api.resend.com/emails", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+d.EmailKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Idempotency-Key", key)
	res, err := d.Client.Do(req)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return "", errors.New("email provider rejected request")
	}
	var result struct {
		ID string `json:"id"`
	}
	if err = json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&result); err != nil || result.ID == "" {
		return "", errors.New("invalid email provider response")
	}
	return result.ID, nil
}

var digits = regexp.MustCompile(`\D`)

func BrazilPhone(value string) (string, error) {
	phone := digits.ReplaceAllString(value, "")
	if len(phone) == 10 || len(phone) == 11 {
		phone = "55" + phone
	}
	if !strings.HasPrefix(phone, "55") || (len(phone) != 12 && len(phone) != 13) {
		return "", errors.New("invalid Brazilian customer phone")
	}
	return phone, nil
}

var safeName = regexp.MustCompile(`[^A-Za-z0-9_-]`)

func Filename(d Document, format string) string {
	name := safeName.ReplaceAllString(d.OrderNumber, "-")
	if len(name) > 80 {
		name = name[:80]
	}
	return "pedido-" + name + "." + format
}
func (d *Delivery) sendWhatsApp(ctx context.Context, doc Document, pdf []byte, to string) (string, error) {
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	if err := writer.WriteField("messaging_product", "whatsapp"); err != nil {
		return "", err
	}
	if err := writer.WriteField("type", "application/pdf"); err != nil {
		return "", err
	}
	partHeader := make(textproto.MIMEHeader)
	partHeader.Set("Content-Disposition", `form-data; name="file"; filename="`+Filename(doc, "pdf")+`"`)
	partHeader.Set("Content-Type", "application/pdf")
	part, err := writer.CreatePart(partHeader)
	if err != nil {
		return "", err
	}
	if _, err = part.Write(pdf); err != nil {
		return "", err
	}
	if err = writer.Close(); err != nil {
		return "", err
	}
	endpoint := "https://graph.facebook.com/" + d.MetaVersion + "/" + d.MetaPhoneID
	req, err := http.NewRequestWithContext(ctx, "POST", endpoint+"/media", &body)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+d.MetaToken)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	res, err := d.Client.Do(req)
	if err != nil {
		return "", err
	}
	var media struct {
		ID string `json:"id"`
	}
	decodeErr := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&media)
	res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 || decodeErr != nil || media.ID == "" {
		return "", errors.New("WhatsApp upload failed")
	}
	payload, _ := json.Marshal(map[string]any{"messaging_product": "whatsapp", "to": to, "type": "document", "document": map[string]string{"id": media.ID, "filename": Filename(doc, "pdf"), "caption": doc.Business.Name + " — " + doc.Title}})
	req, err = http.NewRequestWithContext(ctx, "POST", endpoint+"/messages", bytes.NewReader(payload))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+d.MetaToken)
	req.Header.Set("Content-Type", "application/json")
	res, err = d.Client.Do(req)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	var output struct {
		Messages []struct {
			ID string `json:"id"`
		} `json:"messages"`
	}
	decodeErr = json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&output)
	if res.StatusCode < 200 || res.StatusCode >= 300 || decodeErr != nil || len(output.Messages) == 0 || output.Messages[0].ID == "" {
		return "", errors.New("WhatsApp document send failed")
	}
	return output.Messages[0].ID, nil
}
