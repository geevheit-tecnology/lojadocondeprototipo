"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiProduct, mapProduct, productImageURL } from "../../lib/api";
import { initialProducts } from "../../data/mockProducts";
import {
  evaluateTryOnEligibility,
  TRYON_MAX_IMAGE_BYTES,
  TRYON_POLICY_SUMMARY,
} from "../../lib/tryon-policy";
import { Product } from "../../types";
import { useCart } from "../../context/CartContext";
import { StoreLayout } from "../layout/StoreLayout";
import { Icon } from "../ui/Icon";
import "./virtual-tryon.css";

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function VirtualTryOn() {
  const { addToCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [usingDemoCatalog, setUsingDemoCatalog] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");

  const [userPhotoUrl, setUserPhotoUrl] = useState("");
  const [userPhotoMime, setUserPhotoMime] = useState("image/jpeg");
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState("");

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [resultImageUrl, setResultImageUrl] = useState("");
  const [watermarkNote, setWatermarkNote] = useState("");
  const [addedToCart, setAddedToCart] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    const requestedSlug =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("produto")
        : null;

    setLoadingCatalog(true);
    api<ApiProduct[]>("/products?page_size=100")
      .then((list) => {
        const mapped = (list || []).map(mapProduct);
        const source = mapped.length > 0 ? mapped : initialProducts;
        if (mapped.length === 0) setUsingDemoCatalog(true);
        setProducts(source);
        const bySlug = requestedSlug
          ? source.find((p) => p.slug === requestedSlug || p.id === requestedSlug)
          : undefined;
        const firstAllowed = source.find((p) => evaluateTryOnEligibility(p).allowed);
        const initial = bySlug || firstAllowed || source[0];
        if (initial) {
          setSelectedProductId(initial.id);
          setSelectedColor(initial.colors[0] || "");
          setSelectedSize(initial.sizes[0] || "");
          if (bySlug) {
            setTimeout(() => {
              workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 250);
          }
        }
      })
      .catch(() => {
        setUsingDemoCatalog(true);
        setProducts(initialProducts);
        const bySlug = requestedSlug
          ? initialProducts.find(
              (p) => p.slug === requestedSlug || p.id === requestedSlug,
            )
          : undefined;
        const firstAllowed = initialProducts.find(
          (p) => evaluateTryOnEligibility(p).allowed,
        );
        const initial = bySlug || firstAllowed || initialProducts[0];
        if (initial) {
          setSelectedProductId(initial.id);
          setSelectedColor(initial.colors[0] || "");
          setSelectedSize(initial.sizes[0] || "");
          if (bySlug) {
            setTimeout(() => {
              workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 250);
          }
        }
      })
      .finally(() => setLoadingCatalog(false));
  }, []);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId],
  );

  const eligibility = useMemo(
    () => evaluateTryOnEligibility(selectedProduct),
    [selectedProduct],
  );

  function selectProduct(product: Product) {
    setSelectedProductId(product.id);
    setSelectedColor(product.colors[0] || "");
    setSelectedSize(product.sizes[0] || "");
    setResultImageUrl("");
    setErrorMessage("");
    setAddedToCart(false);
  }

  async function startCamera(nextFacing: "user" | "environment" = facingMode) {
    setCameraError("");
    stopCamera();
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "Seu navegador não permite acesso direto à câmera. Use o botão 'Enviar foto da galeria'.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1080 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setFacingMode(nextFacing);
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        "Não foi possível abrir a câmera. Verifique a permissão do navegador ou envie uma foto da galeria.",
      );
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setUserPhotoUrl(dataUrl);
    setUserPhotoMime("image/jpeg");
    setResultImageUrl("");
    setErrorMessage("");
    stopCamera();
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMessage("Formato inválido. Envie uma imagem JPG, PNG ou WebP.");
      return;
    }
    if (file.size > TRYON_MAX_IMAGE_BYTES) {
      setErrorMessage("A imagem excede o limite de 6 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        stopCamera();
        setUserPhotoUrl(reader.result);
        setUserPhotoMime(file.type);
        setResultImageUrl("");
        setErrorMessage("");
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleGenerate() {
    setErrorMessage("");
    setResultImageUrl("");

    if (!selectedProduct) {
      setErrorMessage("Selecione uma peça de roupa antes de continuar.");
      return;
    }
    if (!eligibility.allowed) {
      setErrorMessage(
        eligibility.reason ||
          "Esta peça está bloqueada no Provador Virtual por política de segurança.",
      );
      return;
    }
    if (!userPhotoUrl) {
      setErrorMessage("Tire uma foto com a câmera ou envie uma imagem sua.");
      return;
    }
    if (!consentAccepted) {
      setErrorMessage(
        "Confirme o aceite de uso de imagem e termos de segurança antes de gerar.",
      );
      return;
    }

    setGenerating(true);
    try {
      const absoluteProductImage = selectedProduct.image.startsWith("/")
        ? ""
        : productImageURL(selectedProduct.image);

      const res = await fetch("/api/virtual-tryon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userImageBase64: userPhotoUrl,
          userImageMimeType: userPhotoMime,
          productImageUrl: absoluteProductImage,
          productName: selectedProduct.name,
          productDescription: selectedProduct.description,
          productCategory: selectedProduct.category,
          productSubcategory: selectedProduct.subcategory,
          productSku: selectedProduct.sku,
          selectedColor,
          selectedSize,
          consentAccepted,
        }),
      });

      const body = await res.json();
      if (!res.ok || !body.success) {
        setErrorMessage(
          body?.error?.message ||
            "Não foi possível gerar a imagem no momento. Tente novamente.",
        );
        return;
      }
      setResultImageUrl(body.data.imageDataUrl);
      setWatermarkNote(body.data.watermarkNote || "");
    } catch {
      setErrorMessage(
        "Falha de conexão ao tentar gerar o provador virtual. Tente novamente.",
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <StoreLayout>
      <div className="tryon-page">
        <section className="tryon-hero">
          <div>
            <span className="tryon-hero-badge">
              <Icon name="sparkles" width="14" height="14" /> Provador Virtual IA
            </span>
            <h1>Veja como a peça fica em você antes de comprar</h1>
            <p>
              Escolha uma roupa do catálogo, tire uma foto na hora ou envie da
              galeria e visualize a simulação gerada por inteligência artificial.
            </p>
          </div>
          <div className="tryon-shield-pill">
            <Icon name="shield" width="24" height="24" />
            <span>
              <strong>Proteção Jurídica Ativa</strong>
              Peças íntimas, lingerie e moda praia são estritamente bloqueadas.
            </span>
          </div>
        </section>

        <section
          className="tryon-policy-banner"
          aria-label="Regras de segurança e privacidade"
        >
          <Icon name="lock" width="22" height="22" />
          <div>
            <strong>
              Política de Segurança e Proibição de Peças Íntimas
            </strong>
            <ul>
              {TRYON_POLICY_SUMMARY.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </section>

        {usingDemoCatalog && (
          <div className="tryon-alert info" role="status">
            Exibindo catálogo de demonstração enquanto a API principal está
            offline. O bloqueio de peças íntimas funciona igualmente no
            navegador e no servidor.
          </div>
        )}

        <div className="tryon-workspace" id="provador-area" ref={workspaceRef}>
          {/* Passo 1: Escolher peça */}
          <section className="tryon-card">
            <h2 className="tryon-step-title">
              <span className="tryon-step-num">1</span>
              Escolha a peça do catálogo
            </h2>

            {loadingCatalog ? (
              <p>Carregando catálogo…</p>
            ) : (
              <div className="tryon-product-grid">
                {products.map((product) => {
                  const check = evaluateTryOnEligibility(product);
                  const isSelected = product.id === selectedProductId;
                  return (
                    <button
                      type="button"
                      key={product.id}
                      className={`tryon-garment-item ${isSelected ? "selected" : ""} ${!check.allowed ? "blocked" : ""}`}
                      onClick={() => selectProduct(product)}
                    >
                      <span
                        className={`tryon-garment-badge ${check.allowed ? "ok" : ""}`}
                      >
                        <Icon
                          name={check.allowed ? "check" : "lock"}
                          width="11"
                          height="11"
                        />
                        {check.allowed
                          ? "Liberada"
                          : check.code === "INTIMATE_APPAREL_BLOCKED"
                            ? "Bloqueada"
                            : "Indisponível"}
                      </span>
                      <img
                        src={productImageURL(product.image)}
                        alt={product.name}
                        onError={(e) => {
                          if (
                            !e.currentTarget.src.endsWith(
                              "/placeholder-product.svg",
                            )
                          ) {
                            e.currentTarget.src = "/placeholder-product.svg";
                          }
                        }}
                      />
                      <span className="tryon-garment-name">{product.name}</span>
                      <span className="tryon-garment-price">
                        {money.format(
                          product.promotionalPrice ?? product.price,
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedProduct && (
              <>
                {!eligibility.allowed ? (
                  <div className="tryon-blocked-box" role="alert">
                    <Icon name="lock" width="20" height="20" />
                    <div>
                      <strong>
                        {eligibility.code === "INTIMATE_APPAREL_BLOCKED"
                          ? "Peça proibida no Provador Virtual"
                          : "Peça não disponível no provador"}
                      </strong>
                      <div>{eligibility.reason}</div>
                    </div>
                  </div>
                ) : (
                  <div className="tryon-variant-row">
                    <label>
                      Cor
                      <select
                        className="input"
                        value={selectedColor}
                        onChange={(e) => setSelectedColor(e.target.value)}
                      >
                        {(selectedProduct.colors.length
                          ? selectedProduct.colors
                          : ["Padrão"]
                        ).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Tamanho
                      <select
                        className="input"
                        value={selectedSize}
                        onChange={(e) => setSelectedSize(e.target.value)}
                      >
                        {(selectedProduct.sizes.length
                          ? selectedProduct.sizes
                          : ["Único"]
                        ).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Passo 2: Foto + Consentimento + Gerar */}
          <section className="tryon-card">
            <h2 className="tryon-step-title">
              <span className="tryon-step-num">2</span>
              Tire uma foto ou envie da galeria
            </h2>

            <div className="tryon-camera-actions">
              <button
                type="button"
                className="tryon-btn primary"
                onClick={() => startCamera(facingMode)}
              >
                <Icon name="camera" width="18" height="18" />
                {cameraActive ? "Reiniciar câmera" : "Abrir câmera"}
              </button>

              {cameraActive && (
                <>
                  <button
                    type="button"
                    className="tryon-btn success"
                    onClick={capturePhoto}
                  >
                    <Icon name="check" width="18" height="18" />
                    Capturar foto
                  </button>
                  <button
                    type="button"
                    className="tryon-btn"
                    onClick={() =>
                      startCamera(
                        facingMode === "user" ? "environment" : "user",
                      )
                    }
                  >
                    <Icon name="refresh" width="16" height="16" />
                    Inverter
                  </button>
                  <button
                    type="button"
                    className="tryon-btn"
                    onClick={stopCamera}
                  >
                    Cancelar
                  </button>
                </>
              )}

              <button
                type="button"
                className="tryon-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="upload" width="18" height="18" />
                Enviar foto
              </button>
              <input
                ref={fileInputRef}
                className="tryon-file-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="user"
                onChange={handleFileChange}
              />
            </div>

            {cameraError && (
              <div className="tryon-alert info" role="alert">
                {cameraError}
              </div>
            )}

            <div className="tryon-preview-stage">
              {cameraActive ? (
                <video ref={videoRef} autoPlay playsInline muted />
              ) : userPhotoUrl ? (
                <img src={userPhotoUrl} alt="Sua foto para o provador virtual" />
              ) : (
                <div className="tryon-placeholder">
                  <Icon name="camera" width="38" height="38" />
                  <strong>Sua foto aparecerá aqui</strong>
                  <p>
                    Dica: use uma foto de frente, com boa iluminação e usando
                    roupa externa normal.
                  </p>
                </div>
              )}
            </div>

            <label className="tryon-consent">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
              />
              <span>
                Declaro que sou maior de 18 anos (ou responsável legal), tenho
                autorização para usar esta imagem e concordo que o Provador
                Virtual é <strong>proibido para peças íntimas</strong> e
                conteúdo impróprio.
              </span>
            </label>

            {errorMessage && (
              <div className="tryon-alert error" role="alert">
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              className="tryon-btn primary large"
              disabled={
                generating ||
                !selectedProduct ||
                !eligibility.allowed ||
                !userPhotoUrl ||
                !consentAccepted
              }
              onClick={handleGenerate}
            >
              <Icon name="sparkles" width="20" height="20" />
              {generating
                ? "Gerando simulação com IA…"
                : "Ver como fica em mim"}
            </button>
          </section>
        </div>

        {/* Resultado */}
        {resultImageUrl && selectedProduct && (
          <section className="tryon-result-card" aria-live="polite">
            <h2 className="tryon-step-title">
              <span className="tryon-step-num">3</span>
              Resultado da simulação — {selectedProduct.name}
            </h2>
            <div className="tryon-result-grid">
              <figure>
                <figcaption>Foto original</figcaption>
                <img src={userPhotoUrl} alt="Foto original enviada" />
              </figure>
              <figure>
                <figcaption>Com {selectedProduct.name}</figcaption>
                <img
                  src={resultImageUrl}
                  alt={`Simulação usando ${selectedProduct.name}`}
                />
              </figure>
            </div>
            {watermarkNote && (
              <p className="tryon-watermark-note">{watermarkNote}</p>
            )}
            <div className="tryon-camera-actions">
              <button
                type="button"
                className="tryon-btn success"
                onClick={() => {
                  addToCart(selectedProduct, 1, selectedSize, selectedColor);
                  setAddedToCart(true);
                }}
              >
                <Icon name="bag" width="18" height="18" />
                {addedToCart
                  ? "Adicionado ao carrinho!"
                  : "Gostei! Adicionar ao carrinho"}
              </button>
              <a
                className="tryon-btn"
                href={resultImageUrl}
                download={`provador-${selectedProduct.slug}.png`}
              >
                <Icon name="download" width="18" height="18" />
                Baixar simulação
              </a>
              {addedToCart && (
                <a className="tryon-btn primary" href="/checkout">
                  Ir para o carrinho <Icon name="arrow" width="16" height="16" />
                </a>
              )}
            </div>
          </section>
        )}
      </div>
    </StoreLayout>
  );
}
