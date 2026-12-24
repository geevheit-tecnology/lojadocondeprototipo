import { NextRequest, NextResponse } from "next/server";
import {
  ClaimStatus,
  PromoCampaign,
  readPlatformConfig,
  SupportClaim,
  writePlatformConfig,
} from "../../../lib/platform-config";

export const runtime = "nodejs";

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8080"
).replace(/\/$/, "");

async function verifyAdminRequest(request: NextRequest): Promise<boolean> {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ") || auth.length < 16) {
    return false;
  }
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/admin/products`, {
      method: "GET",
      headers: { Authorization: auth },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    // Em ambiente local sem o backend Go ligado, não permite escrita sem backend real validar
    return false;
  }
}

function unauthorized() {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Acesso negado. Faça login como administrador.",
      },
    },
    { status: 401 },
  );
}

export async function GET(request: NextRequest) {
  const cfg = await readPlatformConfig();
  const isAdmin = await verifyAdminRequest(request);
  if (isAdmin) {
    return NextResponse.json({ success: true, data: cfg });
  }
  // Visitantes públicos recebem apenas manutenção e regras de frete (sem reclamações/dados internos)
  return NextResponse.json({
    success: true,
    data: {
      maintenance: cfg.maintenance,
      shipping: cfg.shipping,
    },
  });
}

export async function PATCH(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) {
    return unauthorized();
  }

  let body: {
    maintenance?: { enabled?: boolean; title?: string; message?: string };
    shipping?: Partial<{
      pickupEnabled: boolean;
      correiosEnabled: boolean;
      freeThresholdSP: number;
      freeThresholdSudeste: number;
      freeThresholdSul: number;
      freeThresholdCentroOeste: number;
      freeThresholdNorteNordeste: number;
    }>;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { message: "Dados inválidos." } },
      { status: 400 },
    );
  }

  const current = await readPlatformConfig();
  const next = {
    ...current,
    maintenance: body.maintenance
      ? {
          enabled:
            typeof body.maintenance.enabled === "boolean"
              ? body.maintenance.enabled
              : current.maintenance.enabled,
          title:
            typeof body.maintenance.title === "string"
              ? body.maintenance.title.slice(0, 120)
              : current.maintenance.title,
          message:
            typeof body.maintenance.message === "string"
              ? body.maintenance.message.slice(0, 400)
              : current.maintenance.message,
        }
      : current.maintenance,
    shipping: body.shipping
      ? {
          ...current.shipping,
          ...body.shipping,
        }
      : current.shipping,
  };

  await writePlatformConfig(next);
  return NextResponse.json({ success: true, data: next });
}

export async function POST(request: NextRequest) {
  if (!(await verifyAdminRequest(request))) {
    return unauthorized();
  }

  let body: {
    action?: "create_claim" | "update_claim_status" | "create_campaign" | "delete_campaign";
    id?: string;
    status?: ClaimStatus;
    orderNumber?: string;
    customerName?: string;
    customerEmail?: string;
    type?: "troca" | "reembolso" | "reclamacao";
    reason?: string;
    title?: string;
    headline?: string;
    productSlug?: string;
    priceText?: string;
    imageUrl?: string;
    targetUrl?: string;
    caption?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { message: "Dados inválidos." } },
      { status: 400 },
    );
  }

  const current = await readPlatformConfig();

  if (body.action === "update_claim_status" && body.id && body.status) {
    const allowed: ClaimStatus[] = [
      "aberto",
      "em_analise",
      "resolvido",
      "reembolsado",
    ];
    if (!allowed.includes(body.status)) {
      return NextResponse.json(
        { success: false, error: { message: "Status inválido." } },
        { status: 400 },
      );
    }
    const claims = current.claims.map((c) =>
      c.id === body.id ? { ...c, status: body.status! } : c,
    );
    const next = { ...current, claims };
    await writePlatformConfig(next);
    return NextResponse.json({ success: true, data: next });
  }

  if (body.action === "delete_campaign" && body.id) {
    const next = {
      ...current,
      campaigns: current.campaigns.filter((c) => c.id !== body.id),
    };
    await writePlatformConfig(next);
    return NextResponse.json({ success: true, data: next });
  }

  if (body.action === "create_campaign") {
    const title = String(body.title || "").trim();
    const targetUrl = String(body.targetUrl || "").trim();
    if (!title || !targetUrl) {
      return NextResponse.json(
        { success: false, error: { message: "Informe título e link da propaganda." } },
        { status: 400 },
      );
    }
    const campaign: PromoCampaign = {
      id: `cmp_${Date.now()}`,
      title: title.slice(0, 120),
      headline: String(body.headline || "Novidade exclusiva").trim().slice(0, 160),
      productSlug: String(body.productSlug || "").trim().slice(0, 120),
      priceText: String(body.priceText || "").trim().slice(0, 60),
      imageUrl: String(body.imageUrl || "/images/3d-hero-fashion.jpg").trim(),
      targetUrl,
      caption: String(body.caption || "").trim().slice(0, 800),
      createdAt: new Date().toISOString(),
    };
    const next = { ...current, campaigns: [campaign, ...current.campaigns] };
    await writePlatformConfig(next);
    return NextResponse.json({ success: true, data: campaign });
  }

  const reason = String(body.reason || "").trim();
  if (!reason) {
    return NextResponse.json(
      { success: false, error: { message: "Descreva o motivo do chamado." } },
      { status: 400 },
    );
  }

  const claim: SupportClaim = {
    id: `clm_${Date.now()}`,
    protocol: `LC-${Math.floor(100000 + Math.random() * 900000)}`,
    orderNumber: String(body.orderNumber || "N/I").trim().slice(0, 40),
    customerName: String(body.customerName || "Cliente").trim().slice(0, 120),
    customerEmail: String(body.customerEmail || "").trim().slice(0, 180),
    type: body.type || "reclamacao",
    reason: reason.slice(0, 600),
    status: "aberto",
    createdAt: new Date().toISOString(),
  };

  const next = { ...current, claims: [claim, ...current.claims] };
  await writePlatformConfig(next);
  return NextResponse.json({ success: true, data: claim });
}
