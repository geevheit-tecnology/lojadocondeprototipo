"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminHeading } from "../../../components/admin/AdminUI";
import { useAdmin } from "../../../components/admin/AdminProvider";
import { initialProducts } from "../../../data/mockProducts";
import { Icon } from "../../../components/ui/Icon";

type PromoCampaign = {
  id: string;
  title: string;
  headline: string;
  productSlug: string;
  priceText: string;
  imageUrl: string;
  targetUrl: string;
  caption: string;
  createdAt: string;
};

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function qrImageUrl(target: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(target)}`;
}

export default function AdminPropagandasPage() {
  const { token } = useAdmin();
  const [origin, setOrigin] = useState("http://localhost:3000");
  const [campaigns, setCampaigns] = useState<PromoCampaign[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialProducts[0]?.slug || "");
  const [title, setTitle] = useState(initialProducts[0]?.name || "Nova Coleção");
  const [headline, setHeadline] = useState("Acabou de chegar na Loja do Conde!");
  const [priceText, setPriceText] = useState(
    initialProducts[0]
      ? money.format(initialProducts[0].promotionalPrice ?? initialProducts[0].price)
      : "",
  );
  const [imageUrl, setImageUrl] = useState(
    initialProducts[0]?.image || "/images/3d-hero-fashion.jpg",
  );
  const [customPath, setCustomPath] = useState(
    initialProducts[0] ? `/produto/${initialProducts[0].slug}` : "/catalogo",
  );
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (token) void loadCampaigns();
  }, [token]);

  async function loadCampaigns() {
    const res = await fetch("/api/platform-config", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const body = await res.json();
    if (body?.data?.campaigns) setCampaigns(body.data.campaigns);
  }

  function applyProduct(slug: string) {
    setSelectedSlug(slug);
    const p = initialProducts.find((item) => item.slug === slug);
    if (!p) {
      setCustomPath("/catalogo");
      return;
    }
    setTitle(p.name);
    setPriceText(money.format(p.promotionalPrice ?? p.price));
    setImageUrl(p.image);
    setCustomPath(`/produto/${p.slug}`);
  }

  const targetUrl = useMemo(() => {
    if (/^https?:\/\//.test(customPath)) return customPath;
    return `${origin}${customPath.startsWith("/") ? customPath : `/${customPath}`}`;
  }, [origin, customPath]);

  const caption = useMemo(
    () =>
      [
        `✨ ${headline}`,
        `🖤 ${title}${priceText ? ` — ${priceText}` : ""}`,
        `📲 Experimente no Provador Virtual IA ou compre agora:`,
        `👉 ${targetUrl}`,
      ].join("\n"),
    [headline, title, priceText, targetUrl],
  );

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`${label} copiado!`);
    } catch {
      setFeedback(`Copie manualmente: ${text}`);
    }
  }

  async function saveCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback("");
    try {
      const res = await fetch("/api/platform-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: "create_campaign",
          title,
          headline,
          productSlug: selectedSlug,
          priceText,
          imageUrl,
          targetUrl,
          caption,
        }),
      });
      if (res.ok) {
        setFeedback("Propaganda salva com link e QR Code prontos para divulgar!");
        await loadCampaigns();
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeCampaign(id: string) {
    await fetch("/api/platform-config", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: "delete_campaign", id }),
    });
    await loadCampaigns();
  }

  return (
    <>
      <AdminHeading
        title="Propagandas, Link Direto & QR Code"
        description="Crie artes promocionais para novas peças. Toda divulgação já sai com o link direto e QR Code da loja para o cliente comprar na hora."
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 20,
          alignItems: "start",
        }}
      >
        <form
          className="admin-panel"
          onSubmit={saveCampaign}
          style={{ display: "grid", gap: 12 }}
        >
          <h3 style={{ margin: 0 }}>Criar propaganda</h3>

          <label style={{ display: "grid", gap: 4 }}>
            Escolher peça do catálogo
            <select
              className="input"
              value={selectedSlug}
              onChange={(e) => applyProduct(e.target.value)}
            >
              {initialProducts.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.name}
                </option>
              ))}
              <option value="">Vitrine / link personalizado</option>
            </select>
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            Chamada da propaganda
            <input
              className="input"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              required
            />
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            Título da peça
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            Preço / destaque (ex.: R$ 119,90)
            <input
              className="input"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
            />
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            Caminho do link (vai virar o QR Code)
            <input
              className="input"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
              required
            />
          </label>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="submit" className="button primary" disabled={busy}>
              <Icon name="sparkles" width="16" height="16" /> Salvar propaganda
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void copy(targetUrl, "Link")}
            >
              Copiar link
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void copy(caption, "Legenda")}
            >
              Copiar legenda
            </button>
          </div>
          {feedback && (
            <p role="status" style={{ fontWeight: 600, margin: 0 }}>
              {feedback}
            </p>
          )}
        </form>

        {/* Prévia da arte preta e dourada com QR Code */}
        <section
          style={{
            background: "linear-gradient(145deg, #0c0c10 0%, #231f16 100%)",
            color: "#f8f5ec",
            border: "2px solid #d4af37",
            borderRadius: 14,
            padding: 20,
            display: "grid",
            gap: 12,
            justifyItems: "center",
            textAlign: "center",
          }}
        >
          <span
            style={{
              fontSize: 11,
              letterSpacing: 1.4,
              color: "#ebd07a",
              fontWeight: 800,
              textTransform: "uppercase",
            }}
          >
            LOJA DO CONDE · NOVIDADE
          </span>
          <img
            src={imageUrl}
            alt={title}
            style={{
              width: "100%",
              maxHeight: 200,
              objectFit: "cover",
              borderRadius: 10,
              border: "1px solid rgba(212,175,55,0.45)",
            }}
          />
          <p style={{ margin: 0, color: "#ebd07a", fontWeight: 600 }}>{headline}</p>
          <h2 style={{ margin: 0, fontSize: 22 }}>{title}</h2>
          {priceText && (
            <strong style={{ fontSize: 24, color: "#ebd07a" }}>{priceText}</strong>
          )}
          <div
            style={{
              background: "#fff",
              padding: 8,
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
            }}
          >
            <img
              src={qrImageUrl(targetUrl)}
              alt={`QR Code para ${targetUrl}`}
              width={180}
              height={180}
            />
          </div>
          <small style={{ color: "#d6d3ca", wordBreak: "break-all" }}>
            Aponte a câmera ou acesse: {targetUrl}
          </small>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a
              className="button"
              href={qrImageUrl(targetUrl)}
              download={`qrcode-${selectedSlug || "loja"}.png`}
              target="_blank"
              rel="noreferrer"
            >
              Baixar QR Code
            </a>
            <button
              type="button"
              className="button primary"
              onClick={() => window.print()}
            >
              Imprimir / Salvar PDF
            </button>
          </div>
        </section>
      </div>

      <section className="admin-panel" style={{ marginTop: 20, display: "grid", gap: 12 }}>
        <h3 style={{ margin: 0 }}>Propagandas publicadas ({campaigns.length})</h3>
        {!campaigns.length ? (
          <p>Nenhuma propaganda salva ainda. Crie a primeira acima!</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 12,
            }}
          >
            {campaigns.map((c) => (
              <article
                key={c.id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  padding: 12,
                  display: "grid",
                  gap: 8,
                }}
              >
                <strong>{c.title}</strong>
                <small>{c.headline}</small>
                {c.priceText && <span>{c.priceText}</span>}
                <small style={{ wordBreak: "break-all" }}>{c.targetUrl}</small>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="button"
                    onClick={() => void copy(c.targetUrl, "Link")}
                  >
                    Copiar link
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => void copy(c.caption, "Legenda")}
                  >
                    Copiar legenda
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => void removeCampaign(c.id)}
                  >
                    Excluir
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
