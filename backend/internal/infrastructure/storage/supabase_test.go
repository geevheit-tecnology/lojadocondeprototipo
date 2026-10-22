package storage

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestUploadContractAndFailures(t *testing.T) {
	name := strings.Repeat("a", 32) + ".jpg"
	for _, status := range []int{201, 403, 500, 302} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Method != "POST" || r.URL.Path != "/storage/v1/object/products/"+name || r.Header.Get("Authorization") != "Bearer private-key" || r.Header.Get("apikey") != "private-key" || r.Header.Get("Content-Type") != "image/jpeg" || r.Header.Get("x-upsert") != "false" {
					t.Error("invalid storage request")
				}
				data, _ := io.ReadAll(r.Body)
				if string(data) != "jpeg-bytes" {
					t.Error("image payload changed")
				}
				w.WriteHeader(status)
				_, _ = w.Write([]byte("private provider error"))
			}))
			defer server.Close()
			s := &Supabase{URL: server.URL, Key: "private-key", Bucket: "products"}
			url, err := s.Upload(context.Background(), name, []byte("jpeg-bytes"))
			if status == 201 {
				if err != nil || url != server.URL+"/storage/v1/object/public/products/"+name {
					t.Fatalf("upload: %s %v", url, err)
				}
			} else if err == nil || strings.Contains(err.Error(), "private provider error") || url != "" {
				t.Fatal("provider failure not safely handled")
			}
		})
	}
}

func TestStorageConfiguration(t *testing.T) {
	for _, key := range []string{"SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_STORAGE_BUCKET"} {
		t.Setenv(key, "")
	}
	if s, err := FromEnv(); err != nil || s != nil {
		t.Fatal("storage must be optional")
	}
	t.Setenv("SUPABASE_URL", "https://project.supabase.co")
	if _, err := FromEnv(); err == nil {
		t.Fatal("partial configuration accepted")
	}
	t.Setenv("SUPABASE_SERVICE_ROLE_KEY", "private-key")
	t.Setenv("SUPABASE_STORAGE_BUCKET", "products")
	if _, err := FromEnv(); err != nil {
		t.Fatal(err)
	}
	t.Setenv("SUPABASE_STORAGE_BUCKET", "../other")
	if _, err := FromEnv(); err == nil {
		t.Fatal("invalid bucket accepted")
	}
}
