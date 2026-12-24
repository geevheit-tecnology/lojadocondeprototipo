export type TryOnEligibility = {
  allowed: boolean;
  reason?: string;
  code?:
    | "INTIMATE_APPAREL_BLOCKED"
    | "NON_TRYON_CATEGORY"
    | "MISSING_PRODUCT";
  matchedTerm?: string;
  categoryLabel: "roupa" | "intimo_bloqueado" | "perfumaria" | "acessorio" | "outro";
};

export type TryOnProductInput = {
  name?: string;
  description?: string;
  category?: string;
  subcategory?: string;
  sku?: string;
  brand?: string;
};

/**
 * Termos proibidos no Provador Virtual por proteção jurídica,
 * direito de imagem, prevenção contra deepfakes/nudez e conformidade legal.
 * Inclui moda íntima, lingerie, roupas de baixo e moda praia.
 */
const BLOCKED_INTIMATE_TERMS: string[] = [
  // Português — roupa íntima e lingerie
  "cueca",
  "cuecas",
  "calcinha",
  "calcinhas",
  "sutia",
  "sutiã",
  "soutien",
  "lingerie",
  "intima",
  "intimo",
  "íntima",
  "íntimo",
  "moda intima",
  "moda íntima",
  "roupa intima",
  "roupa íntima",
  "peca intima",
  "peça íntima",
  "underwear",
  "boxer",
  "samba cancao",
  "samba-cancao",
  "samba canção",
  "samba-canção",
  "tanga",
  "fio dental",
  "fio-dental",
  "hot pants intima",
  "babydoll",
  "baby doll",
  "baby-doll",
  "espartilho",
  "corpete",
  "corset",
  "cinta liga",
  "cinta-liga",
  "cinta modeladora",
  "modelador intimo",
  "body intimo",
  "body renda",
  "camisola transparente",
  "camisola sensual",
  "penhoar",
  "robe transparente",
  "meia calca",
  "meia-calca",
  "meia calça",
  "meia-calça",
  "meia arrastao",
  "meia arrastão",
  "arrastao",
  "arrastão",
  "rendada sensual",
  "sem bojo sensual",
  "strappy",
  "suspensorio intimo",
  "bojo adesivo",
  "protetor de mamilo",
  "pijama transparente",
  "sleepwear sensual",
  "sexy",
  "erotico",
  "erótico",
  "sensual",
  "fetiche",
  // Português — moda praia (alto risco de nudez parcial / uso indevido)
  "biquini",
  "biquíni",
  "maio",
  "maiô",
  "sunga",
  "sungas",
  "moda praia",
  "beachwear",
  "trikini",
  "bikini",
  // Inglês — fallback para produtos importados / descrições em inglês
  "bra",
  "bras",
  "panties",
  "panty",
  "briefs",
  "boxers",
  "thong",
  "g-string",
  "gstring",
  "swimsuit",
  "swimwear",
  "underpants",
  "undershirt intimo",
  "negligee",
  "teddy lingerie",
  "garter",
  "bodystocking",
  "intimate",
  "intimates",
];

const NON_TRYON_TERMS: string[] = [
  "perfume",
  "perfumaria",
  "colonia",
  "colônia",
  "eau de parfum",
  "eau de toilette",
  "fragrancia",
  "fragrância",
  "hidratante",
  "kit presente",
  "desodorante",
  "oleo corporal",
  "óleo corporal",
  "shampoo",
  "condicionador",
  "creme",
  "sabonete",
  "maquiagem",
  "batom",
  "velas",
  "difusor",
];

const ACCESSORY_TERMS: string[] = [
  "bolsa",
  "oculos",
  "óculos",
  "relogio",
  "relógio",
  "carteira",
  "cinto",
  "bone",
  "boné",
  "chapeu",
  "chapéu",
  "brinco",
  "colar",
  "pulseira",
  "anel",
  "acessorio",
  "acessório",
];

