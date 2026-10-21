"use client";

import { useState } from "react";
import { api, productImageURL } from "../../lib/api";

export function ProductContentEditor({
  token,
  initialImage = "",
  initialDescription = "",
  onUploading,
}: {
  token: string;
  initialImage?: string;
  initialDescription?: string;
  onUploading: (value: boolean) => void;
}) {
  const [image, setImage] = useState(initialImage);
  const [description, setDescription] = useState(initialDescription);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);

  async function upload(file?: File) {
    if (!file) return;
    setError("");
    if (
      !["image/jpeg", "image/png"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setError("Escolha uma foto JPG ou PNG de até 5 MB.");
      return;
    }
    setUploading(true);
    onUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await api<{ url: string }>(
        "/admin/media",
        { method: "POST", body },
        token,
      );
      setImage(result.url);
      setFailed(false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível enviar a foto.",
      );
    } finally {
      setUploading(false);
      onUploading(false);
    }
  }

  return (
    <div className="product-content-editor">
      <div>
        <h3>Foto do produto</h3>
        <p>
          Escolha uma foto clara, com o produto em destaque. JPG ou PNG, até 5
          MB e 16 megapixels.
        </p>
        <label>
          Enviar foto do computador
          <input
            className="input"
            type="file"
            accept="image/jpeg,image/png"
            disabled={uploading}
            onChange={(e) => {
              void upload(e.currentTarget.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>
        {uploading && <p role="status">Enviando foto…</p>}
        {error && <p role="alert">{error}</p>}
        <label>
          Imagem (URL HTTPS)
          <input
            className="input"
            value={image.startsWith("/api/v1/media/") ? "" : image}
            type="url"
            pattern="https://.*"
            placeholder={
              image.startsWith("/api/v1/media/")
                ? "Foto enviada. Cole uma URL para substituir."
                : "https://…"
            }
            disabled={uploading}
            onChange={(e) => {
              setImage(e.target.value);
              setFailed(false);
            }}
          />
        </label>
        <input type="hidden" name="image" value={image} />
        {image && (
          <button
            type="button"
            className="button"
            disabled={uploading}
            onClick={() => {
              setImage("");
              setFailed(false);
            }}
          >
            Remover foto
          </button>
        )}
        <label htmlFor="product-description">Descrição</label>
        <textarea
          id="product-description"
          className="input"
          name="description"
          rows={8}
          maxLength={10000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Conte sobre o material, medidas, benefícios e cuidados com o produto."
        />
        <small>
          {description.length}/10.000 caracteres. Separe os detalhes em
          parágrafos.
        </small>
      </div>
      <aside
        className="product-content-preview"
        aria-label="Prévia do conteúdo"
      >
        <p className="eyebrow">PRÉVIA DO CONTEÚDO</p>
        {image && !failed ? (
          <img
            src={productImageURL(image)}
            alt="Prévia da foto do produto"
            onError={() => setFailed(true)}
          />
        ) : (
          <p>
            {failed
              ? "Não foi possível carregar esta imagem."
              : "A foto aparecerá aqui."}
          </p>
        )}
        <p className="product-description-full">
          {description || "A descrição do produto aparecerá aqui."}
        </p>
        <small>Para aplicar na loja, clique em Salvar produto.</small>
      </aside>
    </div>
  );
}
