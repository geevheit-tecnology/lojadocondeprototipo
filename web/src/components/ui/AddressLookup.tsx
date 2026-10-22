"use client";

import "./address-lookup.css";

import { useEffect, useRef, useState } from "react";
import {
  BRAZILIAN_STATES,
  formatPostalAddress,
  formatPostalCode,
  lookupPostalCode,
  PostalAddress,
} from "../../lib/postal-code";

const empty: PostalAddress = {
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
};

export function AddressLookup({
  onApply,
  disabled = false,
  origin = false,
}: {
  onApply: (value: string) => void;
  disabled?: boolean;
  origin?: boolean;
}) {
  const [address, setAddress] = useState<PostalAddress>(() =>
    origin ? { ...empty, city: "São Paulo", state: "SP" } : empty,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const version = useRef(0);
  useEffect(
    () => () => {
      active.current?.abort();
      version.current++;
    },
    [],
  );

  function change(key: keyof PostalAddress, value: string) {
    version.current++;
    active.current?.abort();
    setBusy(false);
    setError("");
    setMessage("");
    setAddress((current) => ({
      ...current,
      ...(key === "postalCode"
        ? { street: "", neighborhood: "", city: "", state: "" }
        : {}),
      [key]: key === "postalCode" ? formatPostalCode(value) : value,
    }));
  }

  async function search() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const requestVersion = ++version.current;
    setBusy(true);
    setMessage("");
    setError("");
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const found = await lookupPostalCode(
        address.postalCode,
        controller.signal,
      );
      if (version.current !== requestVersion) return;
      setAddress((current) => ({ ...current, ...found }));
      setMessage(
        "CEP encontrado. Confira o endereço e informe o número antes de usar.",
      );
    } catch (e) {
      if (version.current !== requestVersion) return;
      setError(
        controller.signal.aborted
          ? "A consulta demorou. Tente novamente ou preencha manualmente."
          : e instanceof Error
            ? e.message
            : "Consulta indisponível. Preencha manualmente.",
      );
    } finally {
      window.clearTimeout(timeout);
      if (version.current === requestVersion) setBusy(false);
    }
  }

  function apply() {
    if (
      !address.street.trim() ||
      !address.number.trim() ||
      !address.city.trim() ||
      !address.state
    ) {
      setError("Informe logradouro, número (ou S/N), cidade e estado.");
      return;
    }
    if (
      address.postalCode &&
      address.postalCode.replace(/\D/g, "").length !== 8
    ) {
      setError(
        "Confira o CEP: ele deve ter 8 dígitos, ou deixe-o em branco para preenchimento manual.",
      );
      return;
    }
    const formatted = formatPostalAddress(address);
    if (formatted.length > 240) {
      setError("Reduza o complemento ou o endereço para até 240 caracteres.");
      return;
    }
    onApply(formatted);
    setError("");
    setMessage("Endereço aplicado ao formulário. Confira antes de confirmar.");
  }

  return (
    <details className="address-lookup">
      <summary>Preencher endereço pelo CEP</summary>
      <fieldset
        disabled={disabled}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement)
            e.preventDefault();
        }}
      >
        <legend>Consultar CEP e revisar endereço</legend>
        <p>
          Consulta gratuita ViaCEP. Informe o CEP ou preencha os campos
          manualmente.
        </p>
        <div className="postal-search">
          <label>
            CEP
            <input
              className="input"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={9}
              placeholder="00000-000"
              value={address.postalCode}
              onChange={(e) => change("postalCode", e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (
                    !busy &&
                    address.postalCode.replace(/\D/g, "").length === 8
                  )
                    void search();
                }
              }}
            />
          </label>
          <button
            type="button"
            className="button"
            disabled={
              busy || address.postalCode.replace(/\D/g, "").length !== 8
            }
            onClick={search}
          >
            {busy ? "Consultando…" : "Buscar CEP"}
          </button>
        </div>
        <div className="form-grid">
          {(
            [
              ["street", "Logradouro", 90, "address-line1"],
              ["number", "Número ou S/N", 12, "off"],
              ["complement", "Complemento", 40, "address-line2"],
              ["neighborhood", "Bairro", 50, "address-level3"],
              ["city", "Cidade", 60, "address-level2"],
            ] as const
          ).map(([key, label, maxLength, autoComplete]) => (
            <label key={key}>
              {label}
              <input
                className="input"
                autoComplete={autoComplete}
                maxLength={maxLength}
                value={address[key]}
                onChange={(e) => change(key, e.target.value)}
              />
            </label>
          ))}
          <label>
            Estado (UF)
            <select
              className="input"
              autoComplete="address-level1"
              value={address.state}
              onChange={(e) => change("state", e.target.value)}
            >
              <option value="">Selecione</option>
              {BRAZILIAN_STATES.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <p role="status" aria-live="polite">
          {message}
        </p>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={apply}
        >
          Usar este endereço
        </button>
      </fieldset>
    </details>
  );
}
