"use client";
import { useState } from "react";
import { useAdmin } from "./AdminProvider";
import { productImageURL } from "../../lib/api";
import { Icon } from "../ui/Icon";
export type GalleryImage = { URL: string; Alt?: string; Position?: number };
export function ProductGalleryEditor({
  images,
  onChange,
  onUploading,
}: {
  images: GalleryImage[];
  onChange: (value: GalleryImage[]) => void;
  onUploading: (value: boolean) => void;
}) {
  const { request } = useAdmin();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [url, setURL] = useState("");
  async function upload(files: File[]) {
    if (!files.length) return;
    setError("");
    if (images.length + files.length > 10) {
      setError("Você pode adicionar até 10 fotos.");
      return;
    }
    if (
      files.some(
        (f) =>
          !["image/jpeg", "image/png"].includes(f.type) ||
          f.size > 5 * 1024 * 1024,
      )
    ) {
      setError("Escolha fotos JPG ou PNG de até 5 MB.");
      return;
    }
    setUploading(true);
    onUploading(true);
    const added: GalleryImage[] = [];
    try {
      for (const file of files) {
        const body = new FormData();
        body.append("file", file);
        const r = await request<{ url: string }>("/admin/media", {
          method: "POST",
          body,
        });
        added.push({ URL: r.url, Alt: "" });
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível enviar a foto.",
      );
    } finally {
      if (added.length) onChange([...images, ...added]);
      setUploading(false);
      onUploading(false);
    }
  }
  function addURL() {
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol !== "https:" ||
        parsed.username ||
        images.length >= 10
      )
        throw new Error();
      onChange([...images, { URL: url.trim(), Alt: "" }]);
      setURL("");
      setError("");
    } catch {
      setError("Informe uma URL HTTPS válida. Limite de 10 fotos.");
    }
  }
  return (
    <section className="admin-panel admin-gallery">
      <div className="admin-section-title">
        <h2>Fotos do produto</h2>
        <span>{images.length}/10 fotos</span>
      </div>
      <p>
        A primeira foto é a capa da vitrine. Use fotos claras, de até 5 MB e 16
        megapixels.
      </p>
      <label className="admin-upload-area">
        <Icon name="box" width="28" height="28" />
        <strong>Adicionar fotos</strong>
        <span>Selecione JPG ou PNG do computador</span>
        <input
          aria-label="Enviar foto do computador"
          type="file"
          accept="image/jpeg,image/png"
          multiple
          disabled={uploading || images.length >= 10}
          onChange={(e) => {
            void upload(Array.from(e.currentTarget.files || []));
            e.currentTarget.value = "";
          }}
        />
      </label>
      {uploading && <p role="status">Enviando fotos…</p>}
      {error && (
        <p className="admin-alert" role="alert">
          {error}
        </p>
      )}
      <div className="admin-gallery-grid">
        {images.map((image, i) => (
          <article key={`${i}-${image.URL}`}>
            <div className="admin-gallery-photo">
              <img
                src={productImageURL(image.URL)}
                alt={image.Alt || `Foto ${i + 1} do produto`}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/placeholder-product.svg";
                }}
              />
              {i === 0 && <span>Capa</span>}
            </div>
            <label>
              Descrição da foto {i + 1}
              <input
                className="input"
                maxLength={240}
                value={image.Alt || ""}
                disabled={uploading}
                onChange={(e) =>
                  onChange(
                    images.map((img, j) =>
                      j === i ? { ...img, Alt: e.target.value } : img,
                    ),
                  )
                }
              />
            </label>
            <div className="admin-row-actions">
              {i > 0 && (
                <button
                  className="admin-text-button"
                  type="button"
                  disabled={uploading}
                  onClick={() =>
                    onChange([image, ...images.filter((_, j) => j !== i)])
                  }
                >
                  Usar como capa
                </button>
              )}
              <button
                className="admin-text-button admin-text-danger"
                type="button"
                disabled={uploading}
                aria-label={`Remover foto ${i + 1}`}
                onClick={() => onChange(images.filter((_, j) => j !== i))}
              >
                Remover
              </button>
            </div>
          </article>
        ))}
      </div>
      <details className="admin-url-photo">
        <summary>Adicionar foto por endereço HTTPS</summary>
        <div className="admin-toolbar">
          <label>
            Imagem (URL HTTPS)
            <input
              className="input"
              type="url"
              value={url}
              placeholder="https://…"
              disabled={uploading}
              onChange={(e) => setURL(e.target.value)}
            />
          </label>
          <button
            className="button"
            type="button"
            disabled={uploading || !url}
            onClick={addURL}
          >
            Adicionar imagem
          </button>
        </div>
      </details>
    </section>
  );
}
