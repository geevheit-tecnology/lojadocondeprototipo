"use client";
import { useEffect, useState } from "react";
import { useCart } from "../../context/CartContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Product } from "../../types";
import { ProductCard } from "./ProductCard";
import { Icon } from "../ui/Icon";
export function ProductGrid({ products }: { products: Product[] }) {
  const { addToCart } = useCart();
  const { t } = usePreferences();
  const [query, setQuery] = useState("");
  const [offersOnly, setOffersOnly] = useState(false);
  const [sort, setSort] = useState("name");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQuery(p.get("q") || "");
    setOffersOnly(p.get("ofertas") === "1");
  }, []);
  const filtered = products
    .filter(
      (p) =>
        (!offersOnly || Boolean(p.promotionalPrice)) &&
        `${p.name} ${p.brand} ${p.description}`
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === "price-asc"
        ? (a.promotionalPrice ?? a.price) - (b.promotionalPrice ?? b.price)
        : sort === "price-desc"
          ? (b.promotionalPrice ?? b.price) - (a.promotionalPrice ?? a.price)
          : a.name.localeCompare(b.name),
    );
  return (
    <section className="catalog-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t("catalogEyebrow")}</p>
          <h2>{t("catalogTitle")}</h2>
        </div>
        <span className="result-count">
          {filtered.length}{" "}
          {filtered.length === 1 ? t("productSingular") : t("productPlural")}
        </span>
      </div>
      <div className="catalog-toolbar">
        <div className="catalog-tabs">
          <button
            className={!offersOnly ? "active" : ""}
            onClick={() => setOffersOnly(false)}
          >
            {t("tabAll")}
          </button>
          <button
            className={offersOnly ? "active" : ""}
            onClick={() => setOffersOnly(true)}
          >
            <Icon name="tag" width="15" height="15" />
            {t("offers")}
          </button>
        </div>
        <div className="catalog-controls">
          <label className="catalog-search">
            <Icon name="search" width="17" height="17" />
            <input
              aria-label={t("filterPlaceholder")}
              placeholder={t("filterPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label="Limpar busca" onClick={() => setQuery("")}>
                <Icon name="close" width="14" height="14" />
              </button>
            )}
          </label>
          <select
            aria-label="Ordenar produtos"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="name">{t("sortName")}</option>
            <option value="price-asc">{t("sortPriceAsc")}</option>
            <option value="price-desc">{t("sortPriceDesc")}</option>
          </select>
        </div>
      </div>
      <div className="product-grid" data-count={filtered.length}>
        {filtered.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            onQuickAdd={(item, size, color, variantId) =>
              addToCart(item, 1, size, color, variantId)
            }
          />
        ))}
      </div>
      {!filtered.length && products.length > 0 && (
        <div className="catalog-empty">
          <Icon name="search" width="32" height="32" />
          <h3>Nenhuma escolha por aqui ainda</h3>
          <p>Tente outro termo ou explore todos os produtos.</p>
          <button
            className="button"
            onClick={() => {
              setQuery("");
              setOffersOnly(false);
            }}
          >
            Ver todos os produtos
          </button>
        </div>
      )}
    </section>
  );
}
