package domain

type PaymentStatus string

const (
	PaymentPending   PaymentStatus = "PENDING"
	PaymentApproved  PaymentStatus = "APPROVED"
	PaymentDenied    PaymentStatus = "DENIED"
	PaymentCancelled PaymentStatus = "CANCELLED"
)

type PaymentMethod string

const (
	PaymentPIX  PaymentMethod = "PIX"
	PaymentCard PaymentMethod = "CARD"
)

type Payment struct {
	ID          string
	OrderID     string
	Method      PaymentMethod
	Status      PaymentStatus
	AmountCents int64
	QRCode      string
	CopyPaste   string
	GatewayRef  string
	CheckoutURL string
	Review      bool
	RawStatus   string
}

type PaymentGateway interface {
	CreatePayment(order Order, method PaymentMethod) (Payment, error)
}
