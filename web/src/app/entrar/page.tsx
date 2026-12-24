"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StoreLayout } from "../../components/layout/StoreLayout";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import { Icon } from "../../components/ui/Icon";

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function EntrarPage() {
  const { user, signInWithEmail, registerWithEmail, signInWithGoogle, signOut } =
    useCustomerAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [nextUrl, setNextUrl] = useState("/checkout");
  const [error, setError] = useState("");
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("next");
    if (param && param.startsWith("/")) {
      setNextUrl(param);
    }
  }, []);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    if (mode === "register") {
      const res = registerWithEmail({
        name: String(data.get("name") || ""),
        email: String(data.get("email") || ""),
        phone: String(data.get("phone") || ""),
        password: String(data.get("password") || ""),
      });
      if (!res.ok) {
        setError(res.error || "Não foi possível criar a conta.");
        return;
      }
      router.push(nextUrl);
      return;
    }

    const res = signInWithEmail(
      String(data.get("email") || ""),
      String(data.get("password") || ""),
    );
    if (!res.ok) {
      setError(res.error || "Não foi possível entrar.");
      return;
    }
    router.push(nextUrl);
  }

  function handleGoogleConfirm(e: FormEvent) {
    e.preventDefault();
    const res = signInWithGoogle(googleEmail, googleName);
    if (res.ok) {
      setShowGoogleModal(false);
      router.push(nextUrl);
    }
  }

  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  return (
    <StoreLayout>
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand-head">
            <span className="brand-symbol">
              <Icon name="crown" width="24" height="24" />
            </span>
            <div>
              <h1>{user ? "Minha conta" : mode === "register" ? "Criar conta" : "Entrar na loja"}</h1>
              <p>
                {user
                  ? `Conectado via ${user.provider === "google" ? "Google" : "E-mail"}`
                  : "Cadastre-se para finalizar sua compra, acompanhar pedidos e salvar seu atendimento."}
              </p>
            </div>
          </div>

          {user ? (
            <div className="auth-signed-in">
              <p>
                <strong>{user.name}</strong>
                <br />
                <span>{user.email}</span>
              </p>
              <div className="auth-actions-row">
                <a href="/checkout" className="button hero-button">
                  Ir para o carrinho <Icon name="arrow" width="16" height="16" />
                </a>
                <a href="/pedidos" className="button">
                  Meus pedidos
                </a>
                <button type="button" className="button" onClick={signOut}>
                  Sair
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="google-auth-btn"
                onClick={() => setShowGoogleModal(true)}
              >
                <GoogleLogo />
                Continuar com Google
              </button>

              {showGoogleModal && (
                <form className="google-quick-form" onSubmit={handleGoogleConfirm}>
                  <strong>
                    {googleConfigured
                      ? "Entrar com sua conta Google"
                      : "Acesso rápido Google (modo demonstração local)"}
                  </strong>
                  <small>
                    Configure `NEXT_PUBLIC_GOOGLE_CLIENT_ID` em produção para
                    OAuth oficial do Google.
                  </small>
                  <input
                    className="input"
                    type="text"
                    required
                    placeholder="Seu nome"
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                  />
                  <input
                    className="input"
                    type="email"
                    required
                    placeholder="seuemail@gmail.com"
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                  />
                  <div className="auth-actions-row">
                    <button type="submit" className="button hero-button">
                      Confirmar com Google
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setShowGoogleModal(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              <div className="auth-divider">
                <span>ou com e-mail</span>
              </div>

              <div className="auth-tabs">
                <button
                  type="button"
                  className={mode === "register" ? "active" : ""}
                  onClick={() => {
                    setMode("register");
                    setError("");
                  }}
                >
                  Cadastrar
                </button>
                <button
                  type="button"
                  className={mode === "login" ? "active" : ""}
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                >
                  Já tenho conta
                </button>
              </div>

              {error && (
                <p className="shipping-calc-error" role="alert">
                  {error}
                </p>
              )}

              <form className="auth-form" onSubmit={handleSubmit}>
                {mode === "register" && (
                  <>
                    <label>
                      Nome completo
                      <input
                        className="input"
                        name="name"
                        autoComplete="name"
                        required
                        placeholder="Seu nome"
                      />
                    </label>
                    <label>
                      WhatsApp / Telefone (opcional)
                      <input
                        className="input"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="(11) 99999-9999"
                      />
                    </label>
                  </>
                )}
                <label>
                  E-mail
                  <input
                    className="input"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="voce@email.com"
                  />
                </label>
                <label>
                  Senha
                  <input
                    className="input"
                    name="password"
                    type="password"
                    autoComplete={
                      mode === "register" ? "new-password" : "current-password"
                    }
                    required
                    minLength={6}
                    placeholder="Mínimo 6 caracteres"
                  />
                </label>
                <button type="submit" className="button hero-button auth-submit">
                  {mode === "register" ? "Criar conta e continuar" : "Entrar"}
                  <Icon name="arrow" width="16" height="16" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </StoreLayout>
  );
}
