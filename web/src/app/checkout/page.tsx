"use client";
import "../../components/catalog/product-details.css";
import { FormEvent, useRef, useState } from "react";
import { ReceiptActions } from "../../components/receipts/ReceiptActions";
import { StoreLayout } from "../../components/layout/StoreLayout";
import { useCart } from "../../context/CartContext";
import { api, OrderReceipt, productImageURL } from "../../lib/api";
import { AddressLookup } from "../../components/ui/AddressLookup";
const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
export default function CheckoutPage() {
  const { items, totalPrice, updateQuantity, removeFromCart, clearCart } =
    useCart();
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentURL, setPaymentURL] = useState("");
  const [receiptAddress, setReceiptAddress] = useState("");
  const key = useRef("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !items.length) return;
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    if (!key.current) key.current = crypto.randomUUID();
    try {
      const order = await api<OrderReceipt>("/orders", {
        method: "POST",
        headers: { "Idempotency-Key": key.current },
        body: JSON.stringify({
          CustomerName: data.get("name"),
          CustomerEmail: data.get("email"),
          CustomerPhone: data.get("phone"),
          Address: receiptAddress.trim()
            ? `Retirada na loja. Endereço cadastral: ${receiptAddress.trim()}`
            : "Retirada na loja",
          Items: items.map((i) => ({
            ProductID: i.product.id,
            VariantID:
              i.variantId ||
              i.product.variants?.find(
                (v) =>
                  (!i.selectedSize || v.Size === i.selectedSize) &&
                  (!i.selectedColor || v.Color === i.selectedColor),
              )?.ID ||
              "",
            Quantity: i.quantity,
          })),
        }),
      });
      setReceipt(order);
      clearCart();
      try {
        const previous = JSON.parse(
          localStorage.getItem("@lojadoconde:receipts") || "[]",
        );
        localStorage.setItem(
          "@lojadoconde:receipts",
          JSON.stringify([order, ...(Array.isArray(previous) ? previous : [])]),
        );
      } catch {
        setError(
          "Pedido registrado. Guarde o código e mantenha esta página aberta para acompanhar.",
        );
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Falha na conexão. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    if (!receipt) return;
    setBusy(true);
    setError("");
    try {
      const p = await api<{ CheckoutURL?: string }>(
        "/payments",
        {
          method: "POST",
          body: JSON.stringify({ order_id: receipt.order.ID, method: "PIX" }),
        },
        receipt.access_token,
      );
      if (p.CheckoutURL) setPaymentURL(p.CheckoutURL);
      else setError("Pagamento online ainda não está disponível.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao iniciar pagamento");
    } finally {
      setBusy(false);
    }
  }
  return (
    <StoreLayout>
      <h1>Checkout</h1>
      {error && <p role="alert">{error}</p>}
      {receipt ? (
        <section className="panel">
          <h2>Pedido registrado</h2>
          <p>{receipt.order.Number}</p>
          <p>Aguardando pagamento. A confirmação depende do provedor.</p>
          <strong>{money.format(receipt.order.TotalCents / 100)}</strong>
          <p>
            <a href="/pedidos">Acompanhar pedidos</a>
          </p>
          {paymentURL ? (
            <a className="button primary" href={paymentURL}>
              Abrir pagamento seguro
            </a>
          ) : (
            <button className="button primary" disabled={busy} onClick={pay}>
              Iniciar pagamento
            </button>
          )}
          <ReceiptActions order={receipt.order} token={receipt.access_token} />
        </section>
      ) : (
        <form onSubmit={submit} className="checkout-grid">
          <div>
            <section className="panel">
              <h2>Carrinho</h2>
              {!items.length && <p>Carrinho vazio.</p>}
              {!items.length && (
                <a className="button" href="/#catalogo">
                  Escolher produtos
                </a>
              )}
              {items.map((i) => {
                const variant = i.product.variants?.find(
                  (v) => v.ID === i.variantId,
                );
                const unitPrice =
                  (variant?.PriceCents ??
                    (i.product.promotionalPrice ?? i.product.price) * 100) /
                  100;
                return (
                  <div className="cart-line cart-product-line" key={i.id}>
                    <a
                      className="cart-product-photo"
                      href={`/produto/${encodeURIComponent(i.product.slug)}`}
                      aria-label={`Ver produto: ${i.product.name}`}
                    >
                      <img
                        src={productImageURL(
                          variant?.ImageURL || i.product.image,
                        )}
                        alt={i.product.name}
                        onError={(e) => {
                          if (
                            !e.currentTarget.src.endsWith(
                              "/placeholder-product.svg",
                            )
                          )
                            e.currentTarget.src = "/placeholder-product.svg";
                        }}
                      />
                    </a>
                    <div className="cart-product-info">
                      <a
                        href={`/produto/${encodeURIComponent(i.product.slug)}`}
                      >
                        <strong>{i.product.name}</strong>
                      </a>
                      <p>
                        {[i.selectedSize, i.selectedColor, variant?.Model]
                          .filter(Boolean)
                          .join(" / ")}
                      </p>
                      <span>{money.format(unitPrice)} por unidade</span>
                    </div>
                    <div className="cart-product-controls">
                      <input
                        aria-label={`Quantidade de ${i.product.name}`}
                        className="input"
                        type="number"
                        min="1"
                        max={variant?.Stock ?? i.product.stock}
                        value={i.quantity}
                        onChange={(e) =>
                          updateQuantity(i.id, Number(e.target.value))
                        }
                      />
                      <strong aria-label={`Subtotal de ${i.product.name}`}>
                        {money.format(unitPrice * i.quantity)}
                      </strong>
                      <button
                        type="button"
                        className="button"
                        onClick={() => removeFromCart(i.id)}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
            <section className="panel checkout-step">
              <h2>Seus dados</h2>
              <div className="form-grid">
                <label>
                  Nome completo
                  <input
                    className="input"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={120}
                  />
                </label>
                <label>
                  E-mail
                  <input
                    className="input"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={180}
                  />
                </label>
                <label>
                  Telefone
                  <input
                    className="input"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    maxLength={20}
                  />
                </label>
              </div>
              <h2>Entrega</h2>
              <p>
                Retirada na loja. A entrega será disponibilizada após a
                configuração da área de atendimento.
              </p>
              <label>
                Endereço no recibo (opcional)
                <input
                  className="input"
                  maxLength={240}
                  value={receiptAddress}
                  onChange={(e) => setReceiptAddress(e.target.value)}
                  disabled={busy}
                  placeholder="Endereço cadastral do cliente"
                />
              </label>
              <p>
                Inclua se desejar que conste no documento. O pedido continua com
                retirada na loja.
              </p>
              <AddressLookup disabled={busy} onApply={setReceiptAddress} />
            </section>
          </div>
          <aside className="panel summary-card">
            <h2>Resumo</h2>
            <p>Produtos: {money.format(totalPrice)}</p>
            <p>Retirada: sem custo</p>
            <strong>{money.format(totalPrice)}</strong>
            <p>Preços e estoque serão validados ao registrar o pedido.</p>
            <button
              className="button primary"
              type="submit"
              disabled={busy || !items.length}
            >
              {busy ? "Registrando…" : "Registrar pedido"}
            </button>
          </aside>
        </form>
      )}
    </StoreLayout>
  );
}
