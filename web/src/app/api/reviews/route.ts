import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export type ProductReview = {
  id: string;
  productSlug: string;
  author: string;
  rating: number;
  kind: "avaliacao" | "sugestao";
  comment: string;
  photos: string[]; // max 3 data URLs (resized client-side)
  createdAt: string;
};

const DATA_DIR = path.join(process.cwd(), ".data");
const REVIEWS_FILE = path.join(DATA_DIR, "reviews.json");
const MAX_PHOTOS = 3;
const MAX_PHOTO_CHARS = 1_600_000; // ~1.2 MB base64 each

let memoryStore: ProductReview[] = [];

async function readReviews(): Promise<ProductReview[]> {
  try {
    const raw = await readFile(REVIEWS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProductReview[]) : [];
  } catch {
    return memoryStore;
  }
}

async function writeReviews(items: ProductReview[]): Promise<void> {
  memoryStore = items;
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(REVIEWS_FILE, JSON.stringify(items), "utf-8");
  } catch {
    // Em FS somente leitura, mantém em memória
  }
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug")?.trim() || "";
  const all = await readReviews();
  const list = slug ? all.filter((r) => r.productSlug === slug) : all;
  const average =
    list.length > 0
      ? Number(
          (list.reduce((sum, r) => sum + r.rating, 0) / list.length).toFixed(1),
        )
      : 0;
  return NextResponse.json({
    success: true,
    data: { reviews: list, count: list.length, average },
  });
}

export async function POST(request: NextRequest) {
  let body: {
    productSlug?: string;
    author?: string;
    rating?: number;
    kind?: "avaliacao" | "sugestao";
    comment?: string;
    photos?: unknown[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { message: "Requisição inválida." } },
      { status: 400 },
    );
  }

  const productSlug = String(body.productSlug || "").trim();
  const author = String(body.author || "Cliente").trim().slice(0, 80);
  const comment = String(body.comment || "").trim().slice(0, 1000);
  const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
  const kind = body.kind === "sugestao" ? "sugestao" : "avaliacao";

  if (!productSlug) {
    return NextResponse.json(
      { success: false, error: { message: "Produto não informado." } },
      { status: 400 },
    );
  }
  if (!comment || comment.length < 3) {
    return NextResponse.json(
      { success: false, error: { message: "Escreva sua avaliação ou sugestão." } },
      { status: 400 },
    );
  }

  const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
  if (rawPhotos.length > MAX_PHOTOS) {
    return NextResponse.json(
      {
        success: false,
        error: { message: "Você pode enviar no máximo 3 fotos por avaliação." },
      },
      { status: 400 },
    );
  }

  const photos: string[] = [];
  for (const item of rawPhotos) {
    if (
      typeof item !== "string" ||
      !/^data:image\/(jpeg|png|webp);base64,/.test(item)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Envie apenas fotos JPG, PNG ou WebP válidas." },
        },
        { status: 400 },
      );
    }
    if (item.length > MAX_PHOTO_CHARS) {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Cada foto deve ter no máximo 1 MB." },
        },
        { status: 413 },
      );
    }
    photos.push(item);
  }

  const created: ProductReview = {
    id: `rev_${Date.now()}`,
    productSlug,
    author,
    rating,
    kind,
    comment,
    photos,
    createdAt: new Date().toISOString(),
  };

  const all = await readReviews();
  await writeReviews([created, ...all]);
  return NextResponse.json({ success: true, data: created });
}
