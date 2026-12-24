"use client";

import { useEffect, useState } from "react";
import { AdminHeading } from "../../../components/admin/AdminUI";
import { useAdmin } from "../../../components/admin/AdminProvider";
import { Icon } from "../../../components/ui/Icon";

type MaintenanceState = {
  enabled: boolean;
  title: string;
  message: string;
};

export default function OperacoesPage() {
  const { token } = useAdmin();
  const [state, setState] = useState<MaintenanceState>({
    enabled: false,
    title: "Loja em manutenção programada",
    message:
      "Estamos atualizando nossa vitrine e novidades para você. Voltamos em instantes!",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    fetch("/api/platform-config")
      .then((r) => r.json())
      .then((body) => {
        if (body?.data?.maintenance) setState(body.data.maintenance);
      })
      .finally(() => setLoading(false));
  }, []);

  async function save(next: MaintenanceState) {
    setSaving(true);
    setFeedback("");
    try {
      const res = await fetch("/api/platform-config", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ maintenance: next }),
      });
      const body = await res.json();
      if (res.ok && body?.data?.maintenance) {
        setState(body.data.maintenance);
        setFeedback(
          body.data.maintenance.enabled
            ? "Modo manutenção ATIVADO. A vitrine pública está travada para clientes."
            : "Loja LIBERADA. Clientes podem navegar e comprar normalmente.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AdminHeading
        title="Manutenção & Controle da Plataforma"
        description="Trave a vitrine pública com 1 clique para manutenção, troca de preços ou atualizações sem perder acesso ao painel."
      />
      {loading ? (
        <p>Carregando status…</p>
      ) : (
        <section className="admin-panel" style={{ display: "grid", gap: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
              padding: 16,
              borderRadius: 10,
              border: `1px solid ${state.enabled ? "#dc2626" : "#16a34a"}`,
              background: state.enabled ? "#fef2f2" : "#f0fdf4",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Icon name={state.enabled ? "lock" : "check"} width="24" height="24" />
              <div>
                <strong>
                  {state.enabled
                    ? "Loja TRAVADA (Modo Manutenção ATIVO)"
                    : "Loja ABERTA ao público"}
                </strong>
                <p style={{ margin: "2px 0 0", fontSize: 13 }}>
                  {state.enabled
                    ? "Visitantes veem a tela de manutenção; seu painel /admin continua ativo."
                    : "Clientes podem navegar, usar o provador e comprar normalmente."}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="button primary"
              disabled={saving}
              onClick={() => void save({ ...state, enabled: !state.enabled })}
            >
              {saving
                ? "Aplicando…"
                : state.enabled
                  ? "Reabrir loja agora"
                  : "Travar loja para manutenção"}
            </button>
          </div>

          <label style={{ display: "grid", gap: 6 }}>
            <strong>Título exibido na tela de manutenção</strong>
            <input
              className="input"
              value={state.title}
              onChange={(e) => setState({ ...state, title: e.target.value })}
            />
          </label>
          <label style={{ display: "grid", gap: 6 }}>
            <strong>Mensagem aos clientes</strong>
            <textarea
              className="input"
              rows={3}
              value={state.message}
              onChange={(e) => setState({ ...state, message: e.target.value })}
            />
          </label>
          <div>
            <button
              type="button"
              className="button"
              disabled={saving}
              onClick={() => void save(state)}
            >
              Salvar mensagem
            </button>
          </div>
          {feedback && (
            <p role="status" style={{ fontWeight: 600 }}>
              {feedback}
            </p>
          )}
        </section>
      )}
    </>
  );
}
