"use client";
import { useState } from "react";
import { useAdminQuery } from "../../../components/admin/AdminProvider";
import {
  AdminHeading,
  AdminState,
  EmptyState,
  Metric,
} from "../../../components/admin/AdminUI";
import {
  confirmed,
  date,
  dayKey,
  downloadCSV,
  money,
} from "../../../components/admin/admin-utils";
import { ApiOrder } from "../../../lib/api";
export default function ReportsPage() {
  const resource = useAdminQuery<ApiOrder[]>("/admin/orders");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const rows = (resource.data || []).filter((o) => {
    const d = dayKey(o.CreatedAt);
    return (!from || d >= from) && (!to || d <= to);
  });
  const paid = rows.filter(confirmed);
  const total = paid.reduce((n, o) => n + o.TotalCents, 0);
  const pending = rows.filter((o) => o.Status === "PENDING_PAYMENT");
  const days = new Map<string, number>();
  paid.forEach((o) => {
    const d = dayKey(o.CreatedAt);
    if (d) days.set(d, (days.get(d) || 0) + o.TotalCents);
  });
  const daily = [...days].sort(([a], [b]) => a.localeCompare(b));
  const largest = Math.max(1, ...daily.map(([, v]) => v));
  return (
    <>
      <AdminHeading
        title="Relatórios de vendas"
        description="Veja seus resultados com base nos pedidos registrados na loja."
        action={
          <button
            className="button"
            disabled={!rows.length}
            onClick={() =>
              downloadCSV(
                "relatorio-vendas-conde.csv",
                [
                  "Pedido",
                  "Data",
                  "Cliente",
                  "Status",
                  "Valor",
                  "Receita confirmada",
                ],
                rows.map((o) => [
                  o.Number,
                  date(o.CreatedAt),
                  o.CustomerName,
                  o.Status,
                  (o.TotalCents / 100).toFixed(2),
                  confirmed(o) ? (o.TotalCents / 100).toFixed(2) : "0.00",
                ]),
              )
            }
          >
            Exportar relatório CSV
          </button>
        }
      />
      <AdminState
        loading={resource.loading}
        error={resource.error}
        reload={resource.reload}
      />
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label>
            Data inicial
            <input
              className="input"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Data final
            <input
              className="input"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button
            className="button"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            Limpar período
          </button>
        </div>
        <p className="admin-data-note">
          Recorte dos últimos 200 pedidos disponíveis, em horário de Brasília.
          Receita confirmada não inclui pedidos pendentes, cancelados ou
          reembolsados. Este relatório não é um extrato financeiro do provedor.
        </p>
      </section>
      <div className="admin-metrics">
        <Metric
          label="Receita confirmada"
          value={money(total)}
          note={`${paid.length} pedidos confirmados na seleção`}
          icon="tag"
        />
        <Metric
          label="Ticket médio confirmado"
          value={money(paid.length ? Math.round(total / paid.length) : 0)}
          note="Receita confirmada dividida pelos pedidos confirmados"
          icon="bag"
        />
        <Metric
          label="Aguardando pagamento"
          value={money(pending.reduce((n, o) => n + o.TotalCents, 0))}
          note={`${pending.length} pedidos pendentes`}
          icon="box"
        />
        <Metric
          label="Cancelados / reembolsados"
          value={
            rows.filter((o) => ["CANCELLED", "REFUNDED"].includes(o.Status))
              .length
          }
          note="Quantidade de pedidos na seleção"
          icon="box"
        />
      </div>
      <section className="admin-panel">
        <h2>Receita confirmada por dia</h2>
        {!daily.length ? (
          <EmptyState
            title="Sem receita confirmada neste período"
            text="Os pedidos com pagamento confirmado vão compor o gráfico de vendas."
          />
        ) : (
          <div className="admin-sales-chart">
            {daily.map(([day, value]) => (
              <div className="admin-chart-row" key={day}>
                <span>{day.split("-").reverse().join("/")}</span>
                <div>
                  <span
                    style={{
                      width: `${Math.max(1, (value / largest) * 100)}%`,
                    }}
                  />
                </div>
                <strong>{money(value)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
