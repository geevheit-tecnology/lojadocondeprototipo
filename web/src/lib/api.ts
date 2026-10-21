import { Product } from "../types";
export const API_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8080"
).replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    signal: options.signal || AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!response.ok || !body.success)
    throw new ApiError(
      body.error?.message || "Não foi possível concluir a operação.",
      response.status,
    );
  return body.data as T;
}
export type ApiVariant = {
  ID: string;
  SKU: string;
  Size: string;
  Color: string;
  Model: string;
  Stock: number;
  PriceCents?: number | null;
  ImageURL?: string;
};
export type ApiProduct = {
  ID: string;
  Name: string;
  Slug: string;
  Description: string;
  Brand: string;
  CategoryID?: string;
  SKU: string;
  PriceCents: number;
  PromotionalCents?: number;
  Status: string;
  Images?: { URL: string; Alt?: string; Position?: number }[];
  CreatedAt?: string;
  UpdatedAt?: string;
  Variants?: ApiVariant[];
};
export type ApiOrder = {
  ID: string;
  Number: string;
  Status: string;
  CustomerName: string;
  CustomerEmail?: string;
  CustomerPhone?: string;
  Address?: string;
  Items?: {
    ProductID: string;
    VariantID: string;
    Name: string;
    SKU: string;
    Quantity: number;
    UnitCents: number;
    TotalCents: number;
  }[];
  SubtotalCents?: number;
  ShippingCents?: number;
  DiscountCents?: number;
  TotalCents: number;
  CreatedAt: string;
  PaymentReview?: boolean;
};
export type OrderReceipt = { order: ApiOrder; access_token: string };
export function productImageURL(url: string) {
  return url.startsWith("/api/v1/media/") ? `${API_URL}${url}` : url;
}
export function mapProduct(p: ApiProduct): Product {
  const variants = p.Variants || [];
  return {
    id: p.ID,
    name: p.Name,
    slug: p.Slug,
    description: p.Description,
    category: "Catálogo",
    subcategory: "Produtos",
    audience: "Unissex",
    brand: p.Brand,
    sku: p.SKU,
    price: p.PriceCents / 100,
    ...(p.PromotionalCents
      ? { promotionalPrice: p.PromotionalCents / 100 }
      : {}),
    stock: variants.reduce((n, v) => n + v.Stock, 0),
    image: productImageURL(p.Images?.[0]?.URL || "/placeholder-product.svg"),
    colors: [...new Set(variants.map((v) => v.Color).filter(Boolean))],
    sizes: [...new Set(variants.map((v) => v.Size).filter(Boolean))],
    rating: 0,
    sold: 0,
    variants,
  };
}
