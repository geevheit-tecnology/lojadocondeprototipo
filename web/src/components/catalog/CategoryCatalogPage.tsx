"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ApiProduct, mapProduct } from "../../lib/api";
import { initialProducts } from "../../data/mockProducts";
import { inferMarketplaceCategory } from "../../lib/tryon-policy";
import { Product } from "../../types";
import { ProductGrid } from "./ProductGrid";
import { StoreLayout } from "../layout/StoreLayout";
import { Icon } from "../ui/Icon";

export type MarketplaceSectionKey =
  | "catalogo"
  | "ofertas"
  | "moda"
  | "perfumes"
  | "acessorios";

const SECTION_LINKS: { key: MarketplaceSectionKey; label: string; href: string }[] = [
  { key: "catalogo", label: "Todos", href: "/catalogo" },
  { key: "moda", label: "Moda & estilo", href: "/moda" },
  { key: "perfumes", label: "Perfumes", href: "/perfumes" },
  { key: "acessorios", label: "Acessórios", href: "/acessorios" },
  { key: "ofertas", label: "Ofertas", href: "/ofertas" },
];

type CategoryCatalogPageProps = {
  section: MarketplaceSectionKey;
  kicker: string;
  title: string;
  description: string;
};

export function CategoryCatalogPage({
  section,
  kicker,
  title,
  description,
}: CategoryCatalogPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);

  useEffect(() => {
    setLoading(true);
    api<ApiProduct[]>("/products?page_size=100")
      .then((list) => {
        const mapped = (list || []).map(mapProduct);
        if (mapped.length > 0) {
          setProducts(mapped);
          setUsingDemo(false);
        } else {
          setProducts(initialProducts);
          setUsingDemo(true);
        }
      })
      .catch(() => {
        setProducts(initialProducts);
        setUsingDemo(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredBySection = useMemo(() => {
    if (section === "catalogo") return products;
    if (section === "ofertas") {
      return products.filter((p) => Boolean(p.promotionalPrice && p.promotionalPrice < p.price));
    }
    return products.filter((p) => {
      const cat = inferMarketplaceCategory(p);
      if (section === "moda") return cat === "Moda" || cat === "Moda Íntima";
      if (section === "perfumes") return cat === "Perfumaria";
      if (section === "acessorios") return cat === "Acessórios";
      return true;
    });
  }, [products, section]);

  return (
    <StoreLayout>
      <div className="section-page">
        <nav className="section-breadcrumb" aria-label="Navegação da seção">
          <a href="/">Início</a>
          <Icon name="chevron" width="13" height="13" />
          <span aria-current="page">{title}</span>
        </nav>

        <section className="section-hero">
          <div>
            <span className="section-hero-kicker">{kicker}</span>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {section === "moda" && (
            <a href="/provador" className="tryon-nav-link">
              <Icon name="camera" width="15" height="15" />
              Experimentar no Provador Virtual IA
            </a>
          )}
        </section>

        <nav className="section-pills" aria-label="Seções da loja">
          {SECTION_LINKS.map((item) => (
            <a
              key={item.key}
              href={item.href}
              className={`section-pill ${item.key === section ? "active" : ""}`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {usingDemo && (
          <div className="tryon-alert info" role="status">
            Exibindo catálogo de demonstração enquanto a API de produtos não está
            conectada.
          </div>
        )}

        {loading ? (
          <div className="catalog-loading" role="status">
            <span />
            Carregando {title.toLowerCase()}…
          </div>
        ) : (
          <ProductGrid products={filteredBySection} />
        )}
      </div>
    </StoreLayout>
  );
}
