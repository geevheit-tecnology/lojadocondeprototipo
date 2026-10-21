"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiProduct, ApiVariant } from "../../lib/api";
import { useAdmin, useAdminQuery } from "./AdminProvider";
import { AdminHeading, AdminState } from "./AdminUI";
import { GalleryImage, ProductGalleryEditor } from "./ProductGalleryEditor";
export function ProductEditor({ id }: { id?: string }) {
  const resource = useAdminQuery<ApiProduct[]>("/admin/products");
  const initial = id
    ? (resource.data || []).find((p) => p.ID === id)
    : undefined;
  if (resource.loading && !resource.data)
    return <AdminState loading error="" reload={resource.reload} />;
  if (resource.error)
    return (
      <AdminState
        loading={false}
        error={resource.error}
        reload={resource.reload}
      />
    );
  if (id && !initial)
    return (
      <>
        <AdminHeading
          title="Produto não encontrado"
          description="Volte ao catálogo para escolher outro produto."
        />
        <Link className="button" href="/admin/produtos">
          Voltar aos produtos
        </Link>
      </>
    );
  return <EditorForm key={id || "new"} initial={initial} />;
}
function EditorForm({ initial }: { initial?: ApiProduct }) {
  const { request, dirty, setDirty } = useAdmin();
  const router = useRouter();
  const [images, setImages] = useState<GalleryImage[]>(initial?.Images || []);
  const [description, setDescription] = useState(initial?.Description || "");
  const [variants, setVariants] = useState<ApiVariant[]>(
    initial?.Variants?.length
      ? initial.Variants
      : [{ ID: "", SKU: "", Size: "Único", Color: "", Model: "", Stock: 0 }],
  );
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => setDirty(false), [setDirty]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function updateVariant(i: number, patch: Partial<ApiVariant>) {
    setVariants((values) =>
      values.map((v, j) => (i === j ? { ...v, ...patch } : v)),
    );
    setDirty(true);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || uploading) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const price = Math.round(Number(f.get("price")) * 100);
    const promo = f.get("promo")
      ? Math.round(Number(f.get("promo")) * 100)
      : null;
    if (promo !== null && (promo <= 0 || promo >= price)) {
      setError("O preço promocional precisa ser menor que o preço de venda.");
      setBusy(false);
      return;
    }
    try {
      await request(`/admin/products${initial ? `/${initial.ID}` : ""}`, {
        method: initial ? "PATCH" : "POST",
        body: JSON.stringify({
          name: f.get("name"),
          slug: f.get("slug"),
          brand: f.get("brand"),
          sku: f.get("sku"),
          category_id: initial?.CategoryID || "",
          price_cents: price,
          promotional_price_cents: promo,
          status: f.get("status"),
          description,
          ...(JSON.stringify(images) !== JSON.stringify(initial?.Images || [])
            ? {
                images: images.map((img, i) => ({
                  URL: img.URL,
                  Alt: img.Alt || String(f.get("name")),
                  Position: i,
                })),
              }
            : {}),
          variants: variants.map((v) => ({
            ...v,
            SKU: v.SKU || `${f.get("sku")}-UN`,
            ...(v.ID
              ? {
                  ExpectedStock: initial?.Variants?.find(
                    (old) => old.ID === v.ID,
                  )?.Stock,
                }
              : {}),
          })),
        }),
      });
      setDirty(false);
      router.push("/admin/produtos?salvo=1");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <AdminHeading
        title={initial ? "Editar produto" : "Cadastrar produto"}
        description="Apresente seu produto, organize as variações e escolha quando publicar."
        action={
          <Link
            className="button"
            href="/admin/produtos"
            onClick={(e) => {
              if (
                busy ||
                uploading ||
                (dirty &&
                  !window.confirm("Descartar as alterações não salvas?"))
              )
                e.preventDefault();
            }}
          >
            Voltar aos produtos
          </Link>
        }
      />
      {error && (
        <p className="admin-alert" role="alert">
          {error}{" "}
          {initial &&
            "Para conflitos de estoque, recarregue o produto antes de salvar novamente."}
        </p>
      )}
      <form onSubmit={save} onChange={() => setDirty(true)}>
        <fieldset disabled={busy || uploading} className="admin-fieldset">
          <div className="admin-editor-grid">
            <div>
              <section className="admin-panel">
                <h2>Informações do produto</h2>
                <div className="admin-form-grid">
                  <label className="admin-full-field">
                    Nome
                    <input
                      className="input"
                      name="name"
                      required
                      maxLength={160}
                      defaultValue={initial?.Name}
                      placeholder="Ex.: Camisa de Linho Conde"
                    />
                  </label>
                  <label>
                    Marca
                    <input
                      className="input"
                      name="brand"
                      defaultValue={initial?.Brand}
                      maxLength={120}
                    />
                  </label>
                  <label>
                    SKU
                    <input
                      className="input"
                      name="sku"
                      required
                      defaultValue={initial?.SKU}
                      maxLength={120}
                    />
                  </label>
                  <label className="admin-full-field">
                    Endereço do produto (slug)
                    <input
                      className="input"
                      name="slug"
                      defaultValue={initial?.Slug}
                      placeholder="Gerado a partir do nome"
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      maxLength={180}
                    />
                    <small>
                      Identifica o produto no link compartilhado da loja.
                    </small>
                  </label>
                </div>
              </section>
              <section className="admin-panel">
                <h2>Descrição</h2>
                <label htmlFor="admin-product-description">
                  Descrição do produto
                </label>
                <textarea
                  id="admin-product-description"
                  aria-label="Descrição"
                  className="input"
                  rows={8}
                  maxLength={10000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Material, medidas, benefícios e cuidados com o produto."
                />
                <small>{description.length}/10.000 caracteres</small>
                <details className="admin-description-preview">
                  <summary>Prévia da descrição</summary>
                  <aside aria-label="Prévia do conteúdo">
                    <p className="product-description-full">
                      {description || "A descrição aparecerá aqui."}
                    </p>
                  </aside>
                </details>
              </section>
            </div>
            <aside>
              <section className="admin-panel">
                <h2>Publicação</h2>
                <label>
                  Status
                  <select
                    className="input"
                    name="status"
                    defaultValue={initial?.Status || "DRAFT"}
                  >
                    <option value="DRAFT">Rascunho</option>
                    <option value="PUBLISHED">Publicado</option>
                    <option value="ARCHIVED">Arquivado</option>
                  </select>
                </label>
                <p>Rascunhos e produtos arquivados ficam fora da vitrine.</p>
              </section>
              <section className="admin-panel">
                <h2>Preços</h2>
                <label>
                  Preço (R$)
                  <input
                    className="input"
                    type="number"
                    name="price"
                    min="0.01"
                    max="99999999.99"
                    step="0.01"
                    defaultValue={initial ? initial.PriceCents / 100 : ""}
                    required
                  />
                </label>
                <label>
                  Preço promocional (R$)
                  <input
                    className="input"
                    type="number"
                    name="promo"
                      aria-label="Preço promocional (R$)"
                    min="0.01"
                    step="0.01"
                    defaultValue={
                      initial?.PromotionalCents
                        ? initial.PromotionalCents / 100
                        : ""
                    }
                  />
                  <small>Opcional. Deixe vazio para remover a promoção.</small>
                </label>
              </section>
            </aside>
          </div>
        </fieldset>
        <fieldset disabled={busy} className="admin-fieldset">
          <ProductGalleryEditor
            images={images}
            onChange={(value) => {
              setImages(value);
              setDirty(true);
            }}
            onUploading={setUploading}
          />
        </fieldset>
        <fieldset disabled={busy || uploading} className="admin-fieldset">
          <section className="admin-panel">
            <div className="admin-section-title">
              <h2>Variações e estoque inicial</h2>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setVariants([
                    ...variants,
                    {
                      ID: "",
                      SKU: "",
                      Size: "",
                      Color: "",
                      Model: "",
                      Stock: 0,
                    },
                  ]);
                  setDirty(true);
                }}
              >
                + Adicionar variação
              </button>
            </div>
            <p>
              Separe tamanhos, cores e modelos. Para ajustar o estoque de
              variações existentes, use a área de estoque.
            </p>
            <div className="admin-variants">
              {variants.map((v, i) => (
                <div className="admin-variant" key={v.ID || `new-${i}`}>
                  <strong>Variação {i + 1}</strong>
                  <div className="admin-form-grid">
                    <label>
                      SKU da variação {i + 1}
                      <input
                        className="input"
                        required={variants.length > 1}
                        value={v.SKU}
                        maxLength={120}
                        placeholder={
                          variants.length === 1
                            ? "Gerado a partir do SKU do produto"
                            : "Ex.: CAM-M-AZUL"
                        }
                        onChange={(e) =>
                          updateVariant(i, { SKU: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Tamanho da variação {i + 1}
                      <input
                        className="input"
                        value={v.Size}
                        maxLength={60}
                        onChange={(e) =>
                          updateVariant(i, { Size: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Cor da variação {i + 1}
                      <input
                        className="input"
                        value={v.Color}
                        maxLength={60}
                        onChange={(e) =>
                          updateVariant(i, { Color: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Modelo da variação {i + 1}
                      <input
                        className="input"
                        value={v.Model}
                        maxLength={120}
                        onChange={(e) =>
                          updateVariant(i, { Model: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Estoque da variação {i + 1}
                      <input
                        className="input"
                        type="number"
                        min="0"
                        max="2147483647"
                        step="1"
                        readOnly={Boolean(v.ID)}
                        value={v.Stock}
                        onChange={(e) =>
                          updateVariant(i, { Stock: Number(e.target.value) })
                        }
                      />
                      {v.ID && (
                        <Link href="/admin/estoque">Ajustar no estoque →</Link>
                      )}
                    </label>
                    <label>
                      Preço específico da variação {i + 1} (R$)
                      <input
                        className="input"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={v.PriceCents == null ? "" : v.PriceCents / 100}
                        placeholder="Usar preço do produto"
                        onChange={(e) => {
                          const { PriceCents: _, ...rest } = v;
                          setVariants((values) =>
                            values.map((item, j) =>
                              j === i
                                ? e.target.value
                                  ? {
                                      ...item,
                                      PriceCents: Math.round(
                                        Number(e.target.value) * 100,
                                      ),
                                    }
                                  : rest
                                : item,
                            ),
                          );
                          setDirty(true);
                        }}
                      />
                    </label>
                  </div>
                  {!v.ID && variants.length > 1 && (
                    <button
                      className="admin-text-button admin-text-danger"
                      type="button"
                      onClick={() => {
                        setVariants(variants.filter((_, j) => j !== i));
                        setDirty(true);
                      }}
                    >
                      Remover nova variação
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
          <div className="admin-save-bar">
            <span>
              {dirty
                ? "Você tem alterações para salvar"
                : "Preencha os dados do produto"}
            </span>
            <button
              className="button primary"
              type="submit"
              disabled={busy || uploading}
            >
              {busy ? "Salvando…" : "Salvar produto"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
