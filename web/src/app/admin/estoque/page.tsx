"use client";
import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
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
import { downloadCSV } from "../../../components/admin/admin-utils";
import { ApiProduct, ApiVariant } from "../../../lib/api";
type Selection = { product: ApiProduct; variant: ApiVariant };
export default function InventoryPage() {
  const resource = useAdminQuery<ApiProduct[]>("/admin/products");
  const { request } = useAdmin();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [quantity, setQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const rows = (resource.data || []).flatMap((product) =>
    (product.Variants || []).map((variant) => ({ product, variant })),
  );
  const filtered = rows.filter(
    ({ product: p, variant: v }) =>
      (filter !== "low" || v.Stock <= 3) &&
      (filter !== "empty" || v.Stock === 0) &&
      `${p.Name} ${v.SKU} ${v.Size} ${v.Color} ${v.Model}`
        .toLocaleLowerCase("pt-BR")
        .includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  function open(row: Selection) {
    setSelection(row);
    setQuantity(String(row.variant.Stock));
    setError("");
    dialog.current?.showModal();
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selection || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await request(
        `/admin/products/${selection.product.ID}/variants/${selection.variant.ID}/stock`,
        {
          method: "PATCH",
          body: JSON.stringify({
            quantity: Number(quantity),
            expected_stock: selection.variant.Stock,
          }),
        },
      );
      dialog.current?.close();
      setMessage("Estoque ajustado com sucesso.");
      await resource.reload();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível ajustar o estoque.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <AdminHeading
        title="Estoque"
        description="Controle cada variação e veja o que precisa de reposição."
        action={
          <button
            className="button"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            Atualizar estoque
          </button>
        }
      />
      <AdminState
        loading={resource.loading}
        error={resource.error}
        reload={resource.reload}
      />
      {message && (
        <p className="admin-success" role="status">
          {message}
        </p>
      )}
      <div className="admin-metrics">
        <Metric
          label="Unidades no catálogo"
          value={rows.reduce((n, r) => n + r.variant.Stock, 0)}
          note="Todas as variações, inclusive produtos não publicados"
          icon="box"
        />
        <Metric
          label="Estoque baixo"
          value={
            rows.filter((r) => r.variant.Stock > 0 && r.variant.Stock <= 3)
              .length
          }
          note="Variações com 1 a 3 unidades"
          icon="tag"
        />
        <Metric
          label="Sem estoque"
          value={rows.filter((r) => r.variant.Stock === 0).length}
          note="Variações que precisam de reposição"
          icon="box"
        />
      </div>
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            Buscar no estoque
            <input
              className="input"
              value={query}
              placeholder="Produto, SKU, tamanho ou cor"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Disponibilidade
            <select
              className="input"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Todo o estoque</option>
              <option value="low">Até 3 unidades</option>
              <option value="empty">Sem estoque</option>
            </select>
          </label>
          <button
            className="button"
            disabled={!filtered.length}
            onClick={() =>
              downloadCSV(
                "estoque-conde.csv",
                ["Produto", "SKU", "Tamanho", "Cor", "Modelo", "Estoque"],
                filtered.map(({ product: p, variant: v }) => [
                  p.Name,
                  v.SKU,
                  v.Size,
                  v.Color,
                  v.Model,
                  v.Stock,
                ]),
              )
            }
          >
            Exportar CSV
          </button>
        </div>
        {!resource.loading && !filtered.length ? (
          <EmptyState
            title="Nenhuma variação nesta seleção"
            text="Altere a busca ou cadastre variações nos produtos."
            href="/admin/produtos"
            label="Ver produtos"
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Produto / SKU</th>
                  <th>Variação</th>
                  <th>Estoque atual</th>
                  <th>Situação</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.variant.ID}>
                    <td>
                      <strong>{row.product.Name}</strong>
                      <small>{row.variant.SKU}</small>
                    </td>
                    <td>
                      {[row.variant.Size, row.variant.Color, row.variant.Model]
                        .filter(Boolean)
                        .join(" / ") || "Único"}
                    </td>
                    <td>
                      <strong>{row.variant.Stock} un.</strong>
                    </td>
                    <td>
                      <span
                        className={`admin-status ${row.variant.Stock === 0 ? "status-cancelled" : row.variant.Stock <= 3 ? "status-pending_payment" : "status-published"}`}
                      >
                        {row.variant.Stock === 0
                          ? "Sem estoque"
                          : row.variant.Stock <= 3
                            ? "Estoque baixo"
                            : "Em estoque"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="button"
                        onClick={() => open(row)}
                        aria-label={`Ajustar estoque de ${row.variant.SKU}`}
                      >
                        Ajustar estoque
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <dialog
        className="admin-dialog"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={save}>
          <h2>Ajustar estoque</h2>
          <p>
            <strong>{selection?.product.Name}</strong>
            <br />
            {selection?.variant.SKU}
          </p>
          <p>Estoque consultado: {selection?.variant.Stock} unidades.</p>
          <label>
            Nova quantidade
            <input
              className="input"
              type="number"
              min="0"
              max="2147483647"
              step="1"
              value={quantity}
              required
              onChange={(e) => setQuantity(e.target.value)}
              disabled={busy}
            />
          </label>
          <p>
            Informe o saldo correto. Se houver uma venda durante o ajuste, será
            necessário atualizar os dados.
          </p>
          {error && (
            <p className="admin-alert" role="alert">
              {error}
            </p>
          )}
          <div className="admin-row-actions">
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Cancelar
            </button>
            <button className="button primary" disabled={busy}>
              {busy ? "Salvando…" : "Confirmar ajuste"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
