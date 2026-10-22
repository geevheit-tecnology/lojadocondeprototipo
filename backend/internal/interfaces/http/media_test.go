package http

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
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

func TestRemoteMediaUpload(t *testing.T) {
	auth := application.NewAuthService("test-jwt-secret-with-enough-length")
	token, err := auth.Issue(domain.AuthUser{ID: "owner", Email: "owner@example.com", Role: domain.RoleAdmin}, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	for _, failed := range []bool{false, true} {
		mux := http.NewServeMux()
		calls := 0
		registerMedia(mux, auth, "", func(ctx context.Context, name string, data []byte) (string, error) {
			calls++
			if !mediaName.MatchString(name) {
				t.Error("invalid remote filename")
			}
			if _, format, e := image.Decode(bytes.NewReader(data)); e != nil || format != "jpeg" {
				t.Error("remote file was not reencoded")
			}
			if failed {
				return "", errors.New("private-provider-details")
			}
			return "https://project.supabase.co/storage/v1/object/public/products/" + name, nil
		})
		var photo, body bytes.Buffer
		if err := png.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 3, 3))); err != nil {
			t.Fatal(err)
		}
		writer := multipart.NewWriter(&body)
		part, err := writer.CreateFormFile("file", "photo.png")
		if err != nil {
			t.Fatal(err)
		}
		if _, err = part.Write(photo.Bytes()); err != nil {
			t.Fatal(err)
		}
		if err = writer.Close(); err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest("POST", "/api/v1/admin/media", &body)
		req.Header.Set("Content-Type", writer.FormDataContentType())
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		want := 201
		if failed {
			want = 502
		}
		if rec.Code != want || calls != 1 || bytes.Contains(rec.Body.Bytes(), []byte("private-provider-details")) {
			t.Fatalf("remote response: %d %s", rec.Code, rec.Body.String())
		}
	}
}
