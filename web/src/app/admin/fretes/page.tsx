"use client";

import { useEffect, useState } from "react";
import { AdminHeading } from "../../../components/admin/AdminUI";
import { useAdmin } from "../../../components/admin/AdminProvider";

type ShippingSettings = {
  pickupEnabled: boolean;
  correiosEnabled: boolean;
  freeThresholdSP: number;
  freeThresholdSudeste: number;
  freeThresholdSul: number;
  freeThresholdCentroOeste: number;
  freeThresholdNorteNordeste: number;
};

export default function AdminFretesPage() {
  const { token } = useAdmin();
  const [settings, setSettings] = useState<ShippingSettings>({
    pickupEnabled: true,
    correiosEnabled: true,
    freeThresholdSP: 299,
    freeThresholdSudeste: 299,
    freeThresholdSul: 399,
    freeThresholdCentroOeste: 449,
    freeThresholdNorteNordeste: 549,
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    fetch("/api/platform-config")
      .then((r) => r.json())
      .then((body) => {
        if (body?.data?.shipping) setSettings(body.data.shipping);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback("");
    try {
      const res = await fetch("/api/platform-config", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ shipping: settings }),
      });
      if (res.ok) setFeedback("Regras de frete salvas e aplicadas imediatamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AdminHeading
        title="Controle de Fretes"
        description="Defina retirada grátis na loja, envio via Correios e metas de frete grátis por região sem mexer no código."
      />
      <form
        className="admin-panel"
        onSubmit={save}
        style={{ display: "grid", gap: 16, maxWidth: 680 }}
      >
        <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <input
            type="checkbox"
            checked={settings.pickupEnabled}
            onChange={(e) =>
              setSettings({ ...settings, pickupEnabled: e.target.checked })
            }
          />
          <strong>Ativar Retirada Grátis na Loja</strong>
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <input
            type="checkbox"
            checked={settings.correiosEnabled}
            onChange={(e) =>
              setSettings({ ...settings, correiosEnabled: e.target.checked })
            }
          />
          <strong>Ativar cálculo de envio pelos Correios (PAC / SEDEX)</strong>
        </label>

        <h3 style={{ margin: "8px 0 0" }}>
          Frete grátis promocional (valor mínimo em R$)
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
          }}
        >
          {(
            [
              ["freeThresholdSP", "São Paulo"],
              ["freeThresholdSudeste", "Sudeste (RJ, MG, ES)"],
              ["freeThresholdSul", "Sul"],
              ["freeThresholdCentroOeste", "Centro-Oeste"],
              ["freeThresholdNorteNordeste", "Norte / Nordeste"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} style={{ display: "grid", gap: 4 }}>
              {label}
              <input
                className="input"
                type="number"
                min={0}
                step={1}
                value={settings[key]}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    [key]: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </label>
          ))}
        </div>

        <div>
          <button type="submit" className="button primary" disabled={saving}>
            {saving ? "Salvando…" : "Salvar regras de frete"}
          </button>
        </div>
        {feedback && <p role="status">{feedback}</p>}
      </form>
    </>
  );
}
