package application

import (
	"testing"
	"time"

	"lojado-conde/backend/internal/domain"
)

func TestAuthIssueAndVerify(t *testing.T) {
	service := NewAuthService("test-jwt-secret-with-enough-length")
	token, err := service.Issue(domain.AuthUser{ID: "u1", Email: "admin@example.com", Role: domain.RoleAdmin}, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	user, err := service.Verify(token)
	if err != nil {
		t.Fatal(err)
	}
	if user.Role != domain.RoleAdmin || user.Email != "admin@example.com" {
		t.Fatalf("unexpected user: %#v", user)
	}
}

func TestAuthRejectsTamperedToken(t *testing.T) {
	service := NewAuthService("test-jwt-secret-with-enough-length")
	token, err := service.Issue(domain.AuthUser{ID: "u1", Email: "admin@example.com", Role: domain.RoleAdmin}, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := service.Verify(token + "tampered"); err == nil {
		t.Fatal("expected tampered token rejection")
	}
}
