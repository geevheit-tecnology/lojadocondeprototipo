"use client";
import Link from "next/link";
import { useState } from "react";
import { useAdminQuery } from "../../../components/admin/AdminProvider";
import {
  AdminHeading,
  AdminState,
  EmptyState,
} from "../../../components/admin/AdminUI";
import {
  confirmed,
  date,
  downloadCSV,
  money,
} from "../../../components/admin/admin-utils";
import { ApiOrder } from "../../../lib/api";
export default function CustomersPage() {
  const resource = useAdminQuery<ApiOrder[]>("/admin/orders");
  const [query, setQuery] = useState("");
  const grouped = new Map<
    string,
    { name: string; email: string; phone: string; orders: ApiOrder[] }
  >();
  [...(resource.data || [])]
    .sort((a, b) => Date.parse(b.CreatedAt) - Date.parse(a.CreatedAt))
    .forEach((o) => {
      const email = o.CustomerEmail?.trim().toLowerCase() || "";
      const phone = o.CustomerPhone?.replace(/\D/g, "") || "";
      const key = email
        ? `email:${email}`
        : phone
          ? `phone:${phone}`
          : `order:${o.ID}`;
      const current = grouped.get(key) || {
        name: o.CustomerName,
        email: o.CustomerEmail || "",
        phone: o.CustomerPhone || "",
        orders: [],
      };
      current.orders.push(o);
      grouped.set(key, current);
    });
  const rows = [...grouped.values()].filter((c) =>
    `${c.name} ${c.email} ${c.phone}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  return (
    <>
      <AdminHeading
        title="Clientes"
        description="Conheça quem compra com você e consulte seu histórico de pedidos."
      />
      <AdminState
        loading={resource.loading}
        error={resource.error}
        reload={resource.reload}
      />
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            Buscar cliente
            <input
              className="input"
              value={query}
              placeholder="Nome, e-mail ou telefone"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button
            className="button"
            disabled={!rows.length}
            onClick={() =>
              downloadCSV(
                "clientes-conde.csv",
                ["Nome", "E-mail", "Telefone", "Pedidos", "Total confirmado"],
                rows.map((c) => [
                  c.name,
                  c.email,
                  c.phone,
                  c.orders.length,
                  (
                    c.orders
                      .filter(confirmed)
                      .reduce((n, o) => n + o.TotalCents, 0) / 100
                  ).toFixed(2),
                ]),
              )
            }
          >
            Exportar CSV
          </button>
        </div>
        <p className="admin-data-note">
          Compradores identificados por e-mail ou telefone nos últimos 200
          pedidos. Esta consulta não representa um cadastro independente de
          clientes.
        </p>
        {!resource.loading && !rows.length ? (
          <EmptyState
            title="Ainda não há clientes nesta seleção"
            text="Os compradores aparecerão aqui a partir dos pedidos recebidos na loja."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Contato</th>
                  <th>Pedidos</th>
                  <th>Total confirmado</th>
                  <th>Última compra</th>
                  <th>Histórico</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{c.name}</strong>
                    </td>
                    <td>
                      {c.email || "—"}
                      <small>{c.phone || "—"}</small>
                    </td>
                    <td>{c.orders.length}</td>
                    <td>
                      {money(
                        c.orders
                          .filter(confirmed)
                          .reduce((n, o) => n + o.TotalCents, 0),
                      )}
                    </td>
                    <td>{date(c.orders[0]?.CreatedAt)}</td>
                    <td>
                      <details className="admin-customer-history">
                        <summary>Ver pedidos</summary>
                        {c.orders.map((o) => (
                          <Link key={o.ID} href={`/admin/pedidos/${o.ID}`}>
                            {o.Number} · {money(o.TotalCents)}
                          </Link>
                        ))}
                      </details>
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
