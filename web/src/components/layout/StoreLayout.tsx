"use client";
import { ReactNode } from "react";
import { StoreAssistant } from "../support/StoreAssistant";
import { Header } from "./Header";
import { Icon } from "../ui/Icon";
export function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <Header />
      <StoreAssistant />
      <main className="page">{children}</main>
      <button
        className="back-top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        Voltar ao início <Icon name="up" width="16" height="16" />
      </button>
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-about">
            <a href="/" className="brand">
              <Icon name="crown" width="32" height="32" />
              <span>
                <small>LOJA DO</small>
                <strong>
                  CONDE<span>.</span>
                </strong>
              </span>
            </a>
            <p>
              Boas escolhas fazem parte de você.
              <br />
              Moda, perfumes e acessórios em um só lugar.
            </p>
          </div>
          <div>
            <h3>Explore a loja</h3>
            <a href="/#catalogo">Todos os produtos</a>
            <a href="/?ofertas=1#catalogo">Ofertas da loja</a>
            <a href="/?q=perfume#catalogo">Perfumes</a>
          </div>
          <div>
            <h3>Suas compras</h3>
            <a href="/checkout">Meu carrinho</a>
            <a href="/pedidos">Acompanhar pedido</a>
            <span>Retirada na loja</span>
          </div>
          <div className="footer-note">
            <Icon name="shield" />
            <h3>Uma experiência com cuidado</h3>
            <p>
              Escolha com tranquilidade e acompanhe cada etapa do seu pedido.
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Loja do Conde. Todos os direitos
            reservados.
          </span>
          <a href="/admin">
            Área do lojista <Icon name="arrow" width="14" height="14" />
          </a>
        </div>
      </footer>
    </div>
  );
}
