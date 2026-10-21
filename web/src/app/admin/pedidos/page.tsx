"use client";
import Link from "next/link";
import { useState } from "react";
import { useAdminQuery } from "../../../components/admin/AdminProvider";
import {
  AdminHeading,
  AdminState,
  EmptyState,
  StatusBadge,
} from "../../../components/admin/AdminUI";
import {
  date,
  downloadCSV,
  money,
} from "../../../components/admin/admin-utils";
import { ApiOrder } from "../../../lib/api";
export default function OrdersPage() {
  const resource = useAdminQuery<ApiOrder[]>("/admin/orders");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const rows = (resource.data || [])
    .filter(
      (o) =>
        (!status || o.Status === status) &&
        `${o.Number} ${o.CustomerName} ${o.CustomerEmail || ""}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.trim().toLocaleLowerCase("pt-BR")),
    )
    .sort((a, b) => Date.parse(b.CreatedAt) - Date.parse(a.CreatedAt));
  return (
    <>
      <AdminHeading
        title="Pedidos"
        description="Da compra à retirada: acompanhe cada etapa do atendimento."
        action={
          <button
            className="button"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            Atualizar pedidos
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
          <label className="admin-search">
            Buscar pedido
            <input
              className="input"
              value={query}
              placeholder="Número, cliente ou e-mail"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Status
            <select
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Todos os pedidos</option>
              <option value="PENDING_PAYMENT">Aguardando pagamento</option>
              <option value="PAID">Pago</option>
              <option value="PROCESSING">Em preparação</option>
              <option value="SHIPPED">Enviado</option>
              <option value="DELIVERED">Concluído</option>
              <option value="CANCELLED">Cancelado</option>
              <option value="REFUNDED">Reembolsado</option>
            </select>
          </label>
          <button
            className="button"
            disabled={!rows.length}
            onClick={() =>
              downloadCSV(
                "pedidos-conde.csv",
                ["Pedido", "Data", "Cliente", "Status", "Total"],
                rows.map((o) => [
                  o.Number,
                  date(o.CreatedAt),
                  o.CustomerName,
                  o.Status,
                  (o.TotalCents / 100).toFixed(2),
                ]),
              )
            }
          >
            Exportar CSV
          </button>
        </div>
        <p className="admin-data-note">
          Últimos 200 pedidos disponíveis. {rows.length} nesta seleção.
        </p>
        {!resource.loading && !rows.length ? (
          <EmptyState
            title="Nenhum pedido nesta seleção"
            text="Os pedidos recebidos pela loja aparecerão aqui. Altere os filtros para consultar outros status."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Data</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.ID}>
                    <td>
                      <Link href={`/admin/pedidos/${o.ID}`}>
                        <strong>{o.Number}</strong>
                      </Link>
                      {o.PaymentReview && (
                        <small className="admin-text-danger">
                          Pagamento em revisão
                        </small>
                      )}
                    </td>
                    <td>
                      {o.CustomerName}
                      <small>{o.CustomerEmail}</small>
                    </td>
                    <td>{date(o.CreatedAt)}</td>
                    <td>
                      <StatusBadge value={o.Status} />
                    </td>
                    <td>{money(o.TotalCents)}</td>
                    <td>
                      <Link className="button" href={`/admin/pedidos/${o.ID}`}>
                        Ver pedido
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
