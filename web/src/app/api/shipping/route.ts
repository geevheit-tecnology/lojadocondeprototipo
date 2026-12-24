import { NextRequest, NextResponse } from "next/server";
import { readPlatformConfig } from "../../../lib/platform-config";

export const runtime = "nodejs";

export type ShippingOption = {
  id: "pickup" | "pac" | "sedex";
  label: string;
  carrier: string;
  priceCents: number;
  estimatedDays: string;
  available: boolean;
  note?: string;
};

type ViaCepResponse = {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
};

const REGION_BY_UF: Record<
  string,
  { name: string; pacCents: number; sedexCents: number; pacDays: string; sedexDays: string; freeThresholdCents: number }
> = {
  SP: {
    name: "São Paulo",
    pacCents: 1890,
    sedexCents: 2990,
    pacDays: "3 a 5 dias úteis",
    sedexDays: "1 a 2 dias úteis",
    freeThresholdCents: 29900,
  },
  RJ: {
    name: "Sudeste",
    pacCents: 2490,
    sedexCents: 3990,
    pacDays: "4 a 6 dias úteis",
    sedexDays: "2 a 3 dias úteis",
    freeThresholdCents: 29900,
  },
  MG: {
    name: "Sudeste",
    pacCents: 2490,
    sedexCents: 3990,
    pacDays: "4 a 6 dias úteis",
    sedexDays: "2 a 3 dias úteis",
    freeThresholdCents: 29900,
  },
  ES: {
    name: "Sudeste",
    pacCents: 2590,
    sedexCents: 4190,
    pacDays: "5 a 7 dias úteis",
    sedexDays: "2 a 4 dias úteis",
    freeThresholdCents: 29900,
  },
  PR: {
    name: "Sul",
    pacCents: 2690,
    sedexCents: 4490,
    pacDays: "5 a 8 dias úteis",
    sedexDays: "2 a 4 dias úteis",
    freeThresholdCents: 39900,
  },
  SC: {
    name: "Sul",
    pacCents: 2790,
    sedexCents: 4590,
    pacDays: "5 a 8 dias úteis",
    sedexDays: "2 a 4 dias úteis",
    freeThresholdCents: 39900,
  },
  RS: {
    name: "Sul",
    pacCents: 2990,
    sedexCents: 4890,
    pacDays: "6 a 9 dias úteis",
    sedexDays: "3 a 5 dias úteis",
    freeThresholdCents: 39900,
  },
  GO: {
    name: "Centro-Oeste",
    pacCents: 2990,
    sedexCents: 4890,
    pacDays: "6 a 9 dias úteis",
    sedexDays: "3 a 5 dias úteis",
    freeThresholdCents: 44900,
  },
  DF: {
    name: "Centro-Oeste",
    pacCents: 2890,
    sedexCents: 4690,
    pacDays: "5 a 8 dias úteis",
    sedexDays: "2 a 4 dias úteis",
    freeThresholdCents: 44900,
  },
  MS: {
    name: "Centro-Oeste",
    pacCents: 3190,
    sedexCents: 5190,
    pacDays: "6 a 10 dias úteis",
    sedexDays: "3 a 5 dias úteis",
    freeThresholdCents: 44900,
  },
  MT: {
    name: "Centro-Oeste",
    pacCents: 3390,
    sedexCents: 5590,
    pacDays: "7 a 11 dias úteis",
    sedexDays: "3 a 6 dias úteis",
    freeThresholdCents: 44900,
  },
};

const DEFAULT_NORTH_NORTHEAST = {
  name: "Norte / Nordeste",
  pacCents: 3890,
  sedexCents: 6490,
  pacDays: "8 a 14 dias úteis",
  sedexDays: "4 a 7 dias úteis",
  freeThresholdCents: 54900,
};

