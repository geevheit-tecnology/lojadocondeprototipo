"use client";
import Link from "next/link";
import { useAdminQuery } from "../../components/admin/AdminProvider";
import {
  AdminHeading,
  AdminState,
  EmptyState,
  Metric,
  StatusBadge,
} from "../../components/admin/AdminUI";
import { confirmed, date, money } from "../../components/admin/admin-utils";
import { ApiOrder, ApiProduct } from "../../lib/api";
export default function DashboardPage() {
  const catalog = useAdminQuery<ApiProduct[]>("/admin/products");
  const sales = useAdminQuery<ApiOrder[]>("/admin/orders");
  const products = catalog.data || [];
  const orders = sales.data || [];
  const paid = orders.filter(confirmed);
  const pending = orders.filter((o) => o.Status === "PENDING_PAYMENT");
  const low = products.flatMap((p) =>
    (p.Variants || []).filter((v) => v.Stock <= 3).map((v) => ({ p, v })),
  );
  return (
    <>
      <AdminHeading
        title="Visão geral"
        description="Um olhar para sua loja. O próximo passo está aqui."
        action={
          <Link className="button primary" href="/admin/produtos/novo">
            + Adicionar produto
          </Link>
        }
      />
      <AdminState
        loading={catalog.loading || sales.loading}
        error={catalog.error || sales.error}
        reload={() => {
          void catalog.reload();
          void sales.reload();
        }}
      />
      {catalog.data && sales.data && (
        <>
          <div className="admin-metrics">
            <Metric
              label="Receita confirmada"
              value={money(paid.reduce((n, o) => n + o.TotalCents, 0))}
              note="Pedidos pagos, em preparação, enviados e concluídos"
              icon="tag"
            />
            <Metric
              label="Pedidos pendentes"
              value={pending.length}
              note="Aguardando confirmação de pagamento"
              icon="box"
            />
            <Metric
              label="Produtos publicados"
              value={products.filter((p) => p.Status === "PUBLISHED").length}
              note={`${products.length} produtos no catálogo`}
              icon="bag"
            />
            <Metric
              label="Atenção ao estoque"
              value={low.length}
              note="Variações com até 3 unidades"
              icon="box"
            />
          </div>
          <p className="admin-data-note">
            Indicadores de vendas calculados sobre os últimos 200 pedidos
            disponíveis.
          </p>
          <div className="admin-two-columns">
            <section className="admin-panel">
              <div className="admin-section-title">
                <h2>Pedidos recentes</h2>
                <Link href="/admin/pedidos">Ver pedidos →</Link>
              </div>
              {!orders.length ? (
                <EmptyState
                  title="Seu próximo pedido começa na vitrine"
                  text="As compras recebidas aparecerão aqui para você acompanhar."
                  href="/"
                  label="Ver minha loja"
                />
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>Cliente</th>
                        <th>Status</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...orders]
                        .sort(
                          (a, b) =>
                            Date.parse(b.CreatedAt) - Date.parse(a.CreatedAt),
                        )
                        .slice(0, 6)
                        .map((o) => (
                          <tr key={o.ID}>
                            <td>
                              <Link href={`/admin/pedidos/${o.ID}`}>
                                <strong>{o.Number}</strong>
                                <small>{date(o.CreatedAt)}</small>
                              </Link>
                            </td>
                            <td>{o.CustomerName}</td>
                            <td>
                              <StatusBadge value={o.Status} />
                            </td>
                            <td>{money(o.TotalCents)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <section className="admin-panel">
              <div className="admin-section-title">
                <h2>Precisa da sua atenção</h2>
                <Link href="/admin/estoque">Ver estoque →</Link>
              </div>
              {!low.length ? (
                <EmptyState
                  title="Estoque em dia"
                  text="Nenhuma variação com estoque baixo no catálogo carregado."
                />
              ) : (
                <div className="admin-attention-list">
                  {low.slice(0, 6).map(({ p, v }) => (
                    <Link key={v.ID} href="/admin/estoque">
                      <span>
                        <strong>{p.Name}</strong>
                        <small>
                          {v.SKU} ·{" "}
                          {[v.Size, v.Color].filter(Boolean).join(" / ")}
                        </small>
                      </span>
                      <b className={v.Stock === 0 ? "admin-text-danger" : ""}>
                        {v.Stock} un.
                      </b>
                    </Link>
                  ))}
                </div>
              )}
              <Link className="admin-quick-link" href="/admin/produtos">
                Gerenciar catálogo <span>→</span>
              </Link>
              <Link className="admin-quick-link" href="/admin/relatorios">
                Consultar resultados <span>→</span>
              </Link>
            </section>
          </div>
        </>
      )}
    </>
  );
}
