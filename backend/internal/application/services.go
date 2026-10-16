package application

import "lojado-conde/backend/internal/domain"

type Services struct {
	Products        ProductService
	AdminProducts   AdminProductService
	Orders          OrderService
	Payments        PaymentService
	Webhooks        WebhookService
	Auth            AuthService
	OrderRepository domain.OrderRepository
}
