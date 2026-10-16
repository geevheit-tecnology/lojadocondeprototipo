"use client";
import { FormEvent, useState } from "react";
import { ReceiptActions } from "../../components/receipts/ReceiptActions";
import { ReceiptBusinessSettings } from "../../components/receipts/ReceiptBusinessSettings";
import { api, ApiProduct, ApiOrder } from "../../lib/api";
type Inbox = {
  id: string;
  sender: string;
  body: string;
  status: string;
  reply: string;
};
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
  inbox: Inbox[];
};
export default function AdminPage() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [automation, setAutomation] = useState<Automation | null>(null);
  const [editing, setEditing] = useState<ApiProduct | null>(null);
  async function refresh(t: string) {
    const [p, o, a] = await Promise.all([
      api<ApiProduct[]>("/admin/products", {}, t),
      api<ApiOrder[]>("/admin/orders", {}, t),
      api<Automation>("/admin/automation", {}, t),
    ]);
    setProducts(p || []);
    setOrders(o || []);
    setAutomation(a);
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const r = await api<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          Email: f.get("email"),
          Password: f.get("password"),
        }),
      });
      await refresh(r.access_token);
      setToken(r.access_token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no login");
    } finally {
      setBusy(false);
    }
  }
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh(token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha na operação");
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void action(async () => {
      const variants = editing?.Variants || [];
      const variant = variants[0];
      await api(
        `/admin/products${editing ? `/${editing.ID}` : ""}`,
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({
            name: f.get("name"),
            description: f.get("description"),
            brand: f.get("brand"),
            sku: f.get("sku"),
            price_cents: Math.round(Number(f.get("price")) * 100),
            status: f.get("status"),
            image_url: f.get("image"),
            variants: [
              {
                ID: variant?.ID || "",
                SKU: variant?.SKU || `${f.get("sku")}-UN`,
                Stock: Number(f.get("stock")),
                ExpectedStock: variant?.Stock,
                Size: variant?.Size || "Único",
                Color: variant?.Color || "",
                Model: variant?.Model || "",
              },
              ...variants
                .slice(1)
                .map((v) => ({ ...v, ExpectedStock: v.Stock })),
            ],
          }),
        },
        token,
      );
      setEditing(null);
    });
  }
  return (
    <main className="container" style={{ padding: "32px 16px" }}>
      <div className="price-row">
        <h1>Painel do dono</h1>
        <a href="/">Ver loja</a>
        {token && (
          <button
            className="button"
            onClick={() => {
              setToken("");
              setProducts([]);
              setOrders([]);
              setAutomation(null);
            }}
          >
            Sair
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!token ? (
        <form className="panel" onSubmit={login}>
          <h2>Entrar</h2>
          <label>
            E-mail
            <input
              className="input"
              name="email"
              type="email"
              required
              autoComplete="username"
            />
          </label>
          <label>
            Senha
            <input
              className="input"
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <button className="button primary" disabled={busy}>
            Entrar
          </button>
        </form>
      ) : (
        <>
          <button
            className="button"
            disabled={busy}
            onClick={() => action(async () => {})}
          >
            Atualizar painel
          </button>
          <section className="admin-grid">
            <div className="panel">
              <h2>Pedidos</h2>
              {orders.length}
              <p>Até 200 pedidos recentes</p>
            </div>
            <div className="panel">
              <h2>Receita confirmada</h2>
              {(
                orders
                  .filter((o) =>
                    ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(
                      o.Status,
                    ),
                  )
                  .reduce((n, o) => n + o.TotalCents, 0) / 100
              ).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              <p>Dos pedidos exibidos</p>
            </div>
            <div className="panel">
              <h2>Pendentes</h2>
              {orders.filter((o) => o.Status === "PENDING_PAYMENT").length}
            </div>
          </section>
          <section className="panel checkout-step">
            <h2>{editing ? "Editar produto" : "Cadastrar produto"}</h2>
            <form key={editing?.ID || "new"} onSubmit={save}>
              <div className="form-grid">
                <label>
                  Nome
                  <input
                    className="input"
                    name="name"
                    defaultValue={editing?.Name}
                    required
                  />
                </label>
                <label>
                  Marca
                  <input
                    className="input"
                    name="brand"
                    defaultValue={editing?.Brand}
                  />
                </label>
                <label>
                  SKU
                  <input
                    className="input"
                    name="sku"
                    defaultValue={editing?.SKU}
                    required
                  />
                </label>
                <label>
                  Preço (R$)
                  <input
                    className="input"
                    name="price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={editing ? editing.PriceCents / 100 : ""}
                    required
                  />
                </label>
                <label>
                  Estoque da primeira variação
                  <input
                    className="input"
                    name="stock"
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={editing?.Variants?.[0]?.Stock || 0}
                    required
                  />
                </label>
                <label>
                  Imagem (URL HTTPS)
                  <input
                    className="input"
                    name="image"
                    type="url"
                    defaultValue={editing?.Images?.[0]?.URL || ""}
                  />
                </label>
                <label>
                  Status
                  <select
                    className="input"
                    name="status"
                    defaultValue={editing?.Status || "DRAFT"}
                  >
                    <option value="DRAFT">Rascunho</option>
                    <option value="PUBLISHED">Publicado</option>
                    <option value="ARCHIVED">Arquivado</option>
                  </select>
                </label>
                <label>
                  Descrição
                  <textarea
                    className="input"
                    name="description"
                    defaultValue={editing?.Description}
                  />
                </label>
              </div>
              <button className="button primary" disabled={busy}>
                Salvar produto
              </button>
              {editing && (
                <button
                  className="button"
                  type="button"
                  onClick={() => setEditing(null)}
                >
                  Cancelar edição
                </button>
              )}
            </form>
            <div className="cart-list">
              {products.map((p) => (
                <div className="cart-line" key={p.ID}>
                  <strong>{p.Name}</strong>
                  <span>{p.Status}</span>
                  <button className="button" onClick={() => setEditing(p)}>
                    Editar
                  </button>
                  <button
                    className="button"
                    disabled={busy || p.Status === "ARCHIVED"}
                    onClick={() =>
                      action(async () => {
                        await api(
                          `/admin/products/${p.ID}`,
                          { method: "DELETE" },
                          token,
                        );
                      })
                    }
                  >
                    Arquivar
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="panel checkout-step">
            <h2>Pedidos recentes</h2>
            {orders.map((o) => (
              <div className="order-document-card" key={o.ID}>
                <div className="cart-line">
                  <strong>{o.Number}</strong>
                  <span>{o.CustomerName}</span>
                  <span>
                    {o.Status}
                    {o.PaymentReview
                      ? " · Pagamento exige revisão no provedor"
                      : ""}
                  </span>
                  {(
                    {
                      PAID: ["PROCESSING"],
                      PROCESSING: ["SHIPPED"],
                      SHIPPED: ["DELIVERED"],
                      PENDING_PAYMENT: ["CANCELLED"],
                    } as Record<string, string[]>
                  )[o.Status]?.map((status) => (
                    <button
                      className="button"
                      key={status}
                      disabled={busy || o.PaymentReview}
                      onClick={() =>
                        action(async () => {
                          await api(
                            `/admin/orders/${o.ID}`,
                            {
                              method: "PATCH",
                              body: JSON.stringify({ Status: status }),
                            },
                            token,
                          );
                        })
                      }
                    >
                      {status}
                    </button>
                  ))}
                </div>
                <details className="admin-receipt-details">
                  <summary>Recibo e arquivos deste pedido</summary>
                  <ReceiptActions order={o} token={token} admin />
                </details>
              </div>
            ))}
          </section>
          <ReceiptBusinessSettings token={token} />
          {automation && (
            <section className="panel checkout-step">
              <h2>WhatsApp e assistente</h2>
              <p>
                {automation.available
                  ? "Integração configurada"
                  : "Integração externa desativada para validação"}{" "}
                ·{" "}
                {automation.enabled
                  ? "Atendimento automático ativo"
                  : "Atendimento automático pausado"}
              </p>
              <p>
                IA hoje: {automation.ai_requests_today || 0} /{" "}
                {automation.daily_ai_limit}. Respostas:{" "}
                {automation.replies_today || 0}. Falhas IA:{" "}
                {automation.ai_failures_today || 0}. Falhas de envio:{" "}
                {automation.send_failures_today || 0}.
              </p>
              <p>{automation.billing_note}</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  action(async () => {
                    await api(
                      "/admin/automation",
                      {
                        method: "PATCH",
                        body: JSON.stringify({
                          enabled: f.get("enabled") === "on",
                          daily_ai_limit: Number(f.get("limit")),
                        }),
                      },
                      token,
                    );
                  });
                }}
              >
                <label>
                  <input
                    name="enabled"
                    type="checkbox"
                    defaultChecked={automation.enabled}
                    disabled={!automation.available}
                  />{" "}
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
                    defaultValue={automation.daily_ai_limit}
                  />
                </label>
                <button
                  className="button"
                  disabled={busy || !automation.database}
                >
                  Salvar atendimento
                </button>
              </form>
              <h3>Precisam de acompanhamento</h3>
              {!automation.inbox.length && <p>Nenhum atendimento pendente.</p>}
              {automation.inbox.map((i) => (
                <article className="panel" key={i.id}>
                  <strong>
                    {i.sender} · {i.status}
                  </strong>
                  <p>{i.body}</p>
                  <p>{i.reply}</p>
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await api(
                          `/admin/automation/inbox/${encodeURIComponent(i.id)}`,
                          { method: "PATCH" },
                          token,
                        );
                      })
                    }
                  >
                    Marcar como acompanhado
                  </button>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