const APPAREL_TERMS: string[] = [
  "camisa",
  "camiseta",
  "blusa",
  "polo",
  "jaqueta",
  "casaco",
  "blazer",
  "terno",
  "vestido",
  "saia",
  "calca",
  "calça",
  "bermuda",
  "short",
  "shorts",
  "moletom",
  "sueter",
  "suéter",
  "cardiga",
  "cardigã",
  "macacao",
  "macacão",
  "conjunto",
  "jeans",
  "alfaiataria",
  "regata",
  "trench",
  "colete",
  "tricô",
  "trico",
  "roupa",
  "roupas",
  "moda",
  "social",
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findMatchedTerm(normalizedText: string, terms: string[]): string | undefined {
  for (const term of terms) {
    const normalizedTerm = normalizeText(term);
    if (!normalizedTerm) continue;
    const pattern = new RegExp(`(^|\\s|-)${escapeRegExp(normalizedTerm)}(\\s|-|$)`, "i");
    if (pattern.test(normalizedText)) {
      return term;
    }
  }
  return undefined;
}

/**
 * Avalia se um produto pode ser experimentado no Provador Virtual com IA.
 * Esta função é compartilhada entre o frontend (UX preventiva) e o backend (bloqueio real HTTP 403).
 */
export function evaluateTryOnEligibility(
  product?: TryOnProductInput | null,
): TryOnEligibility {
  if (!product || (!product.name && !product.description && !product.category)) {
    return {
      allowed: false,
      code: "MISSING_PRODUCT",
      reason: "Selecione uma peça de vestuário para usar o provador virtual.",
      categoryLabel: "outro",
    };
  }

  const haystack = normalizeText(
    [
      product.name,
      product.description,
      product.category,
      product.subcategory,
      product.sku,
    ]
      .filter(Boolean)
      .join(" "),
  );

  const blocked = findMatchedTerm(haystack, BLOCKED_INTIMATE_TERMS);
  if (blocked) {
    return {
      allowed: false,
      code: "INTIMATE_APPAREL_BLOCKED",
      matchedTerm: blocked,
      reason:
        "Por proteção jurídica, privacidade e conformidade legal, peças íntimas, lingerie e moda praia não são permitidas no Provador Virtual.",
      categoryLabel: "intimo_bloqueado",
    };
  }

  const nonTryOn = findMatchedTerm(haystack, NON_TRYON_TERMS);
  if (nonTryOn) {
    return {
      allowed: false,
      code: "NON_TRYON_CATEGORY",
      matchedTerm: nonTryOn,
      reason:
        "Este item é de perfumaria ou cosmético e não está disponível para simulação no provador de roupas.",
      categoryLabel: "perfumaria",
    };
  }

  const isApparel = Boolean(findMatchedTerm(haystack, APPAREL_TERMS));
  const isAccessory = Boolean(findMatchedTerm(haystack, ACCESSORY_TERMS));

  if (isApparel) {
    return { allowed: true, categoryLabel: "roupa" };
  }

  if (isAccessory) {
    return {
      allowed: false,
      code: "NON_TRYON_CATEGORY",
      reason:
        "No momento, o Provador Virtual está habilitado apenas para peças de vestuário externo (camisas, vestidos, calças, blazers, casacos e conjuntos).",
      categoryLabel: "acessorio",
    };
  }

  return {
    allowed: true,
    categoryLabel: "outro",
  };
}

export const TRYON_POLICY_SUMMARY = [
  "Permitido apenas para roupas externas (camisas, camisetas, calças, vestidos, saias, blazers e casacos).",
  "Estritamente proibido para peças íntimas (cuecas, calcinhas, sutiãs, lingerie), moda praia (biquínis, maiôs, sungas) ou conteúdo sugestivo.",
  "A foto enviada é usada exclusivamente para gerar a simulação solicitada e não é salva permanentemente pelo site.",
  "O usuário deve confirmar que é maior de 18 anos (ou responsável legal) e possui autorização para uso da imagem enviada.",
];

export const TRYON_MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
export const TRYON_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function inferMarketplaceInstallments(price: number): string {
  const count = price >= 200 ? 10 : price >= 100 ? 6 : 3;
  const installment = (price / count).toFixed(2).replace(".", ",");
  return `em ${count}x R$ ${installment} sem juros`;
}

export function inferMarketplaceCategory(product: {
  name: string;
  description?: string;
  category?: string;
  subcategory?: string;
}): string {
  const text = normalizeText(
    `${product.name} ${product.description || ""} ${product.category || ""} ${product.subcategory || ""}`,
  );
  if (findMatchedTerm(text, BLOCKED_INTIMATE_TERMS)) return "Moda Íntima";
  if (findMatchedTerm(text, NON_TRYON_TERMS)) return "Perfumaria";
  if (findMatchedTerm(text, ACCESSORY_TERMS)) return "Acessórios";
  if (findMatchedTerm(text, APPAREL_TERMS)) return "Moda";
  return "Geral";
}
