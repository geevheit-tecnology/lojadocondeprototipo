package http

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
)

func TestProductMediaUpload(t *testing.T) {
	auth := application.NewAuthService("test-jwt-secret-with-enough-length")
	token, err := auth.Issue(domain.AuthUser{ID: "owner", Email: "owner@example.com", Role: domain.RoleAdmin}, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	mux := http.NewServeMux()
	registerMedia(mux, auth, dir)
	var photo bytes.Buffer
	img := image.NewRGBA(image.Rect(0, 0, 3, 3))
	img.Set(1, 1, color.White)
	if err := png.Encode(&photo, img); err != nil {
		t.Fatal(err)
	}
	send := func(data []byte, bearer string) *httptest.ResponseRecorder {
		var body bytes.Buffer
		writer := multipart.NewWriter(&body)
		part, err := writer.CreateFormFile("file", "untrusted-name.svg")
		if err != nil {
			t.Fatal(err)
		}
		part.Write(data)
		writer.Close()
		req := httptest.NewRequest("POST", "/api/v1/admin/media", &body)
		req.Header.Set("Content-Type", writer.FormDataContentType())
		if bearer != "" {
			req.Header.Set("Authorization", "Bearer "+bearer)
		}
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		return rec
	}
	if rec := send(photo.Bytes(), ""); rec.Code != 401 {
		t.Fatalf("unauthorized upload: %d", rec.Code)
	}
	if rec := send([]byte(`<svg onload="alert(1)"/>`), token); rec.Code != 400 {
		t.Fatalf("SVG accepted: %d", rec.Code)
	}
	if rec := send(make([]byte, (5<<20)+1), token); rec.Code != 400 {
		t.Fatalf("oversized upload accepted: %d", rec.Code)
	}
	rec := send(photo.Bytes(), token)
	if rec.Code != 201 {
		t.Fatalf("upload failed: %d %s", rec.Code, rec.Body.String())
	}
	var payload struct {
		Data struct {
			URL string `json:"url"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &payload); err != nil {
		t.Fatal(err)
	}
	get := httptest.NewRecorder()
	mux.ServeHTTP(get, httptest.NewRequest("GET", payload.Data.URL, nil))
	if get.Code != 200 || get.Header().Get("Content-Type") != "image/jpeg" {
		t.Fatalf("media unavailable: %d", get.Code)
	}
	if _, format, err := image.Decode(get.Body); err != nil || format != "jpeg" {
		t.Fatalf("not reencoded as JPEG: %s %v", format, err)
	}
	// A fresh router reads the same persisted file.
	restarted := http.NewServeMux()
	registerMedia(restarted, auth, dir)
	get = httptest.NewRecorder()
	restarted.ServeHTTP(get, httptest.NewRequest("GET", payload.Data.URL, nil))
	if get.Code != 200 {
		t.Fatal("photo lost after restart")
	}
}
