package http

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"lojado-conde/backend/internal/application"
	"lojado-conde/backend/internal/domain"
)

var mediaName = regexp.MustCompile(`^[a-f0-9]{32}\.jpg$`)

// Local media must live on a persistent volume when used outside development.
func registerMedia(mux *http.ServeMux, auth application.AuthService, dir string, uploaders ...func(context.Context, string, []byte) (string, error)) {
	var upload func(context.Context, string, []byte) (string, error)
	if len(uploaders) > 0 {
		upload = uploaders[0]
	}
	mux.Handle("POST /api/v1/admin/media", requireRole(auth, func(w http.ResponseWriter, r *http.Request) {
		if dir == "" && upload == nil {
			writeError(w, 503, "MEDIA_DISABLED", "O armazenamento de fotos ainda não foi configurado.")
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 6<<20)
		if err := r.ParseMultipartForm(6 << 20); err != nil {
			writeError(w, 400, "INVALID_IMAGE", "Envie uma foto JPG ou PNG de até 5 MB.")
			return
		}
		defer r.MultipartForm.RemoveAll()
		file, _, err := r.FormFile("file")
		if err != nil {
			writeError(w, 400, "INVALID_IMAGE", "Selecione uma foto.")
			return
		}
		defer file.Close()
		data, err := io.ReadAll(io.LimitReader(file, (5<<20)+1))
		cfg, format, configErr := image.DecodeConfig(bytes.NewReader(data))
		if err != nil || len(data) > 5<<20 || configErr != nil || (format != "jpeg" && format != "png") || cfg.Width <= 0 || cfg.Height <= 0 || int64(cfg.Width)*int64(cfg.Height) > 16000000 {
			writeError(w, 400, "INVALID_IMAGE", "Use JPG ou PNG de até 5 MB e 16 megapixels.")
			return
		}
		img, _, err := image.Decode(bytes.NewReader(data))
		if err != nil {
			writeError(w, 400, "INVALID_IMAGE", "Não foi possível ler a foto.")
			return
		}
		var id [16]byte
		if _, err = rand.Read(id[:]); err != nil {
			writeError(w, 500, "UPLOAD_FAILED", "Não foi possível salvar a foto.")
			return
		}
		name := hex.EncodeToString(id[:]) + ".jpg"
		if upload != nil {
			var encoded bytes.Buffer
			if err = jpeg.Encode(&encoded, img, &jpeg.Options{Quality: 85}); err != nil {
				writeError(w, 500, "UPLOAD_FAILED", "Não foi possível salvar a foto.")
				return
			}
			url, uploadErr := upload(r.Context(), name, encoded.Bytes())
			if uploadErr != nil {
				writeError(w, 502, "UPLOAD_FAILED", "Não foi possível salvar a foto. Tente novamente.")
				return
			}
			writeJSON(w, 201, response{Success: true, Data: map[string]string{"url": url}})
			return
		}
		if err = os.MkdirAll(dir, 0750); err == nil {
			var out *os.File
			out, err = os.OpenFile(filepath.Join(dir, name), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0640)
			if err == nil {
				err = jpeg.Encode(out, img, &jpeg.Options{Quality: 85})
				closeErr := out.Close()
				if err == nil {
					err = closeErr
				}
				if err != nil {
					_ = os.Remove(filepath.Join(dir, name))
				}
			}
		}
		if err != nil {
			writeError(w, 500, "UPLOAD_FAILED", "Não foi possível salvar a foto.")
			return
		}
		writeJSON(w, 201, response{Success: true, Data: map[string]string{"url": "/api/v1/media/" + name}})
	}, domain.RoleAdmin, domain.RoleSuperAdmin))
	mux.HandleFunc("GET /api/v1/media/{name}", func(w http.ResponseWriter, r *http.Request) {
		name := r.PathValue("name")
		if dir == "" || !mediaName.MatchString(name) || strings.Contains(name, "..") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "image/jpeg")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		http.ServeFile(w, r, filepath.Join(dir, name))
	})
}
