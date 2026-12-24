"use client";

import { useState } from "react";
import { Icon } from "../ui/Icon";

export type SelectedShippingOption = {
  id: "pickup" | "pac" | "sedex";
  label: string;
  carrier: string;
  priceCents: number;
  estimatedDays: string;
  available: boolean;
  note?: string;
};

type ShippingResult = {
  cep: string;
  address: {
    street: string;
    neighborhood: string;
    city: string;
    state: string;
  } | null;
  region: string;
  freeThresholdCents: number;
  estimateSource: "correios_api" | "regional_estimate";
  options: SelectedShippingOption[];
};

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatCepMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

type ShippingCalculatorProps = {
  subtotalCents: number;
  quantity?: number;
  selectedId?: "pickup" | "pac" | "sedex";
  onSelect?: (option: SelectedShippingOption, addressLine: string) => void;
};

export function ShippingCalculator({
  subtotalCents,
  quantity = 1,
  selectedId = "pickup",
  onSelect,
}: ShippingCalculatorProps) {
  const [cep, setCep] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ShippingResult | null>(null);

  async function calculate() {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) {
      setError("Digite um CEP válido com 8 números.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/shipping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cep: digits,
          subtotalCents,
          quantity,
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) {
        setError(body?.error?.message || "Não foi possível consultar o CEP.");
        setResult(null);
        return;
      }
      setResult(body.data as ShippingResult);
    } catch {
      setError("Erro ao consultar o frete. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="shipping-calc-box">
      <div className="shipping-calc-header">
        <strong>
          <Icon name="truck" width="17" height="17" /> Calcular frete e disponibilidade
        </strong>
        <a href="/politica-de-frete" className="shipping-policy-link">
          Política de frete
        </a>
      </div>

      <div className="shipping-calc-row">
        <input
          className="input"
          type="text"
          inputMode="numeric"
          placeholder="Digite seu CEP (00000-000)"
          aria-label="CEP para calcular frete"
          value={cep}
          onChange={(e) => setCep(formatCepMask(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void calculate();
            }
          }}
        />
        <button
          type="button"
          className="shipping-calc-btn"
          disabled={loading}
          onClick={() => void calculate()}
        >
          {loading ? "Calculando…" : "Calcular"}
        </button>
      </div>

      {error && (
        <p className="shipping-calc-error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="shipping-calc-results">
          <div className="shipping-dest-line">
            <Icon name="pin" width="14" height="14" />
            <span>
              {result.address
                ? `${result.address.street ? `${result.address.street}, ` : ""}${result.address.city}/${result.address.state} · CEP ${result.cep}`
                : `Região ${result.region} · CEP ${result.cep}`}
            </span>
          </div>

          <div className="shipping-options-list">
            {result.options.map((opt) => {
              const active = selectedId === opt.id;
              const addressLine = result.address
                ? `${result.address.street ? `${result.address.street} - ` : ""}${result.address.neighborhood ? `${result.address.neighborhood}, ` : ""}${result.address.city}/${result.address.state} - CEP ${result.cep}`
                : `CEP ${result.cep}`;
              return (
                <label
                  key={opt.id}
                  className={`shipping-option-card ${active ? "active" : ""}`}
                >
                  <input
                    type="radio"
                    name="shipping-option"
                    checked={active}
                    onChange={() => onSelect?.(opt, addressLine)}
                  />
                  <div className="shipping-option-body">
                    <strong>{opt.label}</strong>
                    <small>{opt.estimatedDays}</small>
                    {opt.note && <span className="shipping-option-note">{opt.note}</span>}
                  </div>
                  <strong className="shipping-option-price">
                    {opt.priceCents === 0 ? "Grátis" : money.format(opt.priceCents / 100)}
                  </strong>
                </label>
              );
            })}
          </div>

          {result.estimateSource === "regional_estimate" && (
            <small className="shipping-estimate-disclaimer">
              Valores estimados com base na região e consulta ViaCEP. Ative
              `CORREIOS_API_TOKEN` no servidor para cotação online oficial.
            </small>
          )}
        </div>
      )}
    </div>
  );
}
