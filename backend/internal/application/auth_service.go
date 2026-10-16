package application

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"lojado-conde/backend/internal/domain"
)

type AuthService struct {
	secret []byte
	now    func() time.Time
}

type tokenClaims struct {
	Sub   string      `json:"sub"`
	Email string      `json:"email"`
	Role  domain.Role `json:"role"`
	Exp   int64       `json:"exp"`
}

func NewAuthService(secret string) AuthService {
	if secret == "" {
		secret = "development-only-secret-change-before-deploy"
	}
	return AuthService{secret: []byte(secret), now: time.Now}
}

func (s AuthService) Issue(user domain.AuthUser, ttl time.Duration) (string, error) {
	if user.ID == "" || user.Email == "" || user.Role == "" {
		return "", errors.New("invalid auth user")
	}
	claims := tokenClaims{Sub: user.ID, Email: user.Email, Role: user.Role, Exp: s.now().Add(ttl).Unix()}
	header, _ := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	payload, _ := json.Marshal(claims)
	unsigned := base64.RawURLEncoding.EncodeToString(header) + "." + base64.RawURLEncoding.EncodeToString(payload)
	return unsigned + "." + s.sign(unsigned), nil
}

func (s AuthService) Verify(token string) (domain.AuthUser, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return domain.AuthUser{}, errors.New("invalid token")
	}
	unsigned := parts[0] + "." + parts[1]
	if !hmac.Equal([]byte(s.sign(unsigned)), []byte(parts[2])) {
		return domain.AuthUser{}, errors.New("invalid token signature")
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return domain.AuthUser{}, errors.New("invalid token payload")
	}
	var claims tokenClaims
	if err := json.Unmarshal(payload, &claims); err != nil {
		return domain.AuthUser{}, errors.New("invalid token claims")
	}
	if claims.Exp <= s.now().Unix() {
		return domain.AuthUser{}, errors.New("expired token")
	}
	return domain.AuthUser{ID: claims.Sub, Email: claims.Email, Role: claims.Role}, nil
}

func (s AuthService) sign(unsigned string) string {
	mac := hmac.New(sha256.New, s.secret)
	mac.Write([]byte(unsigned))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}
