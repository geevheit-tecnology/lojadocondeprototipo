"use client";
import { useEffect, useState } from "react";
import { api, ApiProduct, mapProduct } from "../lib/api";
import { initialProducts } from "../data/mockProducts";
import { Product } from "../types";
import { ProductGrid } from "../components/catalog/ProductGrid";
import { StoreLayout } from "../components/layout/StoreLayout";
import { usePreferences } from "../context/PreferencesContext";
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
    image: "/images/3d-hero-fashion.jpg",
    link: "/moda",
    button: "Explorar moda 3D",
    label: "Vitrine Virtual 3D",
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
    image: "/images/3d-hero-perfume.jpg",
    link: "/perfumes",
    button: "Descobrir perfumes",
    label: "Sua essência em 3D",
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
    image: "/images/3d-hero-accessories.jpg",
    link: "/acessorios",
    button: "Ver acessórios",
    label: "Detalhes em destaque",
  },
];
export default function HomePage() {
  const { lang, t } = usePreferences();
  const isEn = lang === "en";
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const load = () => {
    setLoading(true);
    setError("");
    api<ApiProduct[]>("/products?page_size=100")
      .then((p) => {
        const mapped = (p || []).map(mapProduct);
        setProducts(mapped.length > 0 ? mapped : initialProducts);
      })
      .catch(() => {
        setProducts(initialProducts);
      })
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlide((currentSlide) => (currentSlide + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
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
      <section className="ml-shortcuts" aria-label="Atalhos rápidos">
        <a href="/provador" className="ml-shortcut-card featured">
          <span className="ml-shortcut-icon">
            <Icon name="camera" width="20" height="20" />
          </span>
          <span>
            <strong>{t("shortcutTryOnTitle")}</strong>
            <small>{t("shortcutTryOnSub")}</small>
          </span>
        </a>
        <a href="/ofertas" className="ml-shortcut-card">
          <span className="ml-shortcut-icon">
            <Icon name="zap" width="20" height="20" />
          </span>
          <span>
            <strong>{t("shortcutOffersTitle")}</strong>
            <small>{t("shortcutOffersSub")}</small>
          </span>
        </a>
        <a href="/moda" className="ml-shortcut-card">
          <span className="ml-shortcut-icon">
            <Icon name="shirt" width="20" height="20" />
          </span>
          <span>
            <strong>{t("shortcutFashionTitle")}</strong>
            <small>{t("shortcutFashionSub")}</small>
          </span>
        </a>
        <a href="/perfumes" className="ml-shortcut-card">
          <span className="ml-shortcut-icon">
            <Icon name="bottle" width="20" height="20" />
          </span>
          <span>
            <strong>{t("shortcutPerfumesTitle")}</strong>
            <small>{t("shortcutPerfumesSub")}</small>
          </span>
        </a>
        <a href="/pedidos" className="ml-shortcut-card">
          <span className="ml-shortcut-icon">
            <Icon name="truck" width="20" height="20" />
          </span>
          <span>
            <strong>{t("shortcutPickupTitle")}</strong>
            <small>{t("shortcutPickupSub")}</small>
          </span>
        </a>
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
      <section className="ml-3d-tryon-banner" aria-label="Provador Virtual 3D com IA">
        <div className="ml-3d-tryon-inner">
          <div className="ml-3d-tryon-copy">
            <span className="ml-3d-badge">
              <Icon name="sparkles" width="13" height="13" /> {t("tryonBannerBadge")}
            </span>
            <h2>
              {t("tryonBannerTitleA")} <em>{t("tryonBannerTitleEm")}</em>{" "}
              {t("tryonBannerTitleB")}
            </h2>
            <p>{t("tryonBannerDesc")}</p>
            <div className="ml-3d-cta-row">
              <a className="button hero-button" href="/provador">
                {t("tryonBannerBtn")}
                <Icon name="camera" width="18" height="18" />
              </a>
              <span className="ml-3d-safe-note">
                <Icon name="shield" width="15" height="15" /> {t("tryonBannerSafe")}
              </span>
            </div>
          </div>
          <div className="ml-3d-tryon-visual">
            <img
              src="/images/3d-virtual-tryon.jpg"
              alt="Provador virtual 3D com inteligência artificial em preto e dourado"
              loading="lazy"
            />
          </div>
        </div>
      </section>
      <section className="discover">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{t("discoverEyebrow")}</p>
            <h2>{t("discoverTitle")}</h2>
          </div>
          <a href="/catalogo" className="text-link">
            {t("discoverAll")} <Icon name="arrow" width="17" height="17" />
          </a>
        </div>
        <div className="discovery-grid">
          {[
            {
              name: isEn ? "Your style, your way" : "Seu estilo, do seu jeito",
              category: isEn ? "FASHION & STYLE" : "MODA & ESTILO",
              image: "/images/3d-hero-fashion.jpg",
              href: "/moda",
            },
            {
              name: isEn ? "Signature in every detail" : "Sua essência em cada detalhe",
              category: isEn ? "FRAGRANCES" : "PERFUMARIA",
              image: "/images/3d-hero-perfume.jpg",
              href: "/perfumes",
            },
            {
              name: isEn ? "The finishing touch" : "O toque que faz a diferença",
              category: isEn ? "ACCESSORIES" : "ACESSÓRIOS",
              image: "/images/3d-hero-accessories.jpg",
              href: "/acessorios",
            },
          ].map((item) => (
            <a className="discovery-card" href={item.href} key={item.category}>
              <img src={item.image} alt="" loading="lazy" />
              <div>
                <small>{item.category}</small>
                <h3>{item.name}</h3>
                <span>
                  {t("discoverLink")} <Icon name="arrow" width="17" height="17" />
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
            {t("editorialTitleA")}
            <br />
            <em>{t("editorialTitleEm")}</em>
          </h2>
          <p>{t("editorialDesc")}</p>
          <a className="text-link" href="/catalogo">
            {t("editorialBtn")}{" "}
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
