"use client";
import { useEffect, useState } from "react";
import { useCart } from "../../context/CartContext";
import { Product } from "../../types";
import { ProductCard } from "./ProductCard";
import { Icon } from "../ui/Icon";
export function ProductGrid({ products }: { products: Product[] }) {
  const { addToCart } = useCart();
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
          <p className="eyebrow">SELEÇÃO DO CONDE</p>
          <h2>Encontre seu próximo favorito</h2>
        </div>
        <span className="result-count">
          {filtered.length} {filtered.length === 1 ? "produto" : "produtos"}
        </span>
      </div>
      <div className="catalog-toolbar">
        <div className="catalog-tabs">
          <button
            className={!offersOnly ? "active" : ""}
            onClick={() => setOffersOnly(false)}
          >
            Tudo para você
          </button>
          <button
            className={offersOnly ? "active" : ""}
            onClick={() => setOffersOnly(true)}
          >
            <Icon name="tag" width="15" height="15" />
            Ofertas
          </button>
        </div>
        <div className="catalog-controls">
          <label className="catalog-search">
            <Icon name="search" width="17" height="17" />
            <input
              aria-label="Filtrar produtos"
              placeholder="Encontre na seleção"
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
            <option value="name">Ordenar: nome</option>
            <option value="price-asc">Menor preço</option>
            <option value="price-desc">Maior preço</option>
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
