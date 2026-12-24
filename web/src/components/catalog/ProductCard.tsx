"use client";
import "./product-details.css";

import { useState } from "react";
import { Icon } from "../ui/Icon";
import { productImageURL } from "../../lib/api";
import { usePreferences } from "../../context/PreferencesContext";
import { localizeProductText } from "../../lib/product-i18n";
import {
  evaluateTryOnEligibility,
  inferMarketplaceInstallments,
} from "../../lib/tryon-policy";
import { Product } from "../../types";

type ProductCardProps = {
  product: Product;
  onQuickAdd: (
    product: Product,
    size?: string,
    color?: string,
    variantId?: string,
  ) => void;
};

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function ProductCard({ product, onQuickAdd }: ProductCardProps) {
  const { lang, t } = usePreferences();
  const localized = localizeProductText(product, lang);
  const [variantID, setVariantID] = useState(product.variants?.[0]?.ID || "");
  const variant = product.variants?.find((v) => v.ID === variantID);
  const stock = variant?.Stock ?? product.stock;
  const price = variant?.PriceCents
    ? variant.PriceCents / 100
    : (product.promotionalPrice ?? product.price);
  const discount = product.promotionalPrice
    ? Math.round((1 - product.promotionalPrice / product.price) * 100)
    : 0;

  const [added, setAdded] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const tryOn = evaluateTryOnEligibility(product);
  const productHref = `/produto/${encodeURIComponent(product.slug)}${variantID ? `?variacao=${encodeURIComponent(variantID)}` : ""}`;
  return (
    <article className="product-card">
      <a
        className="product-media"
        href={productHref}
        aria-label={`Ver produto: ${product.name}`}
      >
        {localized.badge && (
          <span className="product-badge">{localized.badge}</span>
        )}
        {discount > 0 && <span className="discount-badge">-{discount}%</span>}
        <img
          className="product-image"
          src={productImageURL(variant?.ImageURL || product.image)}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith("/placeholder-product.svg"))
              e.currentTarget.src = "/placeholder-product.svg";
          }}
        />
      </a>
      <div className="product-body">
        <div className="product-meta">
          <span className="brand-label">{product.brand}</span>
          <span className="availability">
            <span /> {stock > 0 ? t("available") : t("soldOut")}
          </span>
        </div>
        <h3 className="product-title">
          <a href={productHref}>{localized.name}</a>
        </h3>
        <p className="product-desc">{localized.description}</p>
        {localized.description && (
          <details>
            <summary>{t("fullDesc")}</summary>
            <p className="product-description-full">{localized.description}</p>
          </details>
        )}
        <div className="swatches">
          {product.colors.slice(0, 4).map((color) => (
            <span key={color}>{color}</span>
          ))}
        </div>
        <div className="ml-price-block">
          {product.promotionalPrice && (
            <small className="ml-old-price">
              {money.format(product.price)}
            </small>
          )}
          <div className="ml-price-line">
            <strong className="price">{money.format(price)}</strong>
            {discount > 0 && (
              <span className="ml-off-text">{discount}% OFF</span>
            )}
          </div>
          <span className="ml-installments">
            {inferMarketplaceInstallments(price)}
          </span>
          <span className="ml-shipping-badge">
            <Icon name="zap" width="13" height="13" /> {t("freePickupBadge")}
          </span>
        </div>
        {product.rating > 0 && (
          <div className="ml-rating-row" aria-label={`Avaliação ${product.rating}`}>
            <Icon name="star" width="13" height="13" />
            <span>
              {product.rating.toFixed(1)}
              {product.sold > 0 ? ` · ${product.sold} vendidos` : ""}
            </span>
          </div>
        )}
        {product.variants && product.variants.length > 0 && (
          <select
            aria-label={`Variação de ${product.name}`}
            className="input"
            value={variantID}
            onChange={(e) => setVariantID(e.target.value)}
          >
            {product.variants.map((v) => (
              <option key={v.ID} value={v.ID}>
                {[v.Size, v.Color, v.Model].filter(Boolean).join(" / ") ||
                  "Único"}{" "}
              </option>
            ))}
          </select>
        )}
        <button
          className="button primary"
          type="button"
          disabled={stock <= 0}
          onClick={() => {
            onQuickAdd(product, variant?.Size, variant?.Color, variant?.ID);
            setAdded(true);
            setShowCart(true);
            setTimeout(() => setAdded(false), 1800);
          }}
        >
          <Icon name={added ? "check" : "bag"} width="17" height="17" />
          {stock > 0 ? (added ? t("addedBtn") : t("addBtn")) : t("soldOut")}
        </button>
        {tryOn.allowed ? (
          <a
            className="tryon-card-btn"
            href={`/provador?produto=${encodeURIComponent(product.slug)}`}
          >
            <Icon name="camera" width="14" height="14" /> {t("tryOnCardBtn")}
          </a>
        ) : tryOn.code === "INTIMATE_APPAREL_BLOCKED" ? (
          <span className="tryon-card-blocked">
            <Icon name="lock" width="12" height="12" /> {t("tryOnBlockedCard")}
          </span>
        ) : null}
        {showCart && (
          <a
            className="product-cart-shortcut"
            href="/checkout"
            aria-label={`Ver carrinho após adicionar ${product.name}`}
          >
            <Icon name="check" width="14" height="14" /> {t("viewCart")}{" "}
            <Icon name="arrow" width="14" height="14" />
          </a>
        )}
      </div>
    </article>
  );
}
