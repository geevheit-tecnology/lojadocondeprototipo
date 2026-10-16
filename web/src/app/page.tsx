"use client";
import { useEffect, useState } from "react";
import { api, ApiProduct, mapProduct } from "../lib/api";
import { Product } from "../types";
import { ProductGrid } from "../components/catalog/ProductGrid";
import { StoreLayout } from "../components/layout/StoreLayout";
import { Icon } from "../components/ui/Icon";
const slides = [
  {
    eyebrow: "ESCOLHAS QUE COMBINAM COM VOCÊ",
    title: (
      <>
        Seu próximo
        <br />
        favorito está <em>aqui.</em>
      </>
    ),
    text: "Moda, perfumes e acessórios para elevar o seu dia. Encontre o que tem a sua essência.",
    image: "/images/editorial-fashion.jpg",
    link: "#catalogo",
    button: "Explore a coleção",
    label: "Descubra seu estilo",
  },
  {
    eyebrow: "UMA ASSINATURA SÓ SUA",
    title: (
      <>
        Presença que
        <br />
        fica na <em>memória.</em>
      </>
    ),
    text: "Descubra fragrâncias que acompanham seus momentos e traduzem sua personalidade.",
    image: "/images/editorial-perfume.jpg",
    link: "/?q=perfume#catalogo",
    button: "Descobrir perfumes",
    label: "Sua essência, sua escolha",
  },
  {
    eyebrow: "NOS DETALHES, A DIFERENÇA",
    title: (
      <>
        Pequenos detalhes.
        <br />
        <em>Grandes escolhas.</em>
      </>
    ),
    text: "Complete sua rotina com peças que fazem sentido para você. Explore a seleção da loja.",
    image: "/images/editorial-accessories.jpg",
    link: "#catalogo",
    button: "Encontrar meu favorito",
    label: "Detalhes que encantam",
  },
];
export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const load = () => {
    setLoading(true);
    setError("");
    api<ApiProduct[]>("/products?page_size=100")
      .then((p) => setProducts((p || []).map(mapProduct)))
      .catch(() =>
        setError(
          "Não foi possível carregar o catálogo. Tente novamente em instantes.",
        ),
      )
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, []);
  const current = slides[slide];
  return (
    <StoreLayout>
      <section
        className={`hero hero-slide-${slide}`}
        aria-label="Destaques da loja"
      >
        <div className="hero-copy">
          <div className="hero-kicker">
            <span /> {current.eyebrow}
          </div>
          <h1>{current.title}</h1>
          <p>{current.text}</p>
          <a className="button hero-button" href={current.link}>
            {current.button}
            <Icon name="arrow" width="19" height="19" />
          </a>
          <div className="hero-pagination" aria-label="Banners">
            {slides.map((_, i) => (
              <button
                key={i}
                className={i === slide ? "active" : ""}
                aria-label={`Ver destaque ${i + 1}`}
                aria-pressed={i === slide}
                onClick={() => setSlide(i)}
              />
            ))}
            <span>0{slide + 1} / 03</span>
          </div>
        </div>
        <div className="hero-photo">
          <img
            key={current.image}
            src={current.image}
            alt={
              slide === 0
                ? "Moda e inspiração para suas escolhas"
                : slide === 1
                  ? "Perfumes em uma composição editorial"
                  : "Acessórios em uma composição editorial"
            }
            fetchPriority="high"
          />
          <span className="hero-photo-label">
            <Icon name="sparkles" width="17" height="17" />
            {current.label}
          </span>
          <span className="hero-stamp">
            <Icon name="crown" width="22" height="22" />
            <span>
              SELEÇÃO
              <br />
              <strong>DO CONDE</strong>
            </span>
          </span>
        </div>
        <button
          className="hero-next"
          aria-label="Próximo destaque"
          onClick={() => setSlide((slide + 1) % slides.length)}
        >
          <Icon name="chevron" />
        </button>
      </section>
      <section className="benefits" aria-label="Vantagens da loja">
        {[
          {
            icon: "bag" as const,
            title: "Tudo em um só lugar",
            text: "Moda, perfumes e acessórios",
          },
          {
            icon: "pin" as const,
            title: "Compre online, retire na loja",
            text: "Praticidade para sua rotina",
          },
          {
            icon: "box" as const,
            title: "Seu pedido, de perto",
            text: "Acompanhe pelo site",
          },
          {
            icon: "sparkles" as const,
            title: "Escolhas com personalidade",
            text: "Encontre o que combina com você",
          },
        ].map((item) => (
          <div className="benefit" key={item.title}>
            <Icon name={item.icon} />
            <span>
              <strong>{item.title}</strong>
              <small>{item.text}</small>
            </span>
          </div>
        ))}
      </section>
      <section className="discover">
        <div className="section-heading">
          <div>
            <p className="eyebrow">UM UNIVERSO DE POSSIBILIDADES</p>
            <h2>O que combina com você?</h2>
          </div>
          <a href="#catalogo" className="text-link">
            Explorar a loja <Icon name="arrow" width="17" height="17" />
          </a>
        </div>
        <div className="discovery-grid">
          {[
            {
              name: "Seu estilo, do seu jeito",
              category: "MODA & ESTILO",
              image: "/images/editorial-wardrobe.jpg",
              href: "/?q=camisa#catalogo",
            },
            {
              name: "Sua essência em cada detalhe",
              category: "PERFUMARIA",
              image: "/images/editorial-perfume.jpg",
              href: "/?q=perfume#catalogo",
            },
            {
              name: "O toque que faz a diferença",
              category: "ACESSÓRIOS",
              image: "/images/editorial-accessories.jpg",
              href: "/?q=acessório#catalogo",
            },
          ].map((item) => (
            <a className="discovery-card" href={item.href} key={item.category}>
              <img src={item.image} alt="" loading="lazy" />
              <div>
                <small>{item.category}</small>
                <h3>{item.name}</h3>
                <span>
                  Descobrir <Icon name="arrow" width="17" height="17" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
      <div id="catalogo">
        {loading && (
          <div className="catalog-loading" role="status">
            <span />
            Preparando suas próximas escolhas…
          </div>
        )}
        {error && (
          <div className="catalog-error" role="alert">
            <Icon name="bag" />
            <div>
              <h2>Voltamos em instantes</h2>
              <p>{error}</p>
            </div>
            <button className="button" onClick={load}>
              Tentar novamente
            </button>
          </div>
        )}
        {!loading && !error && products.length === 0 && (
          <div className="catalog-empty">
            <Icon name="bag" width="32" height="32" />
            <h3>Novas escolhas estão chegando</h3>
            <p>Em breve, mais produtos para você descobrir por aqui.</p>
          </div>
        )}
        <ProductGrid products={products} />
      </div>
      <section className="editorial-banner">
        <div>
          <p className="eyebrow">LOJA DO CONDE</p>
          <h2>
            Boas escolhas.
            <br />
            <em>Todos os dias.</em>
          </h2>
          <p>
            Encontre seu estilo, descubra uma nova fragrância
            <br />e dê um novo significado aos detalhes.
          </p>
          <a className="text-link" href="#catalogo">
            Encontre seu próximo favorito{" "}
            <Icon name="arrow" width="19" height="19" />
          </a>
        </div>
        <img
          src="/images/editorial-wardrobe.jpg"
          alt="Seleção de roupas em tons naturais"
          loading="lazy"
        />
        <span className="editorial-mark">C.</span>
      </section>
    </StoreLayout>
  );
}
