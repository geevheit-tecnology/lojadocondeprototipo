"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdmin } from "../../../components/admin/AdminProvider";
import { Icon } from "../../../components/ui/Icon";
export default function LoginPage() {
  const { login, token, ready } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (ready && token) router.replace("/admin");
  }, [ready, token, router]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await login(String(f.get("email")), String(f.get("password")));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="admin-login">
      <div className="admin-login-intro">
        <img
          src="/images/logo-do-conde.jpeg"
          alt="Logo oficial da Loja do Conde"
        />
        <p>LOJA DO CONDE · GESTÃO</p>
        <h1>
          Sua loja.
          <br />
          Seu próximo passo.
        </h1>
        <p>
          Produtos, estoque, pedidos e clientes.
          <br />
          Tudo organizado para você cuidar do seu negócio.
        </p>
        <a href="/">
          Voltar para a loja <Icon name="arrow" width="16" height="16" />
        </a>
      </div>
      <div className="admin-login-form">
        <span className="admin-login-symbol">
          <Icon name="shield" width="28" height="28" />
        </span>
        <h2>Bem-vindo de volta</h2>
        <p>Entre com a conta do dono para gerenciar a loja.</p>
        {error && (
          <p className="admin-alert" role="alert">
            {error}
          </p>
        )}
        <form onSubmit={submit}>
          <label>
            E-mail
            <input
              className="input"
              type="email"
              name="email"
              autoComplete="username"
              required
              autoFocus
            />
          </label>
          <label>
            Senha
            <input
              className="input"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button className="button primary" disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
            <Icon name="arrow" width="17" height="17" />
          </button>
        </form>
        <small>Acesso exclusivo à administração da Loja do Conde.</small>
      </div>
    </main>
  );
}
