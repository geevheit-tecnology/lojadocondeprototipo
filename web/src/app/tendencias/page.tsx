"use client";

import { StoreLayout } from "../../components/layout/StoreLayout";
import { usePreferences } from "../../context/PreferencesContext";
import { Icon } from "../../components/ui/Icon";

const TIPS = [
  {
    key: "tailoring",
    image: "/images/3d-hero-fashion.jpg",
    tagPt: "TENDÊNCIA 2026",
    tagEn: "2026 TREND",
    titlePt: "Alfaiataria preta com pontos de luz",
    titleEn: "Black tailoring with golden accents",
    textPt:
      "Blazers estruturados em preto fosco combinados com camisa de linho branco e acessórios dourados discretos funcionam tanto no trabalho quanto em eventos noturnos.",
    textEn:
      "Structured matte black blazers paired with crisp white linen shirts and subtle gold accents transition effortlessly from office to evening events.",
    href: "/moda",
    ctaPt: "Ver roupas",
    ctaEn: "Shop fashion",
  },
  {
    key: "scent",
    image: "/images/3d-hero-perfume.jpg",
    tagPt: "ASSINATURA",
    tagEn: "SIGNATURE",
    titlePt: "Como escolher o perfume para cada ocasião",
    titleEn: "How to choose a fragrance for any occasion",
    textPt:
      "Para o dia, prefira notas cítricas e amadeiradas leves. Para a noite e clima ameno, fragrâncias intensas com oud, âmbar e especiarias garantem maior fixação.",
    textEn:
      "For daytime, pick light citrus and woody notes. For evening or cooler weather, intense scents with oud, amber and spices deliver lasting presence.",
    href: "/perfumes",
    ctaPt: "Ver perfumes",
    ctaEn: "Shop perfumes",
  },
  {
    key: "details",
    image: "/images/3d-hero-accessories.jpg",
    tagPt: "DICA DE ESTILO",
    tagEn: "STYLE TIP",
    titlePt: "Acessórios que transformam looks básicos",
    titleEn: "Accessories that elevate minimal outfits",
    textPt:
      "Uma bolsa estruturada preta com ferragens douradas e óculos retrô bem proporcionados ao rosto elevam instantaneamente camiseta básica e calça reta.",
    textEn:
      "A structured black handbag with gold hardware and well-proportioned retro sunglasses instantly elevate a simple tee and straight-leg trousers.",
    href: "/acessorios",
    ctaPt: "Ver acessórios",
    ctaEn: "Shop accessories",
  },
  {
    key: "tryon",
    image: "/images/3d-virtual-tryon.jpg",
    tagPt: "TECNOLOGIA",
    tagEn: "TECHNOLOGY",
    titlePt: "Teste a peça antes de comprar no Provador IA",
    titleEn: "Preview outfits before buying with AI Try-On",
    textPt:
      "Na dúvida sobre cor ou modelagem? Use uma foto com boa iluminação frontal no Provador Virtual IA para visualizar o caimento em poucos segundos.",
    textEn:
      "Unsure about color or silhouette? Upload a well-lit front photo in the AI Virtual Try-On to preview how the piece looks in seconds.",
    href: "/provador",
    ctaPt: "Abrir Provador IA",
    ctaEn: "Open AI Try-On",
  },
];

export default function TendenciasPage() {
  const { lang } = usePreferences();
  const isEn = lang === "en";

  return (
    <StoreLayout>
      <div className="section-page">
        <nav className="section-breadcrumb" aria-label="Navegação">
          <a href="/">{isEn ? "Home" : "Início"}</a>
          <Icon name="chevron" width="13" height="13" />
          <span aria-current="page">
            {isEn ? "Style Tips & Trends" : "Dicas & Tendências"}
          </span>
        </nav>

        <section className="section-hero">
          <div>
            <span className="section-hero-kicker">
              {isEn ? "STYLE GUIDE" : "GUIA DE ESTILO"}
            </span>
            <h1>
              {isEn
                ? "Outfit Tips & Trends"
                : "Dicas de Roupas & Tendências"}
            </h1>
            <p>
              {isEn
                ? "Practical styling ideas, seasonal color palettes and signature details curated by Loja do Conde."
                : "Inspirações práticas, combinações preto & dourado e tendências selecionadas pela Loja do Conde."}
            </p>
          </div>
          <a href="/provador" className="tryon-nav-link">
            <Icon name="camera" width="15" height="15" />
            {isEn ? "Try on with AI" : "Testar no Provador IA"}
          </a>
        </section>

        <div className="trends-grid">
          {TIPS.map((tip) => (
            <article className="trend-card" key={tip.key}>
              <div className="trend-media">
                <img src={tip.image} alt={isEn ? tip.titleEn : tip.titlePt} loading="lazy" />
                <span className="trend-tag">{isEn ? tip.tagEn : tip.tagPt}</span>
              </div>
              <div className="trend-body">
                <h2>{isEn ? tip.titleEn : tip.titlePt}</h2>
                <p>{isEn ? tip.textEn : tip.textPt}</p>
                <a href={tip.href} className="tryon-card-btn">
                  {isEn ? tip.ctaEn : tip.ctaPt}
                  <Icon name="arrow" width="14" height="14" />
                </a>
              </div>
            </article>
          ))}
        </div>

        <section className="policy-note-box">
          <strong>
            {isEn ? "Golden rule of the season" : "Regra de ouro da estação"}
          </strong>
          <ul>
            <li>
              {isEn
                ? "Combine up to 3 neutral shades (black, off-white, sand) and add one metallic gold accent."
                : "Combine até 3 tons neutros (preto, off-white, areia) e destaque apenas um ponto metálico em dourado."}
            </li>
            <li>
              {isEn
                ? "Prioritize breathable fabrics like linen and pima cotton for everyday comfort."
                : "Priorize tecidos respiráveis como linho e algodão pima para elegância sem abrir mão do conforto."}
            </li>
            <li>
              {isEn
                ? "Unsure about fit? Check the product page and try it in our Virtual Fitting Room."
                : "Ficou em dúvida no caimento? Experimente a peça no Provador Virtual antes de finalizar o pedido."}
            </li>
          </ul>
        </section>
      </div>
    </StoreLayout>
  );
}
