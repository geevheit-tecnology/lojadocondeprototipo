import { StoreLayout } from "../../components/layout/StoreLayout";
import { Icon } from "../../components/ui/Icon";

export const metadata = {
  title: "Política de Frete e Entrega | Loja do Conde",
  description:
    "Regras de retirada grátis na loja, estimativas de envio via Correios (PAC e SEDEX), prazos por região e disponibilidade.",
};

export default function PoliticaDeFretePage() {
  return (
    <StoreLayout>
      <div className="section-page">
        <nav className="section-breadcrumb" aria-label="Navegação">
          <a href="/">Início</a>
          <Icon name="chevron" width="13" height="13" />
          <span aria-current="page">Política de Frete</span>
        </nav>

        <section className="section-hero">
          <div>
            <span className="section-hero-kicker">ENTREGA & RETIRADA</span>
            <h1>Política de Frete e Disponibilidade</h1>
            <p>
              Transparência total sobre prazos, valores estimados via Correios e
              retirada grátis na Loja do Conde.
            </p>
          </div>
          <a href="/catalogo" className="tryon-nav-link">
            <Icon name="bag" width="15" height="15" />
            Continuar comprando
          </a>
        </section>

        <div className="policy-grid">
          <article className="policy-card">
            <Icon name="pin" width="22" height="22" />
            <h2>Retirada Grátis na Loja</h2>
            <p>
              Disponível para todos os pedidos sem nenhum custo adicional. Após
              a aprovação do pagamento, seu pedido fica separado em até{" "}
              <strong>1 dia útil</strong>. Para retirar, informe o número do
              pedido e apresente um documento com foto.
            </p>
          </article>

          <article className="policy-card">
            <Icon name="truck" width="22" height="22" />
            <h2>Envio via Correios (PAC & SEDEX)</h2>
            <p>
              No carrinho e na página de cada produto, você pode informar seu
              CEP para consultar disponibilidade regional e ver uma estimativa
              de valor e prazo para <strong>PAC</strong> (econômico) e{" "}
              <strong>SEDEX</strong> (expresso).
            </p>
          </article>

          <article className="policy-card">
            <Icon name="zap" width="22" height="22" />
            <h2>Frete Grátis Promocional</h2>
            <ul>
              <li>
                <strong>São Paulo e Sudeste:</strong> compras a partir de R$ 299
                (modalidade PAC).
              </li>
              <li>
                <strong>Região Sul:</strong> compras a partir de R$ 399 (PAC).
              </li>
              <li>
                <strong>Centro-Oeste:</strong> compras a partir de R$ 449 (PAC).
              </li>
              <li>
                <strong>Norte e Nordeste:</strong> compras a partir de R$ 549
                (PAC).
              </li>
            </ul>
          </article>

          <article className="policy-card">
            <Icon name="shield" width="22" height="22" />
            <h2>Prazos Estimados por Região</h2>
            <ul>
              <li>
                <strong>SP:</strong> PAC 3–5 dias úteis · SEDEX 1–2 dias úteis
              </li>
              <li>
                <strong>RJ, MG, ES:</strong> PAC 4–7 dias úteis · SEDEX 2–4 dias
                úteis
              </li>
              <li>
                <strong>Sul (PR, SC, RS):</strong> PAC 5–9 dias úteis · SEDEX
                2–5 dias úteis
              </li>
              <li>
                <strong>Centro-Oeste:</strong> PAC 5–11 dias úteis · SEDEX 2–6
                dias úteis
              </li>
              <li>
                <strong>Norte / Nordeste:</strong> PAC 8–14 dias úteis · SEDEX
                4–7 dias úteis
              </li>
            </ul>
          </article>
        </div>

        <section className="policy-note-box">
          <strong>Observações importantes</strong>
          <ul>
            <li>
              Os prazos começam a contar após a confirmação do pagamento pelo
              provedor.
            </li>
            <li>
              Os valores exibidos no site são estimativas baseadas no CEP
              informado e podem variar conforme peso, dimensões ou tabela
              vigente dos Correios.
            </li>
            <li>
              Em áreas com restrição de entrega domiciliar pelos Correios, o
              pedido pode ficar disponível para retirada na agência mais próxima
              ou na loja física.
            </li>
            <li>
              Dúvidas? Fale com o <strong>Assistente do Conde</strong> no canto
              inferior direito ou pelo WhatsApp da loja.
            </li>
          </ul>
        </section>
      </div>
    </StoreLayout>
  );
}
