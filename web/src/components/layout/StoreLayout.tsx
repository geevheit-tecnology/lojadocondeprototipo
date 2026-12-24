"use client";
import { ReactNode, useEffect, useState } from "react";
import { StoreAssistant } from "../support/StoreAssistant";
import { usePreferences } from "../../context/PreferencesContext";
import { Header } from "./Header";
import { Icon } from "../ui/Icon";

type MaintenanceBanner = {
  enabled: boolean;
  title: string;
  message: string;
};

export function StoreLayout({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const [maintenance, setMaintenance] = useState<MaintenanceBanner | null>(null);

  useEffect(() => {
    fetch("/api/platform-config", { cache: "no-store" })
      .then((r) => r.json())
      .then((body) => {
        if (body?.data?.maintenance?.enabled) {
          setMaintenance(body.data.maintenance as MaintenanceBanner);
        } else {
          setMaintenance(null);
        }
      })
      .catch(() => {});
  }, []);

  if (maintenance?.enabled) {
    return (
      <div
        className="shell"
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg, #0c0c10 0%, #1d1a12 100%)",
          color: "#f8f5ec",
          padding: 24,
          textAlign: "center",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            border: "1px solid rgba(212, 175, 55, 0.55)",
            borderRadius: 14,
            padding: 36,
            background: "rgba(12, 12, 16, 0.85)",
            display: "grid",
            gap: 14,
            justifyItems: "center",
          }}
        >
          <span className="brand-symbol">
            <Icon name="crown" width="28" height="28" />
          </span>
          <h1 style={{ margin: 0, color: "#ebd07a" }}>{maintenance.title}</h1>
          <p style={{ margin: 0, color: "#d6d3ca", lineHeight: 1.55 }}>
            {maintenance.message}
          </p>
        </div>
      </div>
    );
  }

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
            <p>{t("footerAbout")}</p>
          </div>
          <div>
            <h3>{t("footerExplore")}</h3>
            <a href="/catalogo">{t("allProducts")}</a>
            <a href="/moda">{t("fashion")}</a>
            <a href="/ofertas">{t("offers")}</a>
            <a href="/perfumes">{t("perfumes")}</a>
            <a href="/acessorios">{t("accessories")}</a>
            <a href="/tendencias">{t("trends")}</a>
            <a href="/provador">{t("virtualTryOn")}</a>
          </div>
          <div>
            <h3>{t("footerPurchases")}</h3>
            <a href="/entrar">{t("footerSignIn")}</a>
            <a href="/checkout">{t("cart")}</a>
            <a href="/pedidos">{t("myOrders")}</a>
            <a href="/politica-de-frete">{t("footerPolicy")}</a>
            <a href="/trocas-e-reembolso">{t("returnsPolicy")}</a>
            <span>{t("footerPickup")}</span>
          </div>
          <div className="footer-note">
            <Icon name="shield" />
            <h3>{t("footerCareTitle")}</h3>
            <p>{t("footerCareText")}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Loja do Conde. {t("copyright")}
          </span>
          <a href="/trocas-e-reembolso">
            {t("returnsPolicy")}
          </a>
        </div>
      </footer>
    </div>
  );
}
