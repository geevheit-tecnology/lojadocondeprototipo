"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { Icon } from "../ui/Icon";
import { AdminEnvironmentBanner } from "./SystemStatus";
import { useAdmin } from "./AdminProvider";
const areas = [
  { href: "/admin", label: "Visão geral", icon: "sparkles" },
  { href: "/admin/produtos", label: "Produtos", icon: "bag" },
  { href: "/admin/estoque", label: "Estoque", icon: "box" },
  { href: "/admin/pedidos", label: "Pedidos", icon: "tag" },
  { href: "/admin/propagandas", label: "Propagandas & QR", icon: "camera" },
  { href: "/admin/fretes", label: "Fretes", icon: "truck" },
  { href: "/admin/reclamacoes", label: "Reclamações", icon: "refresh" },
  { href: "/admin/clientes", label: "Clientes", icon: "user" },
  { href: "/admin/relatorios", label: "Relatórios", icon: "up" },
  { href: "/admin/atendimento", label: "Atendimento", icon: "heart" },
  { href: "/admin/operacoes", label: "Manutenção", icon: "lock" },
  { href: "/admin/configuracoes", label: "Configurações", icon: "shield" },
] as const;
export function AdminShell({ children }: { children: ReactNode }) {
  const { token, ready, logout, dirty } = useAdmin();
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const isLogin = pathname === "/admin/login";
  useEffect(() => {
    if (ready && !token && !isLogin) router.replace("/admin/login");
  }, [ready, token, isLogin, router]);
  useEffect(() => setMenu(false), [pathname]);
  if (isLogin) return <>{children}</>;
  if (!ready || !token)
    return (
      <div className="admin-boot" role="status">
        Abrindo a gestão da loja…
      </div>
    );
  function mayLeave() {
    return (
      !dirty ||
      window.confirm("Você tem alterações não salvas. Deseja sair desta tela?")
    );
  }
  return (
    <div className="admin-app">
      {menu && (
        <button
          className="admin-overlay"
          aria-label="Fechar menu"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`admin-sidebar ${menu ? "is-open" : ""}`}>
        <Link
          className="admin-brand"
          href="/admin"
          onClick={(e) => {
            if (!mayLeave()) e.preventDefault();
          }}
        >
          <img
            src="/images/logo-do-conde.jpeg"
            alt="Logo oficial da Loja do Conde"
          />
          <span>
            Loja do Conde<small>PAINEL DO LOJISTA</small>
          </span>
        </Link>
        <p className="admin-nav-label">GERENCIE SUA LOJA</p>
        <nav aria-label="Gestão da loja">
          {areas.map((area) => {
            const active =
              area.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(area.href);
            return (
              <Link
                key={area.href}
                href={area.href}
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  if (pathname !== area.href && !mayLeave()) e.preventDefault();
                }}
              >
                <Icon name={area.icon} width="19" height="19" />
                {area.label}
                {active && <span className="admin-active-dot" />}
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar-bottom">
          <a href="/" target="_blank" rel="noreferrer">
            <Icon name="arrow" width="17" height="17" /> Abrir minha loja
          </a>
          <small>Seu negócio, no seu controle.</small>
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div>
            <button
              className="admin-menu-toggle"
              aria-label="Abrir menu de gestão"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icon name="menu" />
            </button>
            <span>
              Central de gestão <small>Loja do Conde</small>
            </span>
          </div>
          <div>
            <a className="button" href="/" target="_blank" rel="noreferrer">
              Ver loja <Icon name="arrow" width="15" height="15" />
            </a>
            <span className="admin-avatar" aria-label="Dono da loja">
              DC
            </span>
            <button
              className="admin-signout"
              onClick={() => {
                if (mayLeave()) logout();
              }}
            >
              Sair
            </button>
          </div>
        </header>
        <main className="admin-content" id="gestao-conteudo">
          <AdminEnvironmentBanner />
          {children}
        </main>
        <footer className="admin-footer">Loja do Conde · Gestão da loja</footer>
      </div>
    </div>
  );
}
