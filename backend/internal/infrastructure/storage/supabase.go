package storage

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"
)

// Supabase keeps the privileged credential exclusively in the API process.
type Supabase struct {
	URL, Key, Bucket string
	Client           *http.Client
}

func FromEnv() (*Supabase, error) {
	s := &Supabase{URL: strings.TrimRight(os.Getenv("SUPABASE_URL"), "/"), Key: os.Getenv("SUPABASE_SERVICE_ROLE_KEY"), Bucket: os.Getenv("SUPABASE_STORAGE_BUCKET")}
	if s.URL == "" && s.Key == "" && s.Bucket == "" {
		return nil, nil
	}
	u, err := url.Parse(s.URL)
	if err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "" || s.Key == "" || !regexp.MustCompile(`^[a-zA-Z0-9_-]+$`).MatchString(s.Bucket) {
		return nil, errors.New("configure SUPABASE_URL (HTTPS), SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET together")
	}
	return s, nil
}

// Upload uses unique immutable names; the bucket must be public for catalog photos.
func (s *Supabase) Upload(ctx context.Context, name string, data []byte) (string, error) {
	if !regexp.MustCompile(`^[a-f0-9]{32}\.jpg$`).MatchString(name) {
		return "", errors.New("invalid image name")
	}
	path := "/storage/v1/object/" + url.PathEscape(s.Bucket) + "/" + name
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.URL+path, bytes.NewReader(data))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+s.Key)
	req.Header.Set("apikey", s.Key)
	req.Header.Set("Content-Type", "image/jpeg")
	req.Header.Set("Cache-Control", "31536000")
	req.Header.Set("x-upsert", "false")
	client := s.Client
	if client == nil {
		client = &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	}
	res, err := client.Do(req)
	if err != nil {
		return "", errors.New("storage unavailable")
	}
	defer res.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 4096))
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return "", fmt.Errorf("storage upload failed (HTTP %d)", res.StatusCode)
	}
	return s.URL + "/storage/v1/object/public/" + url.PathEscape(s.Bucket) + "/" + name, nil
}