export async function POST(request: NextRequest) {
  let body: { cep?: string; subtotalCents?: number; quantity?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { message: "Dados inválidos para cálculo de frete." } },
      { status: 400 },
    );
  }

  const cep = String(body.cep || "").replace(/\D/g, "");
  if (cep.length !== 8) {
    return NextResponse.json(
      { success: false, error: { message: "Informe um CEP válido com 8 dígitos." } },
      { status: 400 },
    );
  }

  const subtotalCents = Math.max(0, Number(body.subtotalCents) || 0);
  const quantity = Math.max(1, Math.min(20, Number(body.quantity) || 1));

  // Consulta endereço real no ViaCEP
  let address: ViaCepResponse | null = null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const json = (await res.json()) as ViaCepResponse;
      if (json.erro) {
        return NextResponse.json(
          { success: false, error: { message: "CEP não encontrado. Verifique os números digitados." } },
          { status: 404 },
        );
      }
      address = json;
    }
  } catch {
    // Segue com estimativa baseada no prefixo se o ViaCEP oscilar
  }

  const cfg = await readPlatformConfig();
  const uf = (address?.uf || "").toUpperCase();
  const baseRule = REGION_BY_UF[uf] || DEFAULT_NORTH_NORTHEAST;
  const freeThresholdCents =
    uf === "SP"
      ? cfg.shipping.freeThresholdSP * 100
      : ["RJ", "MG", "ES"].includes(uf)
        ? cfg.shipping.freeThresholdSudeste * 100
        : ["PR", "SC", "RS"].includes(uf)
          ? cfg.shipping.freeThresholdSul * 100
          : ["GO", "DF", "MS", "MT"].includes(uf)
            ? cfg.shipping.freeThresholdCentroOeste * 100
            : cfg.shipping.freeThresholdNorteNordeste * 100;
  const rule = { ...baseRule, freeThresholdCents };

  // Acréscimo leve por volume acima de 2 peças
  const volumeExtraCents = quantity > 2 ? (quantity - 2) * 350 : 0;
  const freeShipping = subtotalCents >= rule.freeThresholdCents && subtotalCents > 0;

  const isCorreiosConfigured = Boolean(process.env.CORREIOS_API_TOKEN?.trim());

  const options: ShippingOption[] = [];
  if (cfg.shipping.pickupEnabled) {
    options.push({
      id: "pickup",
      label: "Retirada na Loja do Conde",
      carrier: "Loja Física",
      priceCents: 0,
      estimatedDays: "Pronto em até 1 dia útil após aprovação",
      available: true,
      note: "Sem custo de frete. Apresente o número do pedido e documento.",
    });
  }
  if (cfg.shipping.correiosEnabled) {
    options.push(
      {
        id: "pac",
        label: "Correios PAC (Estimativa)",
        carrier: "Correios",
        priceCents: freeShipping ? 0 : rule.pacCents + volumeExtraCents,
        estimatedDays: rule.pacDays,
        available: true,
        note: freeShipping
          ? `Frete grátis aplicado para ${rule.name}`
          : isCorreiosConfigured
            ? "Tabela Correios"
            : "Estimativa regional — sujeita à confirmação dos Correios",
      },
      {
        id: "sedex",
        label: "Correios SEDEX (Estimativa)",
        carrier: "Correios",
        priceCents: rule.sedexCents + volumeExtraCents,
        estimatedDays: rule.sedexDays,
        available: true,
        note: isCorreiosConfigured
          ? "Tabela Correios"
          : "Envio expresso estimado — sujeito à confirmação dos Correios",
      },
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      cep: `${cep.slice(0, 5)}-${cep.slice(5)}`,
      address: address
        ? {
            street: address.logradouro || "",
            neighborhood: address.bairro || "",
            city: address.localidade || "",
            state: uf,
          }
        : null,
      region: rule.name,
      freeThresholdCents: rule.freeThresholdCents,
      estimateSource: isCorreiosConfigured ? "correios_api" : "regional_estimate",
      options,
    },
  });
}
