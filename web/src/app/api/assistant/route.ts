import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type AssistantRequest = {
  message?: string;
  history?: { role: "assistant" | "customer"; text: string }[];
};

/**
 * Ponto de integração opcional com o Muse (ou outro provedor de atendimento IA).
 * Configure no servidor (nunca com NEXT_PUBLIC_):
 *   MUSE_API_URL=https://...
 *   MUSE_API_KEY=...
 */
export async function POST(request: NextRequest) {
  let body: AssistantRequest;
  try {
    body = (await request.json()) as AssistantRequest;
  } catch {
    return NextResponse.json(
      { success: false, error: { message: "Mensagem inválida." } },
      { status: 400 },
    );
  }

  const message = (body.message || "").trim().slice(0, 500);
  if (!message) {
    return NextResponse.json(
      { success: false, error: { message: "Escreva uma pergunta." } },
      { status: 400 },
    );
  }

  const museUrl = process.env.MUSE_API_URL?.trim();
  const museKey = process.env.MUSE_API_KEY?.trim();

  if (!museUrl) {
    return NextResponse.json({
      success: true,
      data: { provider: "local", reply: null },
    });
  }

  try {
    const res = await fetch(museUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(museKey ? { Authorization: `Bearer ${museKey}` } : {}),
      },
      body: JSON.stringify({
        message,
        history: (body.history || []).slice(-8),
        store: "Loja do Conde",
        policies: {
          intimateApparelTryOnBlocked: true,
          deliveryMode: "pickup_only",
        },
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      return NextResponse.json({
        success: true,
        data: { provider: "local", reply: null },
      });
    }

    const payload = (await res.json().catch(() => null)) as
      | { reply?: string; message?: string; text?: string; link?: { href: string; label: string } }
      | null;
    const reply =
      payload?.reply || payload?.message || payload?.text || null;

    return NextResponse.json({
      success: true,
      data: {
        provider: reply ? "muse" : "local",
        reply,
        link: payload?.link,
      },
    });
  } catch {
    return NextResponse.json({
      success: true,
      data: { provider: "local", reply: null },
    });
  }
}
