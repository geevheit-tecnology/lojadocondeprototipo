package config

import "testing"

func TestProductionRejectsDevelopmentSecretsAndMemory(t *testing.T) {
	for _, cfg := range []Config{{AppEnv: "production"}, {AppEnv: "production", DatabaseURL: "postgres://db", JWTSecret: "short"}, {AppEnv: "production", PaymentProvider: "mock"}, {AppEnv: "typo"}} {
		if cfg.Validate() == nil {
			t.Errorf("unsafe configuration accepted: %s", cfg.AppEnv)
		}
	}
}
