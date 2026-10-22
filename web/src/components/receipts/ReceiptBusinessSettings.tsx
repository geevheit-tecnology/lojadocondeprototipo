"use client";
import { FormEvent, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { AddressLookup } from "../ui/AddressLookup";
type Business = {
  name: string;
  document: string;
  address: string;
  email: string;
  phone: string;
};
export function ReceiptBusinessSettings({ token }: { token: string }) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api<Business>("/admin/receipt-settings", {}, token)
      .then(setBusiness)
      .catch(() => setError("Não foi possível carregar os dados do recibo."));
  }, [token]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!business || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api<Business>(
        "/admin/receipt-settings",
        { method: "PUT", body: JSON.stringify(business) },
        token,
      );
      setBusiness(result);
      setMessage(
        "Dados da loja salvos. Os próximos documentos usarão estas informações.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel checkout-step">
      <h2>Dados da loja nos recibos</h2>
      <p>
        A logo da Loja do Conde aparece no topo do PDF. Informe os dados
        comerciais que devem acompanhar os produtos e valores.
      </p>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {business && (
        <form onSubmit={save}>
          <div className="form-grid">
            {(
              [
                { key: "name", label: "Nome da loja", required: true },
                { key: "document", label: "CNPJ / CPF da loja" },
                { key: "address", label: "Endereço comercial" },
                { key: "email", label: "E-mail comercial", type: "email" },
                { key: "phone", label: "Telefone comercial", type: "tel" },
              ] as const
            ).map((field) => (
              <label key={field.key}>
                {field.label}
                <input
                  className="input"
                  maxLength={240}
                  type={"type" in field ? field.type : "text"}
                  required={"required" in field && field.required}
                  disabled={busy}
                  value={business[field.key]}
                  onChange={(e) => {
                    setBusiness({ ...business, [field.key]: e.target.value });
                    setMessage("");
                  }}
                />
              </label>
            ))}
          </div>
          <AddressLookup
            origin
            disabled={busy}
            onApply={(address) => {
              setBusiness((current) =>
                current ? { ...current, address } : current,
              );
              setMessage("");
            }}
          />
          <button className="button primary" disabled={busy}>
            {busy ? "Salvando…" : "Salvar dados do recibo"}
          </button>
        </form>
      )}
      <p>
        Documento não fiscal. Pedidos pendentes geram resumo; pagamentos
        confirmados geram recibo.
      </p>
    </section>
  );
}
