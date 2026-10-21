"use client";
import Link from "next/link";
import { useState } from "react";
import { ApiOrder } from "../../lib/api";
import { ReceiptActions } from "../receipts/ReceiptActions";
import { useAdmin, useAdminQuery } from "./AdminProvider";
import { AdminHeading, AdminState, StatusBadge } from "./AdminUI";
import { date, money } from "./admin-utils";
const transitions: Record<string, { value: string; label: string }[]> = {
  PAID: [{ value: "PROCESSING", label: "Iniciar preparação" }],
  PROCESSING: [
    { value: "SHIPPED", label: "Marcar como enviado" },
    { value: "CANCELLED", label: "Cancelar pedido" },
  ],
  SHIPPED: [{ value: "DELIVERED", label: "Concluir pedido" }],
  PENDING_PAYMENT: [{ value: "CANCELLED", label: "Cancelar pedido" }],
};
export function OrderDetails({ id }: { id: string }) {
  const { token, request } = useAdmin();
  const resource = useAdminQuery<ApiOrder>(`/orders/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const order = resource.data;
  async function update(value: string) {
    if (!order || busy) return;
    if (
      value === "CANCELLED" &&
      !window.confirm(
        `Cancelar o pedido ${order.Number}? Confirme as condições do pagamento antes de prosseguir.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await request(`/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ Status: value }),
      });
      setMessage("Pedido atualizado com sucesso.");
      await resource.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível atualizar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <AdminHeading
        title={order ? `Pedido ${order.Number}` : "Detalhes do pedido"}
        description={
          order
            ? `Recebido em ${date(order.CreatedAt)}`
            : "Consulte os itens e acompanhe o atendimento."
        }
        action={
          <Link className="button" href="/admin/pedidos">
            Voltar aos pedidos
          </Link>
        }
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
      {order && (
        <>
          <section className="admin-panel">
            <div className="admin-section-title">
              <h2>Andamento do pedido</h2>
              <StatusBadge value={order.Status} />
            </div>
            {order.PaymentReview && (
              <p className="admin-alert">
                O pagamento exige revisão no provedor. A movimentação deste
                pedido está bloqueada.
              </p>
            )}
            <p>
              Pagamentos e reembolsos dependem de confirmação do provedor. A
              loja gerencia as etapas de atendimento.
            </p>
            <div className="admin-row-actions">
              {(transitions[order.Status] || []).map((next) => (
                <button
                  key={next.value}
                  className={`button ${next.value === "CANCELLED" ? "" : "primary"}`}
                  disabled={busy || order.PaymentReview}
                  onClick={() => update(next.value)}
                >
                  {next.label}
                </button>
              ))}
            </div>
          </section>
          <div className="admin-two-columns">
            <section className="admin-panel">
              <h2>Itens do pedido</h2>
              {order.Items?.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Produto</th>
                        <th>Quantidade</th>
                        <th>Unitário</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.Items.map((item, i) => (
                        <tr key={`${item.VariantID}-${i}`}>
                          <td>
                            <strong>{item.Name}</strong>
                            <small>{item.SKU}</small>
                          </td>
                          <td>{item.Quantity}</td>
                          <td>{money(item.UnitCents)}</td>
                          <td>{money(item.TotalCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>Nenhum item detalhado foi retornado para este pedido.</p>
              )}
              <dl className="admin-totals">
                <div>
                  <dt>Produtos</dt>
                  <dd>{money(order.SubtotalCents ?? order.TotalCents)}</dd>
                </div>
                <div>
                  <dt>Frete</dt>
                  <dd>{money(order.ShippingCents || 0)}</dd>
                </div>
                <div>
                  <dt>Descontos</dt>
                  <dd>{money(order.DiscountCents || 0)}</dd>
                </div>
                <div>
                  <dt>Total do pedido</dt>
                  <dd>
                    <strong>{money(order.TotalCents)}</strong>
                  </dd>
                </div>
              </dl>
            </section>
            <section className="admin-panel">
              <h2>Cliente e retirada</h2>
              <dl className="admin-detail-list">
                <div>
                  <dt>Nome</dt>
                  <dd>{order.CustomerName}</dd>
                </div>
                <div>
                  <dt>E-mail</dt>
                  <dd>{order.CustomerEmail || "Não informado"}</dd>
                </div>
                <div>
                  <dt>Telefone</dt>
                  <dd>{order.CustomerPhone || "Não informado"}</dd>
                </div>
                <div>
                  <dt>Endereço / retirada</dt>
                  <dd>{order.Address || "Não informado"}</dd>
                </div>
              </dl>
            </section>
          </div>
          <section className="admin-panel">
            <h2>Documentos do pedido</h2>
            <details className="admin-receipt-details">
              <summary>Recibo e arquivos deste pedido</summary>
              <ReceiptActions order={order} token={token} admin />
            </details>
          </section>
        </>
      )}
    </>
  );
}
