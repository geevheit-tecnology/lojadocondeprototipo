"use client";
import { useEffect, useState } from "react";
import { ReceiptActions } from "../../components/receipts/ReceiptActions";
import { StoreLayout } from "../../components/layout/StoreLayout";
import { api, ApiOrder, OrderReceipt } from "../../lib/api";
export default function OrdersPage() {
  const [receipts, setReceipts] = useState<OrderReceipt[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    setError("");
    try {
      const saved: OrderReceipt[] = JSON.parse(
        localStorage.getItem("@lojadoconde:receipts") || "[]",
      );
      if (!Array.isArray(saved)) throw new Error("invalid");
      const results = await Promise.allSettled(
        saved.map(async (r) => ({
          ...r,
          order: await api<ApiOrder>(
            `/orders/${r.order.ID}`,
            {},
            r.access_token,
          ),
        })),
      );
      setReceipts(
        results.map((r, i) => (r.status === "fulfilled" ? r.value : saved[i])),
      );
      if (results.some((r) => r.status === "rejected"))
        setError(
          "Alguns pedidos não puderam ser atualizados. Os dados exibidos podem estar desatualizados.",
        );
    } catch {
      setError("Não foi possível recuperar os pedidos deste dispositivo.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <StoreLayout>
      <h1>Meus pedidos</h1>
      <p>
        Os links de acompanhamento ficam salvos neste dispositivo. O status é
        consultado na loja.
      </p>
      <button className="button" onClick={load} disabled={loading}>
        Atualizar status
      </button>
      {error && <p role="alert">{error}</p>}
      <section className="panel">
        {loading && <p>Consultando…</p>}
        {!loading && !receipts.length && (
          <p>Nenhum pedido encontrado neste dispositivo.</p>
        )}
        {receipts.map((r) => (
          <div className="order-document-card" key={r.order.ID}>
            <div className="cart-line">
              <strong>{r.order.Number}</strong>
              <span>{r.order.Status}</span>
              <span>
                {(r.order.TotalCents / 100).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </span>
            </div>
            <ReceiptActions order={r.order} token={r.access_token} />
          </div>
        ))}
      </section>
    </StoreLayout>
  );
}
