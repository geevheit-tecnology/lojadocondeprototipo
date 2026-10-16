"use client";

import { useState } from "react";
import { useCart } from "../../context/CartContext";
import { Icon } from "../ui/Icon";
export function Header() {
  const { totalItems } = useCart();
  const [menu, setMenu] = useState(false);
  return (
    <header className="site-header">
      <div className="announcement">
        <span>Seu estilo. Suas escolhas. Sua loja.</span>
        <a href="/pedidos">
          Acompanhe seu pedido <Icon name="arrow" width="13" height="13" />
        </a>
      </div>
      <div className="topbar">
        <a href="/" className="brand" aria-label="Loja do Conde, início">
          <span className="brand-symbol">
            <Icon name="crown" width="32" height="32" />
          </span>
          <span>
            <small>LOJA DO</small>
            <strong>
              CONDE<span>.</span>
            </strong>
          </span>
        </a>
        <form className="search-box" action="/">
          <input
            name="q"
            aria-label="Buscar produtos"
            placeholder="O que você procura hoje?"
          />
          <button type="submit" aria-label="Buscar">
            <Icon name="search" />
          </button>
        </form>
        <nav className="nav" aria-label="Navegação principal">
          <a href="/pedidos" className="header-action">
            <Icon name="box" />
            <span>
              <small>Olá, boas compras</small>
              <strong>Meus pedidos</strong>
            </span>
          </a>
          <a
            href="/checkout"
            className="header-action cart-link"
            aria-label={`Carrinho (${totalItems})`}
          >
            <span className="cart-icon">
              <Icon name="bag" />
              <b>{totalItems}</b>
            </span>
            <span>
              <small>Suas escolhas</small>
              <strong>Carrinho</strong>
            </span>
          </a>
        </nav>
      </div>
      <div className="nav-wrap">
        <nav className="category-bar" aria-label="Categorias">
          <button
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            className="departments-button"
          >
            <Icon name={menu ? "close" : "menu"} width="19" height="19" />{" "}
            Departamentos
          </button>
          <a href="/#catalogo">Todos os produtos</a>
          <a href="/?q=camisa#catalogo">Moda & estilo</a>
          <a href="/?q=perfume#catalogo">Perfumes</a>
          <a href="/?q=acessório#catalogo">Acessórios</a>
          <a href="/?ofertas=1#catalogo" className="offers-link">
            <Icon name="tag" width="15" height="15" />
            Ofertas
          </a>
          <span className="pickup-label">
            <Icon name="pin" width="15" height="15" /> Compre online, retire na
            loja
          </span>
        </nav>
      </div>
      {menu && (
        <div className="departments-menu">
          <a onClick={() => setMenu(false)} href="/#catalogo">
            <Icon name="bag" /> Todo o catálogo <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/?q=camisa#catalogo">
            <Icon name="shirt" /> Roupas <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/?q=perfume#catalogo">
            <Icon name="bottle" /> Perfumes <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/?ofertas=1#catalogo">
            <Icon name="tag" /> Ofertas <Icon name="chevron" />
          </a>
        </div>
      )}
    </header>
  );
}
