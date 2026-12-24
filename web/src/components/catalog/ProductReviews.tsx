"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Icon } from "../ui/Icon";

type ReviewItem = {
  id: string;
  productSlug: string;
  author: string;
  rating: number;
  kind: "avaliacao" | "sugestao";
  comment: string;
  photos: string[];
  createdAt: string;
};

const MAX_PHOTOS = 3;
const MAX_DIMENSION = 900;

async function compressPhotoToWebP(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Converte e comprime em WebP leve (~40–90 KB) para não pesar no banco
        const webp = canvas.toDataURL("image/webp", 0.72);
        resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.75));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid image"));
    };
    img.src = objectUrl;
  });
}

export function ProductReviews({ productSlug }: { productSlug: string }) {
  const { user } = useCustomerAuth();
  const { lang } = usePreferences();
  const isEn = lang === "en";

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [average, setAverage] = useState(0);
  const [author, setAuthor] = useState("");
  const [rating, setRating] = useState(5);
  const [kind, setKind] = useState<"avaliacao" | "sugestao">("avaliacao");
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user?.name && !author) setAuthor(user.name);
  }, [user, author]);

  async function loadReviews() {
    const res = await fetch(`/api/reviews?slug=${encodeURIComponent(productSlug)}`);
    const body = await res.json();
    if (body?.success) {
      setReviews(body.data.reviews || []);
      setAverage(body.data.average || 0);
    }
  }

  useEffect(() => {
    void loadReviews();
  }, [productSlug]);

  async function handlePhotosChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (photos.length + files.length > MAX_PHOTOS) {
      setError(
        isEn
          ? "Maximum of 3 photos per review."
          : "Você pode adicionar no máximo 3 fotos por avaliação.",
      );
      e.target.value = "";
      return;
    }

    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError(
          isEn
            ? "Only JPG, PNG or WebP images are allowed."
            : "Apenas imagens JPG, PNG ou WebP são aceitas.",
        );
        continue;
      }
      try {
        const compressed = await compressPhotoToWebP(file);
        setPhotos((prev) =>
          prev.length < MAX_PHOTOS ? [...prev, compressed] : prev,
        );
      } catch {
        setError(
          isEn
            ? "Could not optimize one of the selected images."
            : "Não foi possível converter uma das imagens selecionadas.",
        );
      }
    }
    e.target.value = "";
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (comment.trim().length < 3) {
      setError(
        isEn
          ? "Please write a short review or suggestion."
          : "Escreva sua avaliação ou sugestão.",
      );
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug,
          author: author.trim() || (isEn ? "Customer" : "Cliente"),
          rating,
          kind,
          comment: comment.trim(),
          photos,
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        setError(body?.error?.message || "Erro ao enviar avaliação.");
        return;
      }
      setComment("");
      setPhotos([]);
      setRating(5);
      setSuccess(
        isEn
          ? "Thank you! Your review has been published."
          : "Obrigado! Sua avaliação foi enviada.",
      );
      await loadReviews();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel reviews-section" aria-label={isEn ? "Reviews and suggestions" : "Avaliações e sugestões"}>
      <div className="reviews-header">
        <div>
          <h2>
            {isEn ? "Customer Reviews & Suggestions" : "Avaliações e Sugestões"}
          </h2>
          <p>
            {reviews.length > 0
              ? isEn
                ? `Average ${average.toFixed(1)} / 5 · ${reviews.length} review(s)`
                : `Média ${average.toFixed(1)} / 5 · ${reviews.length} avaliação(ões)`
              : isEn
                ? "Be the first to review or share a suggestion for this product."
                : "Seja o primeiro a avaliar ou enviar uma sugestão sobre esta peça."}
          </p>
        </div>
      </div>

      <form className="reviews-form" onSubmit={submit}>
        <div className="reviews-form-top">
          <label>
            {isEn ? "Your name" : "Seu nome"}
            <input
              className="input"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder={isEn ? "Your name" : "Seu nome"}
              maxLength={80}
            />
          </label>
          <label>
            {isEn ? "Type" : "Tipo"}
            <select
              className="input"
              value={kind}
              onChange={(e) => setKind(e.target.value as "avaliacao" | "sugestao")}
            >
              <option value="avaliacao">{isEn ? "Review" : "Avaliação"}</option>
              <option value="sugestao">{isEn ? "Suggestion" : "Sugestão"}</option>
            </select>
          </label>
        </div>

        <div className="reviews-stars" role="group" aria-label={isEn ? "Rating" : "Nota"}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              className={star <= rating ? "active" : ""}
              aria-label={`${star} ${star === 1 ? "estrela" : "estrelas"}`}
              onClick={() => setRating(star)}
            >
              <Icon name="star" width="20" height="20" />
            </button>
          ))}
          <span>{rating}/5</span>
        </div>

        <label>
          {isEn ? "Your review or suggestion" : "Sua avaliação ou sugestão"}
          <textarea
            className="input"
            rows={3}
            required
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              isEn
                ? "Share fit, quality or suggestions..."
                : "Conte o que achou do tecido, caimento ou deixe uma sugestão..."
            }
          />
        </label>

        <div className="reviews-photo-bar">
          <button
            type="button"
            className="button"
            disabled={photos.length >= MAX_PHOTOS}
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="camera" width="16" height="16" />
            {isEn
              ? `Add photos (${photos.length}/3)`
              : `Adicionar fotos (${photos.length}/3)`}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={handlePhotosChange}
          />
          <small>
            {isEn
              ? "Optional · max 3 photos (auto-compressed to lightweight WebP)"
              : "Opcional · máx. 3 fotos (convertidas automaticamente para WebP leve)"}
          </small>
        </div>

        {photos.length > 0 && (
          <div className="reviews-photo-previews">
            {photos.map((src, idx) => (
              <div className="reviews-photo-thumb" key={idx}>
                <img src={src} alt={`Foto ${idx + 1}`} />
                <button
                  type="button"
                  aria-label="Remover foto"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        {error && (
          <p className="shipping-calc-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="checkout-auth-ok" role="status">
            {success}
          </p>
        )}

        <div>
          <button type="submit" className="button hero-button" disabled={busy}>
            {busy
              ? isEn
                ? "Sending…"
                : "Enviando…"
              : isEn
                ? "Submit review"
                : "Enviar avaliação"}
          </button>
        </div>
      </form>

      {reviews.length > 0 && (
        <div className="reviews-list">
          {reviews.map((r) => (
            <article className="review-item" key={r.id}>
              <div className="review-item-head">
                <strong>{r.author}</strong>
                <span className="review-item-badge">
                  {r.kind === "sugestao"
                    ? isEn
                      ? "Suggestion"
                      : "Sugestão"
                    : isEn
                      ? "Review"
                      : "Avaliação"}
                </span>
                <span className="review-item-rating">{"★".repeat(r.rating)}</span>
              </div>
              <p>{r.comment}</p>
              {r.photos.length > 0 && (
                <div className="reviews-photo-previews">
                  {r.photos.map((src, i) => (
                    <img key={i} src={src} alt="" className="review-posted-photo" />
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
