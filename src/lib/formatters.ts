import { ClassificationCode } from "@/types/tender";

const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns today's real calendar date ("YYYY-MM-DD") in Asia/Kolkata (IST).
 */
export function getTodayISTIso(): string {
  return IST_DATE_FORMATTER.format(new Date());
}

function parseIsoCalendarDayUtcMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/**
 * Format INR amounts stored in Lakhs into readable ₹ L / ₹ Cr format using en-IN grouping.
 * Returns "Not Mentioned" when value is null/undefined (never fabricates ₹0).
 */
export function formatINRFromLakhs(
  lakhs: number | null | undefined,
  fallback = "Not Mentioned"
): string {
  if (lakhs === null || lakhs === undefined || Number.isNaN(lakhs)) {
    return fallback;
  }
  if (lakhs <= 0) return "₹0";
  if (lakhs >= 100) {
    const crores = lakhs / 100;
    return `₹${crores.toLocaleString("en-IN", {
      minimumFractionDigits: crores % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })} Cr`;
  }
  return `₹${lakhs.toLocaleString("en-IN", {
    minimumFractionDigits: lakhs % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  })} L`;
}

export function formatDateIST(
  isoDate: string | null | undefined,
  fallback = "Not Mentioned"
): string {
  if (!isoDate) return fallback;
  const trimmed = isoDate.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T00:00:00+05:30`
    : trimmed;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function getDaysRemaining(
  deadlineIso: string | null | undefined,
  referenceDateIso?: string
): number | null {
  const targetMs = parseIsoCalendarDayUtcMs(deadlineIso);
  const todayMs = parseIsoCalendarDayUtcMs(referenceDateIso ?? getTodayISTIso());
  if (targetMs === null || todayMs === null) return null;
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function formatDeadlineCountdown(
  deadlineIso: string | null | undefined,
  referenceDateIso?: string
): string {
  const days = getDaysRemaining(deadlineIso, referenceDateIso);
  if (days === null) return "Not Mentioned";
  if (days < 0) return "Closed";
  if (days === 0) return "Closes today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function getCompanyAgeYears(
  incorporationIso: string,
  referenceDateIso?: string
): number {
  const incMs = parseIsoCalendarDayUtcMs(incorporationIso);
  const todayMs = parseIsoCalendarDayUtcMs(referenceDateIso ?? getTodayISTIso());
  if (incMs === null || todayMs === null) return 0;
  const diffYears = (todayMs - incMs) / (1000 * 60 * 60 * 24 * 365.25);
  return Math.max(0, Number(diffYears.toFixed(1)));
}

export const CLASSIFICATION_META: Record<
  ClassificationCode,
  {
    code: ClassificationCode;
    label: string;
    shortLabel: string;
    badgeClass: string;
    description: string;
  }
> = {
  S1: {
    code: "S1",
    label: "Fully Eligible",
    shortLabel: "S1 · Fully Eligible",
    badgeClass: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    description: "Meets all PQ, turnover, experience, and technical norms directly.",
  },
  S2: {
    code: "S2",
    label: "Experience Exempt",
    shortLabel: "S2 · Exp. Exempt",
    badgeClass: "bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]",
    description: "Qualifies via prior experience / work-order waiver for Startups/MSEs.",
  },
  S3: {
    code: "S3",
    label: "Turnover Exempt",
    shortLabel: "S3 · Turnover Exempt",
    badgeClass: "bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]",
    description: "Qualifies via prior annual turnover waiver for Startups/MSEs.",
  },
  S4: {
    code: "S4",
    label: "Combined Relaxations",
    shortLabel: "S4 · Dual Exemption",
    badgeClass: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]",
    description: "Zero-experience & zero-turnover startup pathway via combined waivers.",
  },
  S5: {
    code: "S5",
    label: "Eligible w/ OEM Support",
    shortLabel: "S5 · OEM Backed",
    badgeClass: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    description: "Qualifies using OEM Manufacturer Authorization Form (MAF) & OEM credentials.",
  },
  S6: {
    code: "S6",
    label: "Subject to Clarification",
    shortLabel: "S6 · Clarification Req.",
    badgeClass: "bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]",
    description: "Conflicting or ambiguous PQ vs. relaxation clauses; raise pre-bid query.",
  },
  S7: {
    code: "S7",
    label: "Not Eligible",
    shortLabel: "S7 · Not Eligible",
    badgeClass: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
    description: "Hard disqualifier (OEM-only, MSME-only restriction, or relaxation override).",
  },
};
