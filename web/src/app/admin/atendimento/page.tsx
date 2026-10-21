"use client";
import { FormEvent, useState } from "react";
import {
  useAdmin,
  useAdminQuery,
} from "../../../components/admin/AdminProvider";
import {
  AdminHeading,
  AdminState,
  EmptyState,
  Metric,
} from "../../../components/admin/AdminUI";
type Automation = {
  available: boolean;
  database: boolean;
  enabled: boolean;
  daily_ai_limit: number;
  ai_requests_today?: number;
  replies_today?: number;
  ai_failures_today?: number;
  send_failures_today?: number;
  billing_note: string;
  inbox: {
    id: string;
    sender: string;
    body: string;
    status: string;
    reply: string;
  }[];
};
export default function SupportPage() {
  const resource = useAdminQuery<Automation>("/admin/automation");
  const { request } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const a = resource.data;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await request("/admin/automation", {
        method: "PATCH",
        body: JSON.stringify({
          enabled: f.get("enabled") === "on",
          daily_ai_limit: Number(f.get("limit")),
        }),
      });
      setMessage("Preferências de atendimento salvas.");
      await resource.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  async function resolve(id: string) {
    setBusy(true);
    setError("");
    try {
      await request(`/admin/automation/inbox/${encodeURIComponent(id)}`, {
        method: "PATCH",
      });
      await resource.reload();
      setMessage("Atendimento marcado como acompanhado.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível atualizar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <AdminHeading
        title="Atendimento"
        description="Acompanhe as conversas e controle a automação da loja."
      />
      <AdminState
        loading={resource.loading}
        error={resource.error || error}
        reload={resource.reload}
      />
      {message && (
        <p className="admin-success" role="status">
          {message}
        </p>
      )}
      {a && (
        <>
          <section className="admin-panel">
            <div className="admin-section-title">
              <h2>WhatsApp e assistente</h2>
              <span
                className={`admin-status ${a.enabled ? "status-published" : "status-draft"}`}
              >
                {a.enabled ? "Ativo" : "Pausado"}
              </span>
            </div>
            <p>
              {a.available
                ? "Integração configurada"
                : "Integração externa desativada para validação"}
              .{" "}
              {a.enabled
                ? "Atendimento automático ativo."
                : "Atendimento automático pausado."}
            </p>
            <form key={`${a.enabled}-${a.daily_ai_limit}`} onSubmit={save}>
              <label className="admin-checkbox">
                <input
                  name="enabled"
                  type="checkbox"
                  defaultChecked={a.enabled}
                  disabled={busy || !a.available}
                />
                Ativar respostas automáticas
              </label>
              <label>
                Limite diário de chamadas à IA
                <input
                  className="input"
                  type="number"
                  name="limit"
                  min="0"
                  max="1000"
                  defaultValue={a.daily_ai_limit}
                  disabled={busy || !a.database}
                />
              </label>
              <p>{a.billing_note}</p>
              <button className="button primary" disabled={busy || !a.database}>
                Salvar atendimento
              </button>
            </form>
          </section>
          <div className="admin-metrics">
            <Metric
              label="Chamadas de IA hoje"
              value={a.ai_requests_today || 0}
              note={`Limite diário: ${a.daily_ai_limit}`}
              icon="tag"
            />
            <Metric
              label="Respostas hoje"
              value={a.replies_today || 0}
              note="Respostas registradas pelo atendimento"
              icon="user"
            />
            <Metric
              label="Falhas hoje"
              value={(a.ai_failures_today || 0) + (a.send_failures_today || 0)}
              note="Falhas de IA e de envio"
              icon="box"
            />
          </div>
          <section className="admin-panel">
            <h2>Precisam de acompanhamento</h2>
            {!a.inbox?.length ? (
              <EmptyState
                title="Nenhum atendimento pendente"
                text="As conversas que precisarem de atenção aparecerão aqui."
              />
            ) : (
              a.inbox.map((item) => (
                <article className="admin-conversation" key={item.id}>
                  <strong>{item.sender}</strong>
                  <small>{item.status}</small>
                  <p>{item.body}</p>
                  {item.reply && <blockquote>{item.reply}</blockquote>}
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() => resolve(item.id)}
                  >
                    Marcar como acompanhado
                  </button>
                </article>
              ))
            )}
          </section>
        </>
      )}
    </>
  );
}
