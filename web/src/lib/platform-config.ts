import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type ClaimStatus = "aberto" | "em_analise" | "resolvido" | "reembolsado";

export type SupportClaim = {
  id: string;
  protocol: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  type: "troca" | "reembolso" | "reclamacao";
  reason: string;
  status: ClaimStatus;
  createdAt: string;
};

export type PromoCampaign = {
  id: string;
  title: string;
  headline: string;
  productSlug: string;
  priceText: string;
  imageUrl: string;
  targetUrl: string;
  caption: string;
  createdAt: string;
};

export type PlatformConfig = {
  maintenance: {
    enabled: boolean;
    title: string;
    message: string;
  };
  shipping: {
    pickupEnabled: boolean;
    correiosEnabled: boolean;
    freeThresholdSP: number;
    freeThresholdSudeste: number;
    freeThresholdSul: number;
    freeThresholdCentroOeste: number;
    freeThresholdNorteNordeste: number;
  };
  claims: SupportClaim[];
  campaigns: PromoCampaign[];
};

const DEFAULT_CONFIG: PlatformConfig = {
  maintenance: {
    enabled: false,
    title: "Loja em manutenção programada",
    message:
      "Estamos atualizando nossa vitrine e novidades para você. Voltamos em instantes!",
  },
  shipping: {
    pickupEnabled: true,
    correiosEnabled: true,
    freeThresholdSP: 299,
    freeThresholdSudeste: 299,
    freeThresholdSul: 399,
    freeThresholdCentroOeste: 449,
    freeThresholdNorteNordeste: 549,
  },
  claims: [],
  campaigns: [],
};

const CONFIG_DIR = path.join(process.cwd(), ".data");
const CONFIG_FILE = path.join(CONFIG_DIR, "platform-config.json");

let memoryFallback: PlatformConfig | null = null;

export async function readPlatformConfig(): Promise<PlatformConfig> {
  try {
    const raw = await readFile(CONFIG_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<PlatformConfig>;
    return {
      maintenance: { ...DEFAULT_CONFIG.maintenance, ...(parsed.maintenance || {}) },
      shipping: { ...DEFAULT_CONFIG.shipping, ...(parsed.shipping || {}) },
      claims: Array.isArray(parsed.claims) ? parsed.claims : [],
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
    };
  } catch {
    return memoryFallback || DEFAULT_CONFIG;
  }
}

export async function writePlatformConfig(next: PlatformConfig): Promise<void> {
  memoryFallback = next;
  try {
    await mkdir(CONFIG_DIR, { recursive: true });
    await writeFile(CONFIG_FILE, JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Em ambientes read-only, mantém em memória
  }
}
