"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  useAdmin,
  useAdminQuery,
} from "../../../components/admin/AdminProvider";
import {
  AdminHeading,
  AdminState,
  EmptyState,
  StatusBadge,
} from "../../../components/admin/AdminUI";
import { downloadCSV, money } from "../../../components/admin/admin-utils";
import { ApiProduct, productImageURL } from "../../../lib/api";
export default function ProductsPage() {
  const resource = useAdminQuery<ApiProduct[]>("/admin/products");
  const { request } = useAdmin();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("salvo") === "1")
      setMessage("Produto salvo com sucesso.");
  }, []);
  const products = resource.data || [];
  const filtered = products.filter(
    (p) =>
      (!status || p.Status === status) &&
      `${p.Name} ${p.SKU} ${p.Brand}`
        .toLocaleLowerCase("pt-BR")
        .includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  async function changeStatus(p: ApiProduct, next: string) {
    if (
      next === "ARCHIVED" &&
      !window.confirm(
        `Arquivar “${p.Name}”? O produto sairá da vitrine e permanecerá no histórico.`,
      )
    )
      return;
    setBusy(p.ID);
    setError("");
    setMessage("");
    try {
      await request(`/admin/products/${p.ID}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      setMessage("Publicação atualizada.");
      await resource.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível atualizar.");
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <AdminHeading
        title="Produtos"
        description="Seu catálogo organizado. Cadastre, publique e cuide de cada detalhe."
        action={
          <Link className="button primary" href="/admin/produtos/novo">
            + Adicionar produto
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
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            Buscar produto
            <input
              className="input"
              placeholder="Nome, marca ou SKU"
              value={query}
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
              <option value="">Todos os status</option>
              <option value="PUBLISHED">Publicado</option>
              <option value="DRAFT">Rascunho</option>
              <option value="ARCHIVED">Arquivado</option>
            </select>
          </label>
          <button
            className="button"
            disabled={!filtered.length}
            onClick={() =>
              downloadCSV(
                "produtos-conde.csv",
                ["Nome", "SKU", "Status", "Preço", "Promocional", "Estoque"],
                filtered.map((p) => [
                  p.Name,
                  p.SKU,
                  p.Status,
                  (p.PriceCents / 100).toFixed(2),
                  p.PromotionalCents
                    ? (p.PromotionalCents / 100).toFixed(2)
                    : "",
                  (p.Variants || []).reduce((n, v) => n + v.Stock, 0),
                ]),
              )
            }
          >
            Exportar CSV
          </button>
        </div>
        <div className="admin-list-count">
          {filtered.length} {filtered.length === 1 ? "produto" : "produtos"}
        </div>
        {!resource.loading && !filtered.length ? (
          <EmptyState
            title={
              products.length
                ? "Nenhum produto encontrado"
                : "Vamos começar seu catálogo?"
            }
            text={
              products.length
                ? "Tente outro nome ou altere o filtro de status."
                : "Adicione o primeiro produto com fotos, preço e variações."
            }
            href={products.length ? undefined : "/admin/produtos/novo"}
            label="Adicionar produto"
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Status</th>
                  <th>Preço</th>
                  <th>Estoque</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.ID}>
                    <td>
                      <div className="admin-product-cell">
                        <img
                          src={productImageURL(
                            p.Images?.[0]?.URL || "/placeholder-product.svg",
                          )}
                          alt=""
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/placeholder-product.svg";
                          }}
                        />
                        <span>
                          <strong>{p.Name}</strong>
                          <small>
                            {p.SKU} · {p.Variants?.length || 0} variações
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <StatusBadge value={p.Status} />
                    </td>
                    <td>
                      <strong>
                        {money(p.PromotionalCents || p.PriceCents)}
                      </strong>
                      {Boolean(p.PromotionalCents) && (
                        <small className="admin-strike">
                          {money(p.PriceCents)}
                        </small>
                      )}
                    </td>
                    <td>
                      {(p.Variants || []).reduce((n, v) => n + v.Stock, 0)} un.
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <Link
                          className="button"
                          href={`/admin/produtos/${p.ID}`}
                        >
                          Editar
                        </Link>
                        <button
                          className="button"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            changeStatus(
                              p,
                              p.Status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                            )
                          }
                        >
                          {p.Status === "PUBLISHED"
                            ? "Despublicar"
                            : "Publicar"}
                        </button>
                        {p.Status !== "ARCHIVED" && (
                          <button
                            className="admin-text-button"
                            disabled={Boolean(busy)}
                            onClick={() => changeStatus(p, "ARCHIVED")}
                          >
                            Arquivar
                          </button>
                        )}
                      </div>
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
