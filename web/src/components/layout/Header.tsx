"use client";

import { useState } from "react";
import { useCart } from "../../context/CartContext";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Icon } from "../ui/Icon";
export function Header() {
  const { totalItems } = useCart();
  const { user } = useCustomerAuth();
  const { theme, lang, toggleTheme, setLang, t } = usePreferences();
  const [menu, setMenu] = useState(false);
  return (
    <header className="site-header">
      <div className="announcement">
        <span>{t("announcement")}</span>
        <div className="pref-controls">
          <div className="lang-switch" role="group" aria-label="Idioma / Language">
            <Icon name="globe" width="13" height="13" />
            <button
              type="button"
              className={lang === "pt-BR" ? "active" : ""}
              onClick={() => setLang("pt-BR")}
              aria-pressed={lang === "pt-BR"}
            >
              PT-BR
            </button>
            <span>|</span>
            <button
              type="button"
              className={lang === "en" ? "active" : ""}
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} width="13" height="13" />
            <span>{theme === "dark" ? t("lightMode") : t("darkMode")}</span>
          </button>
          <a href="/pedidos">
            {t("trackOrder")} <Icon name="arrow" width="13" height="13" />
          </a>
        </div>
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
        <form className="search-box" action="/catalogo">
          <input
            name="q"
            aria-label={t("searchPlaceholder")}
            placeholder={t("searchPlaceholder")}
          />
          <button type="submit" aria-label="Buscar">
            <Icon name="search" />
          </button>
        </form>
        <nav className="nav" aria-label="Navegação principal">
          <a href="/entrar" className="header-action">
            <Icon name="user" />
            <span>
              <small>{user ? t("myAccount") : t("helloVisitor")}</small>
              <strong>
                {user ? user.name.split(" ")[0] : t("signInRegister")}
              </strong>
            </span>
          </a>
          <a href="/pedidos" className="header-action">
            <Icon name="box" />
            <span>
              <small>{t("track")}</small>
              <strong>{t("myOrders")}</strong>
            </span>
          </a>
          <a
            href="/checkout"
            className="header-action cart-link"
            aria-label={`${t("cart")} (${totalItems})`}
          >
            <span className="cart-icon">
              <Icon name="bag" />
              <b>{totalItems}</b>
            </span>
            <span>
              <small>{t("yourPicks")}</small>
              <strong>{t("cart")}</strong>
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
            {t("departments")}
          </button>
          <a href="/catalogo">{t("allProducts")}</a>
          <a href="/moda">{t("fashion")}</a>
          <a href="/perfumes">{t("perfumes")}</a>
          <a href="/acessorios">{t("accessories")}</a>
          <a href="/tendencias">{t("trends")}</a>
          <a href="/ofertas" className="offers-link">
            <Icon name="tag" width="15" height="15" />
            {t("offers")}
          </a>
          <a href="/provador" className="tryon-nav-link">
            <Icon name="camera" width="14" height="14" />
            {t("virtualTryOn")}
          </a>
          <span className="pickup-label">
            <Icon name="pin" width="15" height="15" /> {t("pickupLabel")}
          </span>
        </nav>
      </div>
      {menu && (
        <div className="departments-menu">
          <a onClick={() => setMenu(false)} href="/catalogo">
            <Icon name="bag" /> Todo o catálogo <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/moda">
            <Icon name="shirt" /> Moda & estilo <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/perfumes">
            <Icon name="bottle" /> Perfumes <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/acessorios">
            <Icon name="gift" /> {t("accessories")} <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/tendencias">
            <Icon name="sparkles" /> {t("trends")} <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/ofertas">
            <Icon name="tag" /> {t("offers")} <Icon name="chevron" />
          </a>
          <a onClick={() => setMenu(false)} href="/provador">
            <Icon name="camera" /> {t("virtualTryOn")} <Icon name="chevron" />
          </a>
        </div>
      )}
    </header>
  );
}
