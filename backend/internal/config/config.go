package config

import (
	"errors"
	"golang.org/x/crypto/bcrypt"
	"os"
	"strings"
)

type Config struct {
	AppEnv               string
	AdminEmail           string
	AdminPasswordHash    string
	PaymentProvider      string
	HTTPAddr             string
	DatabaseURL          string
	JWTSecret            string
	PaymentWebhookSecret string
	CORSAllowedOrigins   []string
}

func Load() (Config, error) {
	cfg := Config{
		AppEnv:               valueOrDefault("APP_ENV", "development"),
		AdminEmail:           os.Getenv("ADMIN_EMAIL"),
		AdminPasswordHash:    os.Getenv("ADMIN_PASSWORD_HASH"),
		PaymentProvider:      valueOrDefault("PAYMENT_PROVIDER", "disabled"),
		HTTPAddr:             valueOrDefault("HTTP_ADDR", ":8080"),
		DatabaseURL:          os.Getenv("DATABASE_URL"),
		JWTSecret:            os.Getenv("JWT_SECRET"),
		PaymentWebhookSecret: valueOrDefault("PAYMENT_WEBHOOK_SECRET", "dev-webhook-secret"),
		CORSAllowedOrigins:   splitCSV(os.Getenv("CORS_ALLOWED_ORIGINS")),
	}
	if len(cfg.CORSAllowedOrigins) == 0 {
		cfg.CORSAllowedOrigins = []string{"http://localhost:3000", "http://localhost:5173", "http://localhost:8080"}
	}
	if err := cfg.Validate(); err != nil {
		return Config{}, err
	}
	return cfg, nil
}

func (c Config) Validate() error {
	if c.PaymentProvider != "" && c.PaymentProvider != "disabled" && c.PaymentProvider != "mock" && c.PaymentProvider != "mercadopago" {
		return errors.New("invalid PAYMENT_PROVIDER")
	}
	if c.AppEnv != "development" && c.AppEnv != "production" && c.AppEnv != "staging" {
		return errors.New("invalid APP_ENV")
	}
	if c.AppEnv == "production" || c.AppEnv == "staging" {
		if c.AdminEmail == "" {
			return errors.New("ADMIN_EMAIL is required")
		}
		if _, err := bcrypt.Cost([]byte(c.AdminPasswordHash)); err != nil {
			return errors.New("ADMIN_PASSWORD_HASH must be a bcrypt hash")
		}
		if c.PaymentProvider == "mock" {
			return errors.New("mock payments are forbidden outside development")
		}
		if c.PaymentWebhookSecret == "dev-webhook-secret" {
			return errors.New("replace development webhook secret")
		}

		for _, origin := range c.CORSAllowedOrigins {
			if !strings.HasPrefix(origin, "https://") {
				return errors.New("production CORS origins must use HTTPS")
			}
		}
		if c.DatabaseURL == "" {
			return errors.New("DATABASE_URL is required outside development")
		}
		if len(c.JWTSecret) < 32 {
			return errors.New("JWT_SECRET must have at least 32 characters outside development")
		}
		if len(c.PaymentWebhookSecret) < 16 {
			return errors.New("PAYMENT_WEBHOOK_SECRET must have at least 16 characters outside development")
		}
	}
	if c.JWTSecret == "" {
		c.JWTSecret = "development-only-secret-change-before-deploy"
	}
	return nil
}

func valueOrDefault(key string, fallback string) string {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}
	return value
}

func splitCSV(value string) []string {
	parts := strings.Split(value, ",")
	out := make([]string, 0, len(parts))
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part != "" {
			out = append(out, part)
		}
	}
	return out
}
