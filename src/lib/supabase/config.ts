export type LicenseTier = "startup" | "si" | "oem" | "enterprise";

export const LICENSE_TIER_META: Record<
  LicenseTier,
  {
    label: string;
    allowBidder: boolean;
    allowOem: boolean;
    badgeClass: string;
  }
> = {
  startup: {
    label: "Startup",
    allowBidder: true,
    allowOem: false,
    badgeClass: "bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]",
  },
  si: {
    label: "SI",
    allowBidder: true,
    allowOem: false,
    badgeClass: "bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]",
  },
  oem: {
    label: "OEM",
    allowBidder: false,
    allowOem: true,
    badgeClass: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]",
  },
  enterprise: {
    label: "Enterprise",
    allowBidder: true,
    allowOem: true,
    badgeClass: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
  },
};

export function normalizeLicenseTier(raw: unknown): LicenseTier {
  if (raw === "startup" || raw === "si" || raw === "oem" || raw === "enterprise") {
    return raw;
  }
  return "enterprise";
}

function cleanEnvValue(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^['"]|['"]$/g, "").trim() || undefined;
}

export function getSupabasePublicConfig(): {
  url: string;
  anonKey: string;
} | null {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/+$/, "");
  const anonKey = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(getSupabasePublicConfig());
}

export function getSupabaseAdminConfig(): {
  url: string;
  serviceRoleKey: string;
} | null {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/+$/, "");
  const serviceRoleKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey };
}

/**
 * Safely decodes the middle JWT payload (without logging or verifying signature)
 * to detect whether a legacy Supabase key carries role="service_role" vs "anon".
 */
export function inspectSupabaseJwtRole(key: string | undefined): string | null {
  if (!key) return null;
  const cleaned = cleanEnvValue(key);
  if (!cleaned) return null;
  const parts = cleaned.split(".");
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "=");
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as { role?: unknown };
    return typeof parsed.role === "string" ? parsed.role : null;
  } catch {
    return null;
  }
}
