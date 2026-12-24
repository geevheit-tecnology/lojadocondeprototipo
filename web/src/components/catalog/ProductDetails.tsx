"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiProduct, mapProduct, productImageURL } from "../../lib/api";
import { useCart } from "../../context/CartContext";
import { StoreLayout } from "../layout/StoreLayout";
import { Icon } from "../ui/Icon";
import {
  evaluateTryOnEligibility,
  inferMarketplaceInstallments,
} from "../../lib/tryon-policy";
import { ShippingCalculator } from "../shipping/ShippingCalculator";
import { ProductReviews } from "./ProductReviews";
import { usePreferences } from "../../context/PreferencesContext";
import { localizeProductText } from "../../lib/product-i18n";

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function ProductDetails({ slug }: { slug: string }) {
  const { lang } = usePreferences();
  const [data, setData] = useState<ApiProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [variantID, setVariantID] = useState("");
  const [selectedImage, setSelectedImage] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const zoom = useRef<HTMLDialogElement>(null);
  const { items, addToCart } = useCart();
  const router = useRouter();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<ApiProduct>(`/products/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    })
      .then((p) => {
        if (controller.signal.aborted) return;
        if (!p?.ID || p.Status !== "PUBLISHED")
          throw new Error("Este produto não está disponível no momento.");
        setData(p);
        const requestedVariant = new URLSearchParams(
          window.location.search,
        ).get("variacao");
        setVariantID(
          p.Variants?.find((v) => v.ID === requestedVariant)?.ID ||
            p.Variants?.find((v) => v.Stock > 0)?.ID ||
            p.Variants?.[0]?.ID ||
            "",
        );
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error
              ? e.message
              : "Não foi possível carregar este produto.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, attempt]);

  const product = data ? mapProduct(data) : null;
  const localized = data
    ? localizeProductText(
        { slug: data.Slug, name: data.Name, description: data.Description },
        lang,
      )
    : null;
  const tryOn = evaluateTryOnEligibility(product);
  const variant = data?.Variants?.find((v) => v.ID === variantID);
  const stock = variant?.Stock ?? 0;
  const inCart = items
    .filter((i) => i.product.id === data?.ID && i.variantId === variantID)
    .reduce((n, i) => n + i.quantity, 0);
  const remaining = Math.max(0, stock - inCart);
  const price =
    variant?.PriceCents ?? data?.PromotionalCents ?? data?.PriceCents ?? 0;
  const discount =
    data && price < data.PriceCents
      ? Math.round((1 - price / data.PriceCents) * 100)
      : 0;
  const images = [
    ...new Set(
      [
        ...(variant?.ImageURL ? [variant.ImageURL] : []),
        ...(data?.Images || []).map((i) => i.URL),
      ].filter(Boolean),
    ),
  ];
  const currentImage = productImageURL(
    selectedImage || images[0] || "/placeholder-product.svg",
  );
  const label = variant
    ? [variant.Size, variant.Color, variant.Model]
        .filter(Boolean)
        .join(" / ") || "Único"
    : "";
  const validQuantity =
    Number.isInteger(quantity) && quantity > 0 && quantity <= remaining;
  const canBuy = Boolean(product && variant && validQuantity);

  function add(buyNow = false) {
    if (!product || !variant || !canBuy) return;
    addToCart(product, quantity, variant.Size, variant.Color, variant.ID);
    setAdded(true);
    setQuantity(1);
    if (buyNow) router.push("/checkout");
  }

  function imageError(e: React.SyntheticEvent<HTMLImageElement>) {
    if (!e.currentTarget.src.endsWith("/placeholder-product.svg"))
      e.currentTarget.src = "/placeholder-product.svg";
  }

  return (
    <StoreLayout>
      <nav className="product-breadcrumb" aria-label="Caminho do produto">
        <a href="/">Início</a>
        <Icon name="chevron" width="13" height="13" />
        <a href="/#catalogo">Produtos</a>
        {data && (
          <>
            <Icon name="chevron" width="13" height="13" />
            <span aria-current="page">{data.Name}</span>
          </>
        )}
      </nav>
      {loading ? (
        <section className="panel product-detail-loading" role="status">
          Carregando produto…
        </section>
      ) : error ? (
        <section className="panel product-detail-error" role="alert">
          <Icon name="bag" width="36" height="36" />
          <h1>Produto indisponível</h1>
          <p>{error}</p>
          <button className="button" onClick={() => setAttempt((n) => n + 1)}>
            Tentar novamente
          </button>
          <a className="button primary" href="/#catalogo">
            Voltar para a loja
          </a>
        </section>
      ) : (
        data &&
        product && (
          <>
            <section className="product-detail-layout">
              <div className="product-detail-gallery">
                <button
                  className="product-detail-photo"
                  aria-label="Ampliar foto do produto"
                  onClick={() => zoom.current?.showModal()}
                >
                  <img
                    src={currentImage}
                    alt={data.Name}
                    onError={imageError}
                  />
                  <span>
                    <Icon name="search" width="16" height="16" /> Clique para
                    ampliar
                  </span>
                </button>
                {images.length > 1 && (
                  <div
                    className="product-thumbnails"
                    aria-label="Fotos do produto"
                  >
                    {images.map((url, i) => (
                      <button
                        key={url}
                        aria-label={`Ver foto ${i + 1}`}
                        aria-pressed={currentImage === productImageURL(url)}
                        onClick={() => setSelectedImage(url)}
                      >
                        <img
                          src={productImageURL(url)}
                          alt={`${data.Name} — foto ${i + 1}`}
                          onError={imageError}
                        />
                      </button>
                    ))}
                  </div>
                )}
                <dialog
                  className="product-photo-dialog"
                  ref={zoom}
                  aria-label="Foto ampliada do produto"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) zoom.current?.close();
                  }}
                >
                  <button
                    className="button"
                    aria-label="Fechar foto"
                    onClick={() => zoom.current?.close()}
                  >
                    <Icon name="close" />
                  </button>
                  <img
                    src={currentImage}
                    alt={data.Name}
                    onError={imageError}
                  />
                </dialog>
              </div>
              <div className="product-detail-info">
                <span className="brand-label">
                  {data.Brand || "Loja do Conde"}
                </span>
                <h1>{localized?.name || data.Name}</h1>
                <p className="product-detail-code">
                  Referência: {variant?.SKU || data.SKU}
                </p>
                <div className="product-detail-price">
                  {discount > 0 && (
                    <div>
                      <span className="old-price">
                        {money.format(data.PriceCents / 100)}
                      </span>
                      <span className="product-detail-discount">
                        {discount}% OFF
                      </span>
                    </div>
                  )}
                  <strong>{money.format(price / 100)}</strong>
                  <div className="ml-installments">
                    {inferMarketplaceInstallments(price / 100)}
                  </div>
                </div>
                <div className="product-detail-option">
                  <label htmlFor="product-variant">Escolha a variação</label>
                  <select
                    id="product-variant"
                    className="input"
                    aria-label={`Variação de ${data.Name}`}
                    value={variantID}
                    onChange={(e) => {
                      setVariantID(e.target.value);
                      setSelectedImage("");
                      setQuantity(1);
                      setAdded(false);
                    }}
                  >
                    {!data.Variants?.length && (
                      <option value="">Indisponível</option>
                    )}
                    {data.Variants?.map((v) => (
                      <option key={v.ID} value={v.ID}>
                        {[v.Size, v.Color, v.Model]
                          .filter(Boolean)
                          .join(" / ") || "Único"}
                        {v.Stock <= 0 ? " — Esgotado" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <p
                  className={`product-stock-note ${stock <= 0 ? "sold-out" : ""}`}
                >
                  <Icon
                    name={stock > 0 ? "check" : "box"}
                    width="16"
                    height="16"
                  />
                  {stock > 0
                    ? `${stock} ${stock === 1 ? "unidade disponível" : "unidades disponíveis"}`
                    : "Esta variação está esgotada"}
                </p>
                <div className="product-quantity-row">
                  <label htmlFor="product-quantity">Quantidade</label>
                  <div className="product-quantity-control">
                    <button
                      type="button"
                      aria-label="Diminuir quantidade"
                      disabled={quantity <= 1 || remaining <= 0}
                      onClick={() => setQuantity((q) => q - 1)}
                    >
                      −
                    </button>
                    <input
                      id="product-quantity"
                      type="number"
                      className="input"
                      min="1"
                      max={Math.max(remaining, 1)}
                      step="1"
                      value={quantity}
                      disabled={remaining <= 0}
                      onChange={(e) => {
                        setQuantity(Number(e.target.value));
                        setAdded(false);
                      }}
                    />
                    <button
                      type="button"
                      aria-label="Aumentar quantidade"
                      disabled={quantity >= remaining}
                      onClick={() => setQuantity((q) => q + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
                {inCart > 0 && (
                  <p className="product-detail-hint">
                    Você já tem {inCart} {inCart === 1 ? "unidade" : "unidades"}{" "}
                    desta variação no carrinho.
                  </p>
                )}
                <div className="product-detail-actions">
                  <button
                    className="button primary"
                    disabled={!canBuy}
                    onClick={() => add(true)}
                  >
                    Comprar agora <Icon name="arrow" width="18" height="18" />
                  </button>
                  <button
                    className="button"
                    disabled={!canBuy}
                    onClick={() => add()}
                  >
                    <Icon name="bag" width="18" height="18" /> Adicionar ao
                    carrinho
                  </button>
                </div>
                {added && (
                  <p className="product-added-notice" role="status">
                    <Icon name="check" width="17" height="17" />
                    Produto adicionado. <a href="/checkout">Ver carrinho</a>
                  </p>
                )}
                {tryOn.allowed ? (
                  <a
                    className="detail-tryon-btn"
                    href={`/provador?produto=${encodeURIComponent(data.Slug)}`}
                  >
                    <Icon name="camera" width="18" height="18" />
                    Provar em mim com IA (Provador Virtual)
                  </a>
                ) : tryOn.code === "INTIMATE_APPAREL_BLOCKED" ? (
                  <div className="detail-tryon-blocked" role="note">
                    <Icon name="lock" width="16" height="16" />
                    <span>
                      <strong>Provador Virtual indisponível:</strong>{" "}
                      {tryOn.reason}
                    </span>
                  </div>
                ) : null}
                <div className="ml-trust-box">
                  <strong>
                    <Icon name="shield" width="16" height="16" /> Compra protegida
                  </strong>
                  <span>
                    Receba o produto conforme anunciado e acompanhe cada etapa
                    pelo site.
                  </span>
                </div>
                <div className="product-pickup-note">
                  <Icon name="pin" />
                  <div>
                    <strong>Retirada na loja ou envio pelos Correios</strong>
                    <p>
                      Calcule o frete abaixo ou consulte nossa{" "}
                      <a href="/politica-de-frete" className="shipping-policy-link">
                        Política de Frete
                      </a>
                      .
                    </p>
                  </div>
                </div>
                <ShippingCalculator
                  subtotalCents={price * Math.max(1, quantity)}
                  quantity={Math.max(1, quantity)}
                />
              </div>
            </section>
            <section className="panel product-detail-description">
              <h2>{lang === "en" ? "Product description" : "Descrição do produto"}</h2>
              <p className="product-description-full">
                {localized?.description ||
                  data.Description ||
                  (lang === "en"
                    ? "This product does not have a detailed description yet."
                    : "Este produto ainda não possui uma descrição detalhada.")}
              </p>
              <dl>
                <div>
                  <dt>{lang === "en" ? "Brand" : "Marca"}</dt>
                  <dd>{data.Brand || "Loja do Conde"}</dd>
                </div>
                <div>
                  <dt>{lang === "en" ? "Reference" : "Referência"}</dt>
                  <dd>{variant?.SKU || data.SKU}</dd>
                </div>
                {label && (
                  <div>
                    <dt>{lang === "en" ? "Selected variant" : "Variação selecionada"}</dt>
                    <dd>{label}</dd>
                  </div>
                )}
              </dl>
            </section>
            <ProductReviews productSlug={data.Slug} />
          </>
        )
      )}
    </StoreLayout>
  );
}
