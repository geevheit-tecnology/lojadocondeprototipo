"use client";

import { useEffect, useState } from "react";
import { AdminHeading } from "../../../components/admin/AdminUI";
import { useAdmin } from "../../../components/admin/AdminProvider";

type ClaimStatus = "aberto" | "em_analise" | "resolvido" | "reembolsado";

type SupportClaim = {
  id: string;
  protocol: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  type: "troca" | "reembolso" | "reclamacao";
  reason: string;
  status: ClaimStatus;
  createdAt: string;
};

const STATUS_LABEL: Record<ClaimStatus, string> = {
  aberto: "Aberto",
  em_analise: "Em análise",
  resolvido: "Resolvido",
  reembolsado: "Reembolsado",
};

export default function AdminReclamacoesPage() {
  const { token } = useAdmin();
  const [claims, setClaims] = useState<SupportClaim[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const [orderNumber, setOrderNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [type, setType] = useState<"troca" | "reembolso" | "reclamacao">("troca");
  const [reason, setReason] = useState("");

  async function load() {
    const res = await fetch("/api/platform-config", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const body = await res.json();
    if (body?.data?.claims) setClaims(body.data.claims);
  }

  useEffect(() => {
    if (token) void load();
  }, [token]);

  async function createClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/platform-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: "create_claim",
          orderNumber,
          customerName,
          type,
          reason,
        }),
      });
      setOrderNumber("");
      setCustomerName("");
      setReason("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(id: string, status: ClaimStatus) {
    setBusy(true);
    try {
      await fetch("/api/platform-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "update_claim_status", id, status }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  const visible = claims.filter((c) => !filter || c.status === filter);

  return (
    <>
      <AdminHeading
        title="Central de Reclamações, Trocas e Reembolsos"
        description="Gerencie protocolos de pós-venda, acompanhe status e resolva solicitações com poucos cliques."
      />

      <form
        className="admin-panel"
        onSubmit={createClaim}
        style={{ display: "grid", gap: 12, marginBottom: 20 }}
      >
        <h3 style={{ margin: 0 }}>Registrar novo protocolo</h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 10,
          }}
        >
          <input
            className="input"
            placeholder="Nº do pedido (ex.: LC-100)"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
          />
          <input
            className="input"
            placeholder="Nome do cliente"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <select
            className="input"
            value={type}
            onChange={(e) =>
              setType(e.target.value as "troca" | "reembolso" | "reclamacao")
            }
          >
            <option value="troca">Troca</option>
            <option value="reembolso">Reembolso</option>
            <option value="reclamacao">Reclamação</option>
          </select>
        </div>
        <textarea
          className="input"
          rows={2}
          required
          placeholder="Descreva o motivo da solicitação"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div>
          <button className="button primary" type="submit" disabled={busy}>
            Abrir protocolo
          </button>
        </div>
      </form>

      <section className="admin-panel" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`button ${!filter ? "primary" : ""}`}
            onClick={() => setFilter("")}
          >
            Todos ({claims.length})
          </button>
          {(Object.keys(STATUS_LABEL) as ClaimStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              className={`button ${filter === st ? "primary" : ""}`}
              onClick={() => setFilter(st)}
            >
              {STATUS_LABEL[st]} ({claims.filter((c) => c.status === st).length})
            </button>
          ))}
        </div>

        {!visible.length ? (
          <p>Nenhum protocolo encontrado para este filtro.</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {visible.map((c) => (
              <article
                key={c.id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  padding: 14,
                  display: "grid",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <strong>
                    {c.protocol} · {c.type.toUpperCase()} · Pedido {c.orderNumber}
                  </strong>
                  <span>{STATUS_LABEL[c.status]}</span>
                </div>
                <small>Cliente: {c.customerName}</small>
                <p style={{ margin: 0 }}>{c.reason}</p>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(Object.keys(STATUS_LABEL) as ClaimStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="button"
                      disabled={busy || c.status === st}
                      onClick={() => void updateStatus(c.id, st)}
                    >
                      Marcar: {STATUS_LABEL[st]}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
