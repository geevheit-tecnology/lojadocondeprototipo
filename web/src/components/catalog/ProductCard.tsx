"use client";

import { useState } from "react";
import { Icon } from "../ui/Icon";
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
  return (
    <article className="product-card">
      <div className="product-media">
        {product.badge && (
          <span className="product-badge">{product.badge}</span>
        )}
        {discount > 0 && <span className="discount-badge">-{discount}%</span>}
        <img
          className="product-image"
          src={variant?.ImageURL || product.image}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith("/placeholder-product.svg"))
              e.currentTarget.src = "/placeholder-product.svg";
          }}
        />
      </div>
      <div className="product-body">
        <div className="product-meta">
          <span className="brand-label">{product.brand}</span>
          <span className="availability">
            <span /> {stock > 0 ? "Disponível" : "Esgotado"}
          </span>
        </div>
        <h3 className="product-title">{product.name}</h3>
        <p className="product-desc">{product.description}</p>
        <div className="swatches">
          {product.colors.slice(0, 4).map((color) => (
            <span key={color}>{color}</span>
          ))}
        </div>
        <div className="price-row">
          <span>
            <strong className="price">{money.format(price)}</strong>
            {product.promotionalPrice && (
              <small className="old-price">{money.format(product.price)}</small>
            )}
          </span>
        </div>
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
            setTimeout(() => setAdded(false), 1800);
          }}
        >
          <Icon name={added ? "check" : "bag"} width="17" height="17" />
          {stock > 0 ? (added ? "Adicionado" : "Adicionar") : "Esgotado"}
        </button>
      </div>
    </article>
  );
}
