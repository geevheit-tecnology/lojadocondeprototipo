"use client";
import { useEffect, useRef, useState } from "react";
import { api, API_URL, ApiOrder } from "../../lib/api";
import { Icon } from "../ui/Icon";
type Capabilities = { email_enabled: boolean; whatsapp_enabled: boolean };
let capabilitiesRequest: Promise<Capabilities> | null = null;
function capabilities() {
  return (capabilitiesRequest ??= api<Capabilities>(
    "/receipts/capabilities",
  ).catch(() => ({ email_enabled: false, whatsapp_enabled: false })));
}
function save(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function ReceiptActions({
  order,
  token,
  admin = false,
}: {
  order: ApiOrder;
  token: string;
  admin?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [caps, setCaps] = useState<Capabilities>({
    email_enabled: false,
    whatsapp_enabled: false,
  });
  const [pdf, setPdf] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [shareReady, setShareReady] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let active = true;
    capabilities().then((c) => {
      if (active) setCaps(c);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!preview) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreview("");
      if (e.key === "Tab") {
        const dialog = closeRef.current?.closest("section");
        const elements = dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled), iframe",
        );
        if (elements?.length) {
          const first = elements[0],
            last = elements[elements.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      URL.revokeObjectURL(preview);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected)
        previousFocus.focus();
    };
  }, [preview]);
  async function file(format: "pdf" | "json" | "txt") {
    const path = admin
      ? `/admin/orders/${order.ID}/export?format=${format}`
      : `/orders/${order.ID}/receipt`;
    const response = await fetch(`${API_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(
        body.error?.message || "Não foi possível gerar o documento.",
      );
    }
    if (
      format === "pdf" &&
      !response.headers.get("content-type")?.includes("application/pdf")
    )
      throw new Error("O PDF não está disponível no momento.");
    const blob = await response.blob();
    return new File(
      [blob],
      `pedido-${order.Number.replace(/[^a-zA-Z0-9_-]/g, "-")}.${format}`,
      {
        type:
          format === "pdf"
            ? "application/pdf"
            : format === "json"
              ? "application/json"
              : "text/plain",
      },
    );
  }
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await task();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Não foi possível concluir a operação.",
      );
    } finally {
      setBusy(false);
    }
  }
  function download(format: "pdf" | "json" | "txt") {
    void run(async () => {
      save(await file(format));
      setMessage(
        format === "pdf"
          ? "PDF pronto para guardar ou enviar ao cliente."
          : "Arquivo de integração gerado para uso do lojista.",
      );
    });
  }
  function view() {
    void run(async () => {
      const result = await file("pdf");
      setPdf(result);
      setPreview(URL.createObjectURL(result));
    });
  }
  function prepareShare() {
    void run(async () => {
      const result = await file("pdf");
      setPdf(result);
      const supported = Boolean(navigator.canShare?.({ files: [result] }));
      setCanShare(supported);
      setShareReady(true);
      setMessage(
        supported
          ? "PDF preparado. Toque em Compartilhar arquivo e escolha WhatsApp ou e-mail."
          : "Neste navegador, baixe o PDF e anexe-o à conversa do WhatsApp ou ao e-mail.",
      );
    });
  }
  async function share() {
    if (!pdf) return;
    try {
      await navigator.share({
        files: [pdf],
        title: `Loja do Conde — ${order.Number}`,
      });
      setShareReady(false);
      setMessage("Arquivo compartilhado pelo dispositivo.");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError(
        "O dispositivo não conseguiu compartilhar. Use Baixar PDF e anexe o arquivo.",
      );
    }
  }
  function send(channel: "email" | "whatsapp") {
    void run(async () => {
      const path =
        channel === "email"
          ? `/orders/${order.ID}/receipt/email`
          : `/admin/orders/${order.ID}/receipt/whatsapp`;
      const result = await api<{ message: string; already_sent: boolean }>(
        path,
        { method: "POST" },
        token,
      );
      setMessage(
        result.already_sent
          ? "Este documento já foi aceito para envio anteriormente."
          : "PDF aceito pelo serviço de envio. A entrega ao destinatário será realizada pelo provedor.",
      );
    });
  }
  const confirmed =
    !order.PaymentReview &&
    ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.Status);
  return (
    <div className="receipt-actions">
      <div className="receipt-actions-heading">
        <Icon name="box" width="18" height="18" />
        <span>
          <strong>
            {confirmed ? "Recibo de pagamento" : "Resumo do pedido"}
          </strong>
          <small>
            {confirmed
              ? "Pagamento confirmado"
              : "O documento não confirma pagamento"}{" "}
            · PDF com logo e produtos
          </small>
        </span>
      </div>
      <div className="receipt-buttons">
        <button className="button" type="button" disabled={busy} onClick={view}>
          Ver PDF
        </button>
        <button
          className="button"
          type="button"
          disabled={busy}
          onClick={() => download("pdf")}
        >
          Baixar PDF
        </button>
        <button
          className="button"
          type="button"
          disabled={busy}
          onClick={prepareShare}
        >
          Compartilhar PDF
        </button>
        <button
          className="button"
          type="button"
          disabled={busy || !caps.email_enabled}
          title={
            caps.email_enabled
              ? "Enviar o PDF para o e-mail cadastrado na compra"
              : "Envio por e-mail indisponível no momento"
          }
          onClick={() => send("email")}
        >
          Enviar por e-mail
        </button>
        {admin && (
          <>
            <button
              className="button"
              type="button"
              disabled={busy || !caps.whatsapp_enabled}
              title={
                caps.whatsapp_enabled
                  ? "Enviar o PDF para o WhatsApp cadastrado na compra"
                  : "Envio direto pelo WhatsApp ainda desativado"
              }
              onClick={() => send("whatsapp")}
            >
              Enviar por WhatsApp
            </button>
            <span className="receipt-export-label">Integração interna:</span>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => download("json")}
            >
              Exportar JSON
            </button>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => download("txt")}
            >
              Exportar TXT
            </button>
          </>
        )}
      </div>
      {busy && <p role="status">Preparando documento…</p>}
      {message && (
        <p className="receipt-feedback" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="receipt-error" role="alert">
          {error}
        </p>
      )}
      {shareReady && pdf && (
        <div className="receipt-share-ready">
          {canShare && (
            <button className="button primary" type="button" onClick={share}>
              Compartilhar arquivo
            </button>
          )}
          <button className="button" type="button" onClick={() => save(pdf)}>
            Baixar arquivo para anexar
          </button>
        </div>
      )}
      {preview && (
        <div className="receipt-modal-backdrop">
          <section
            className="receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Visualização do documento"
          >
            <header>
              <strong>
                {confirmed ? "Recibo de pagamento" : "Resumo do pedido"}
              </strong>
              <button
                ref={closeRef}
                className="button"
                onClick={() => setPreview("")}
                aria-label="Fechar visualização"
              >
                <Icon name="close" width="18" height="18" />
              </button>
            </header>
            <iframe title="PDF do pedido" src={preview} />
            <footer>
              <p>No celular, use o download se o PDF não aparecer.</p>
              <button
                className="button primary"
                onClick={() => pdf && save(pdf)}
              >
                Baixar PDF
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
