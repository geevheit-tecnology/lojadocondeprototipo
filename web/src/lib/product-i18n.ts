import { Locale } from "../context/PreferencesContext";

const PRODUCT_EN_BY_SLUG: Record<
  string,
  { name: string; description: string; badge?: string }
> = {
  "camisa-linho-premium": {
    name: "Premium Linen Shirt",
    description: "Lightweight linen shirt for an effortlessly refined everyday look.",
    badge: "Best seller",
  },
  "perfume-oud-intenso": {
    name: "Intense Oud Perfume",
    description: "Bold signature fragrance with warm woody notes.",
    badge: "Deal",
  },
  "bolsa-estruturada": {
    name: "Structured Handbag",
    description: "Versatile accessory designed for casual and formal outfits.",
  },
  "vestido-midi-canelado": {
    name: "Ribbed Midi Dress",
    description: "Tailored fit with soft touch fabric and modern drape.",
    badge: "New",
  },
  "kit-presente-essencial": {
    name: "Essential Gift Set",
    description: "Perfume, body lotion and luxury gift packaging.",
    badge: "Gift",
  },
  "calca-alfaiataria-slim": {
    name: "Slim Tailored Trousers",
    description: "Essential piece for polished and comfortable styling.",
  },
  "oculos-retro-solar": {
    name: "Retro Sunglasses",
    description: "Lightweight frames with UV protection and premium finish.",
    badge: "Buy 2",
  },
  "blazer-crepe-premium": {
    name: "Premium Crepe Blazer",
    description: "Structured third piece to instantly elevate your outfit.",
    badge: "Premium",
  },
  "camiseta-infantil-soft": {
    name: "Kids Soft T-Shirt",
    description: "Comfortable cotton jersey for school, play and outings.",
    badge: "Kids",
  },
  "conjunto-infantil-casual": {
    name: "Kids Casual Set",
    description: "Practical matching set with t-shirt and shorts.",
    badge: "New",
  },
  "camiseta-masculina-pima": {
    name: "Men's Pima Cotton T-Shirt",
    description: "Premium straight-cut tee with ultra-soft feel.",
  },
  "saia-midi-plissada": {
    name: "Pleated Midi Skirt",
    description: "Flowy feminine skirt with delicate pleats and movement.",
    badge: "Deal",
  },
};

const WORD_FALLBACKS: Array<[RegExp, string]> = [
  [/\bcamisa\b/gi, "Shirt"],
  [/\bcamiseta\b/gi, "T-Shirt"],
  [/\bvestido\b/gi, "Dress"],
  [/\bcal[cç]a\b/gi, "Trousers"],
  [/\bsaia\b/gi, "Skirt"],
  [/\bperfume\b/gi, "Perfume"],
  [/\bbolsa\b/gi, "Handbag"],
  [/\b[oó]culos\b/gi, "Sunglasses"],
  [/\bblazer\b/gi, "Blazer"],
  [/\bconjunto\b/gi, "Set"],
  [/\binfantil\b/gi, "Kids"],
  [/\bmasculin[oa]\b/gi, "Men's"],
  [/\bfeminin[oa]\b/gi, "Women's"],
  [/\bmais vendido\b/gi, "Best seller"],
  [/\boferta\b/gi, "Deal"],
  [/\bnovo\b/gi, "New"],
];

function fallbackTranslate(text: string): string {
  let out = text;
  for (const [pattern, replacement] of WORD_FALLBACKS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function localizeProductText(
  product: { slug?: string; name: string; description: string; badge?: string },
  lang: Locale,
): { name: string; description: string; badge?: string } {
  if (lang !== "en") {
    return {
      name: product.name,
      description: product.description,
      badge: product.badge,
    };
  }
  const exact = product.slug ? PRODUCT_EN_BY_SLUG[product.slug] : undefined;
  if (exact) {
    return {
      name: exact.name,
      description: exact.description,
      badge: exact.badge ?? (product.badge ? fallbackTranslate(product.badge) : undefined),
    };
  }
  return {
    name: fallbackTranslate(product.name),
    description: fallbackTranslate(product.description),
    badge: product.badge ? fallbackTranslate(product.badge) : undefined,
  };
}
