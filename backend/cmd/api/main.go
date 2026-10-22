package main

import (
	"context"
	"database/sql"
	_ "github.com/jackc/pgx/v5/stdlib"
	"log/slog"
	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/automation"
	"lojado-conde/backend/internal/config"
	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/memory"
	"lojado-conde/backend/internal/infrastructure/mercadopago"
	"lojado-conde/backend/internal/infrastructure/postgres"
	"lojado-conde/backend/internal/infrastructure/storage"
	httpapi "lojado-conde/backend/internal/interfaces/http"
	"lojado-conde/backend/internal/receipts"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	cfg, err := config.Load()
	if err != nil {
		logger.Error("invalid configuration", "error", err)
		os.Exit(1)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	var db *sql.DB
	var products domain.ProductWriter
	var orders domain.OrderRepository
	var payments domain.PaymentRepository
	var events domain.WebhookEventRepository
	var ready func(context.Context) error
	if cfg.DatabaseURL != "" {
		db, err = sql.Open("pgx", cfg.DatabaseURL)
		if err != nil {
			logger.Error("database configuration failed")
			os.Exit(1)
		}
		defer db.Close()
		db.SetMaxOpenConns(10)
		db.SetMaxIdleConns(5)
		db.SetConnMaxLifetime(30 * time.Minute)
		pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		err = db.PingContext(pingCtx)
		cancel()
		if err != nil {
			logger.Error("database connection failed")
			os.Exit(1)
		}
		products = postgres.NewProductRepository(db)
		orders = postgres.NewOrderRepository(db)
		payments = postgres.NewPaymentRepository(db)
		events = postgres.NewWebhookEventRepository(db)
		ready = func(ctx context.Context) error {
			c, cancel := context.WithTimeout(ctx, 2*time.Second)
			defer cancel()
			return db.QueryRowContext(c, `SELECT 1 FROM automation_settings WHERE id=true AND (SELECT count(actor_ref) FROM audit_logs WHERE false)=0 AND (SELECT count(reservation_expires_at) FROM orders WHERE false)=0 AND (SELECT count(payment_review) FROM orders WHERE false)=0 AND (SELECT count(checkout_url) FROM payments WHERE false)=0 AND (SELECT count(*) FROM receipt_deliveries WHERE false)=0`).Scan(new(int))
		}
		if err = ready(ctx); err != nil {
			logger.Error("database migrations required before startup")
			os.Exit(1)
		}
		go runReservationExpiry(ctx, postgres.NewOrderRepository(db), logger)
	} else {
		products = memory.NewProductRepository()
		orders = memory.NewOrderRepository()
		payments = memory.NewPaymentRepository()
		events = memory.NewWebhookEventRepository()
		logger.Warn("development data stored in memory")
	}
	var gateway domain.PaymentGateway = application.DisabledPaymentGateway{}
	var mp *mercadopago.Gateway
	var settle func(context.Context, domain.Payment) error
	if cfg.PaymentProvider == "mercadopago" {
		if db == nil {
			logger.Error("real payment requires PostgreSQL")
			os.Exit(1)
		}
		repository := postgres.NewPaymentRepository(db)
		settle = repository.Settle
		mp = &mercadopago.Gateway{Token: os.Getenv("MERCADOPAGO_ACCESS_TOKEN"), Secret: os.Getenv("MERCADOPAGO_WEBHOOK_SECRET"), StoreURL: os.Getenv("STORE_URL"), WebhookURL: os.Getenv("MERCADOPAGO_WEBHOOK_URL"), Client: &http.Client{Timeout: 15 * time.Second}}
		if err = mp.Validate(); err != nil {
			logger.Error("invalid payment configuration", "error", err)
			os.Exit(1)
		}
		gateway = mp
	}
	if cfg.AppEnv == "development" && cfg.PaymentProvider == "mock" {
		gateway = memory.NewMockPaymentGateway()
	}
	app := application.Services{Products: application.NewProductService(products), AdminProducts: application.NewAdminProductService(products), Orders: application.NewOrderService(orders, products), Payments: application.NewPaymentService(payments, orders, gateway), Webhooks: application.NewWebhookService(events, payments, orders, cfg.PaymentWebhookSecret), Auth: application.NewAuthService(cfg.JWTSecret), OrderRepository: orders}
	automationConfig := automation.FromEnv()
	if err = automationConfig.Validate(); err != nil {
		logger.Error("automation configuration failed", "error", err)
		os.Exit(1)
	}
	if automationConfig.Enabled && db == nil {
		logger.Error("automation requires PostgreSQL")
		os.Exit(1)
	}
	assistant := automation.New(db, automationConfig, products)
	go assistant.Run(ctx)
	receiptService := &receipts.Service{Orders: orders, Business: receipts.NewBusinessStore(db)}
	receiptDelivery := receipts.NewDelivery(db)
	if err = receiptDelivery.Validate(); err != nil {
		logger.Error("receipt delivery configuration failed", "error", err)
		os.Exit(1)
	}
	receiptHandler := &httpapi.ReceiptHandler{Service: receiptService, Delivery: receiptDelivery, Auth: app.Auth}
	mediaStore, err := storage.FromEnv()
	if err != nil {
		logger.Error("invalid image storage configuration", "error", err)
		os.Exit(1)
	}
	var mediaUpload func(context.Context, string, []byte) (string, error)
	if mediaStore != nil {
		mediaUpload = mediaStore.Upload
	}
	router := httpapi.NewRouter(app, logger, httpapi.RouterConfig{MediaUpload: mediaUpload, DatabaseConfigured: cfg.DatabaseURL != "", MediaDir: os.Getenv("MEDIA_DIR"), Receipts: receiptHandler, MercadoPago: mp, SettlePayment: settle, AllowedOrigins: cfg.CORSAllowedOrigins, AppEnv: cfg.AppEnv, AdminEmail: cfg.AdminEmail, AdminPasswordHash: cfg.AdminPasswordHash, Readiness: ready, Automation: &httpapi.AutomationHandler{Service: assistant}})
	server := &http.Server{Addr: cfg.HTTPAddr, Handler: router, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		server.Shutdown(shutdown)
	}()
	logger.Info("api starting", "addr", cfg.HTTPAddr, "environment", cfg.AppEnv)
	if err = server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		logger.Error("server failed", "error", err)
		os.Exit(1)
	}
}

func runReservationExpiry(ctx context.Context, orders postgres.OrderRepository, logger *slog.Logger) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		batchCtx, cancel := context.WithTimeout(ctx, 20*time.Second)
		count, err := orders.ExpireReservations(batchCtx, time.Now())
		cancel()
		if err != nil && ctx.Err() == nil {
			logger.Error("reservation expiration failed", "error", err)
		}
		if count > 0 {
			logger.Info("unpaid reservations expired", "orders", count)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
