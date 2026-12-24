"use client";

import { StoreLayout } from "../../components/layout/StoreLayout";
import { usePreferences } from "../../context/PreferencesContext";
import { Icon } from "../../components/ui/Icon";

export default function TrocasEReembolsoPage() {
  const { lang } = usePreferences();
  const isEn = lang === "en";

  return (
    <StoreLayout>
      <div className="section-page">
        <nav className="section-breadcrumb" aria-label="Navegação">
          <a href="/">{isEn ? "Home" : "Início"}</a>
          <Icon name="chevron" width="13" height="13" />
          <span aria-current="page">
            {isEn ? "Exchanges & Refunds" : "Trocas e Reembolso"}
          </span>
        </nav>

        <section className="section-hero">
          <div>
            <span className="section-hero-kicker">
              {isEn ? "CONSUMER PROTECTION" : "GARANTIA & TRANSPARÊNCIA"}
            </span>
            <h1>
              {isEn
                ? "Exchanges & Refund Policy"
                : "Política de Trocas e Reembolso"}
            </h1>
            <p>
              {isEn
                ? "Clear, fair rules for returns, size exchanges and refunds on Loja do Conde."
                : "Regras claras e transparentes para trocas de tamanho, devoluções e estornos na Loja do Conde."}
            </p>
          </div>
          <a href="/pedidos" className="tryon-nav-link">
            <Icon name="box" width="15" height="15" />
            {isEn ? "My orders" : "Meus pedidos"}
          </a>
        </section>

        <div className="policy-grid">
          <article className="policy-card">
            <Icon name="refresh" width="22" height="22" />
            <h2>
              {isEn
                ? "7-Day Return Window"
                : "Direito de Arrependimento (7 dias)"}
            </h2>
            <p>
              {isEn
                ? "Under Brazilian Consumer Law (CDC Art. 49), online purchases can be returned within 7 calendar days of receipt, with original tags attached and no signs of use."
                : "Conforme o Código de Defesa do Consumidor (Art. 49), compras online podem ser devolvidas em até 7 dias corridos após o recebimento, com etiqueta intacta e sem sinais de uso."}
            </p>
          </article>

          <article className="policy-card">
            <Icon name="shirt" width="22" height="22" />
            <h2>
              {isEn ? "Size & Color Exchanges" : "Troca de Tamanho ou Cor"}
            </h2>
            <p>
              {isEn
                ? "You may request an exchange within 30 days. Free in-store exchange is available upon presenting your order number and product in original condition."
                : "Solicite a troca em até 30 dias. A troca na loja física é gratuita mediante apresentação do número do pedido e produto sem uso."}
            </p>
          </article>

          <article className="policy-card">
            <Icon name="shield" width="22" height="22" />
            <h2>{isEn ? "Refund Timelines" : "Prazos de Reembolso"}</h2>
            <ul>
              <li>
                <strong>PIX:</strong>{" "}
                {isEn
                  ? "up to 3 business days after item inspection."
                  : "até 3 dias úteis após a conferência da peça."}
              </li>
              <li>
                <strong>{isEn ? "Credit Card:" : "Cartão de Crédito:"}</strong>{" "}
                {isEn
                  ? "refund requested to the issuer within 5 business days (appears in 1–2 billing cycles)."
                  : "solicitação de estorno em até 5 dias úteis (pode constar em até 2 faturas)."}
              </li>
            </ul>
          </article>

          <article className="policy-card">
            <Icon name="lock" width="22" height="22" />
            <h2>{isEn ? "Hygiene Exceptions" : "Exceções de Higiene"}</h2>
            <p>
              {isEn
                ? "For health and hygiene reasons, unsealed perfumes and intimate apparel are only eligible for return in case of manufacturing defects."
                : "Por segurança e higiene, perfumes com lacre violado e peças íntimas só podem ser trocados ou reembolsados em caso de defeito de fabricação."}
            </p>
          </article>
        </div>

        <section className="policy-note-box">
          <strong>
            {isEn ? "How to request an exchange or refund" : "Como solicitar troca ou reembolso"}
          </strong>
          <ul>
            <li>
              {isEn
                ? "Open 'My orders' and note your order number (e.g., LC-100)."
                : "Acesse 'Meus pedidos' e tenha em mãos o número do pedido (ex.: LC-100)."}
            </li>
            <li>
              {isEn
                ? "Contact our team via the Conde Assistant (bottom-right crown icon) or store WhatsApp."
                : "Fale com nossa equipe pelo Assistente do Conde (ícone de coroa no canto inferior direito) ou WhatsApp da loja."}
            </li>
            <li>
              {isEn
                ? "Keep the item unused, with original tags, packaging and purchase receipt."
                : "Mantenha a peça sem uso, com etiquetas, embalagem original e recibo da compra."}
            </li>
          </ul>
        </section>
      </div>
    </StoreLayout>
  );
}
