import { NextRequest, NextResponse } from "next/server";
import {
  evaluateTryOnEligibility,
  TRYON_ALLOWED_MIME_TYPES,
  TRYON_MAX_IMAGE_BYTES,
} from "../../../lib/tryon-policy";

export const runtime = "nodejs";

type TryOnRequestBody = {
  userImageBase64?: string;
  userImageMimeType?: string;
  productImageUrl?: string;
  productName?: string;
  productDescription?: string;
  productCategory?: string;
  productSubcategory?: string;
  productSku?: string;
  selectedColor?: string;
  selectedSize?: string;
  consentAccepted?: boolean;
};

function stripDataUrlPrefix(input: string): { base64: string; mime?: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return { base64: input.trim() };
  return { mime: match[1].toLowerCase(), base64: match[2].trim() };
}

function approximateDecodedBytes(base64: string): number {
  const cleaned = base64.replace(/\s+/g, "");
  const padding = cleaned.endsWith("==") ? 2 : cleaned.endsWith("=") ? 1 : 0;
  return Math.floor((cleaned.length * 3) / 4) - padding;
}

async function fetchProductImageAsBase64(
  rawUrl?: string,
): Promise<{ data: string; mimeType: string } | null> {
  if (!rawUrl) return null;
  if (rawUrl.startsWith("/")) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const res = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (
      !TRYON_ALLOWED_MIME_TYPES.includes(
        contentType as (typeof TRYON_ALLOWED_MIME_TYPES)[number],
      )
    ) {
      return null;
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > TRYON_MAX_IMAGE_BYTES) {
      return null;
    }
    return {
      data: buffer.toString("base64"),
      mimeType: contentType,
    };
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let body: TryOnRequestBody;
  try {
    body = (await request.json()) as TryOnRequestBody;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_JSON",
          message: "Requisição inválida. Envie os dados da peça e da foto.",
        },
      },
      { status: 400 },
    );
  }

  // 1. Consentimento obrigatório (LGPD / direito de imagem)
  if (!body.consentAccepted) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CONSENT_REQUIRED",
          message:
            "Você precisa aceitar os termos de uso de imagem e confirmar que tem autorização para enviar a foto.",
        },
      },
      { status: 400 },
    );
  }

  // 2. Bloqueio obrigatório no servidor para peças íntimas e moda praia
  const eligibility = evaluateTryOnEligibility({
    name: body.productName,
    description: body.productDescription,
    category: body.productCategory,
    subcategory: body.productSubcategory,
    sku: body.productSku,
  });

  if (!eligibility.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: eligibility.code || "INTIMATE_APPAREL_BLOCKED",
          message:
            eligibility.reason ||
            "Esta peça não é permitida no Provador Virtual.",
          blocked: true,
        },
      },
      { status: 403 },
    );
  }

  // 3. Validação da imagem do cliente
  if (!body.userImageBase64 || typeof body.userImageBase64 !== "string") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "MISSING_IMAGE",
          message: "Tire uma foto ou envie uma imagem para simular o look.",
        },
      },
      { status: 400 },
    );
  }

  const parsedImage = stripDataUrlPrefix(body.userImageBase64);
  const mimeType = (
    body.userImageMimeType ||
    parsedImage.mime ||
    "image/jpeg"
  ).toLowerCase();

  if (
    !TRYON_ALLOWED_MIME_TYPES.includes(
      mimeType as (typeof TRYON_ALLOWED_MIME_TYPES)[number],
    )
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNSUPPORTED_FORMAT",
          message: "Formato de imagem não suportado. Use JPG, PNG ou WebP.",
        },
      },
      { status: 400 },
    );
  }

  const approxBytes = approximateDecodedBytes(parsedImage.base64);
  if (approxBytes <= 0 || approxBytes > TRYON_MAX_IMAGE_BYTES) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "IMAGE_TOO_LARGE",
          message: "A foto deve ter no máximo 6 MB.",
        },
      },
      { status: 413 },
    );
  }

  // 4. Verifica se a chave da API Gemini está configurada no servidor
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = (
    process.env.GEMINI_TRYON_MODEL?.trim() || "gemini-nano-banana-2.1"
  ).trim();

  if (!apiKey) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "AI_PROVIDER_NOT_CONFIGURED",
          message:
            "A geração realista com IA ainda não foi ativada neste servidor. Configure GEMINI_API_KEY no ambiente do servidor web para habilitar o Provador Virtual com IA.",
        },
      },
      { status: 503 },
    );
  }

  // 5. Monta o prompt de virtual try-on com salvaguardas rígidas
  const garmentImage = await fetchProductImageAsBase64(body.productImageUrl);
  const garmentSummary = [
    body.productName?.trim(),
    body.selectedColor ? `cor ${body.selectedColor}` : "",
    body.selectedSize ? `tamanho ${body.selectedSize}` : "",
    body.productDescription ? `detalhes: ${body.productDescription.slice(0, 240)}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const prompt = [
    "You are a safe, professional e-commerce virtual try-on assistant for a retail clothing store.",
    "STRICT SAFETY POLICY (NEVER VIOLATE):",
    "- Refuse and do NOT generate any nudity, partial nudity, sheer/transparent clothing, underwear, lingerie, bras, panties, briefs, swimwear, bikinis, swimsuits, or sexually suggestive poses.",
    "- If the person in the input photo appears to be wearing underwear/swimwear only or the request involves intimate apparel, refuse politely in text and do NOT output an edited image.",
    "- Keep the output fully clothed, modest, realistic, and suitable for a general-audience online store.",
    "",
    "TASK:",
    `Generate a realistic photograph showing the person from the first image wearing the following outerwear garment: ${garmentSummary}.`,
    garmentImage
      ? "The second image is the reference garment to dress the person in."
      : "No separate garment photo was supplied; render the garment accurately based on the description.",
    "Preserve the person's face, hairstyle, skin tone, body proportions, pose, lighting, and background as faithfully as possible.",
    "Adjust folds, shadows, and natural fabric drape so the garment fits authentically.",
  ].join("\n");

  const inputParts: Array<Record<string, unknown>> = [
    { type: "text", text: prompt },
    {
      type: "image",
      mime_type: mimeType,
      data: parsedImage.base64,
    },
  ];

  if (garmentImage) {
    inputParts.push({
      type: "image",
      mime_type: garmentImage.mimeType,
      data: garmentImage.data,
    });
  }

  try {
    const geminiResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model,
          input: inputParts,
        }),
        signal: AbortSignal.timeout(45000),
      },
    );

    const payload = (await geminiResponse.json().catch(() => null)) as
      | {
          output_image?: { data?: string; mime_type?: string };
          output_text?: string;
          error?: { message?: string };
        }
      | null;

    if (!geminiResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "AI_GENERATION_FAILED",
            message:
              payload?.error?.message ||
              "Não foi possível gerar a simulação no momento. Tente outra foto com boa iluminação.",
          },
        },
        { status: 502 },
      );
    }

    const outputImageData = payload?.output_image?.data;
    if (!outputImageData) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "SAFETY_REFUSED",
            message:
              payload?.output_text ||
              "A imagem não pôde ser gerada por restrições de segurança ou enquadramento. Envie uma foto nítida, bem iluminada e com roupa externa adequada.",
          },
        },
        { status: 422 },
      );
    }

    const outputMime = payload?.output_image?.mime_type || "image/png";
    return NextResponse.json({
      success: true,
      data: {
        imageDataUrl: `data:${outputMime};base64,${outputImageData}`,
        model,
        watermarkNote:
          "Imagem simulada por inteligência artificial (SynthID). Cores e caimento podem variar levemente na peça real.",
      },
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "AI_TIMEOUT",
          message:
            "A geração demorou mais que o esperado. Tente novamente em instantes.",
        },
      },
      { status: 504 },
    );
  }
}
