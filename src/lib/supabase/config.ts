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

export function getSupabasePublicConfig(): {
  url: string;
  anonKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey };
}
