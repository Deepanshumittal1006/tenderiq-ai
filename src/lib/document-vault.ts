import { getTodayISTIso } from "@/lib/formatters";
import { VaultDocumentItem, VaultDocumentStatus } from "@/types/tender";

export const DEFAULT_VAULT_DOCUMENTS: VaultDocumentItem[] = [
  {
    id: "vault-gst",
    name: "GST Registration Certificate",
    category: "Registration",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-pan",
    name: "Company PAN Card",
    category: "Registration",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-dpiit",
    name: "DPIIT Startup Recognition Certificate",
    category: "Registration",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-udyam",
    name: "Udyam / MSE Registration Certificate",
    category: "Registration",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-ca-turnover",
    name: "CA Audited Turnover Certificate — Last 3 FYs",
    category: "Financial",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-solvency",
    name: "Net Worth / Solvency Certificate",
    category: "Financial",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-iso-9001",
    name: "ISO 9001:2015 Certificate",
    category: "Certification",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-iso-27001",
    name: "ISO/IEC 27001:2022 Certificate",
    category: "Certification",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-work-orders",
    name: "Past Similar Govt Work Orders & Completion Certs",
    category: "Experience",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
  {
    id: "vault-non-blacklisting",
    name: "Non-Blacklisting / Self-Declaration Affidavit",
    category: "Declaration",
    docNumber: "",
    issueDate: "",
    expiryDate: "",
    hasFile: false,
    note: "",
    updatedAt: "",
  },
];

export const VAULT_STATUS_META: Record<
  VaultDocumentStatus,
  {
    label: string;
    badgeClass: string;
  }
> = {
  ready: {
    label: "Ready",
    badgeClass: "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]",
  },
  expiring_soon: {
    label: "Expiring Soon",
    badgeClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  },
  expired: {
    label: "Expired",
    badgeClass: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  },
  missing: {
    label: "Missing",
    badgeClass: "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]",
  },
};

export function getVaultDaysToExpiry(
  expiryDate: string,
  todayIso = getTodayISTIso()
): number | null {
  const trimmed = expiryDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const expMs = Date.parse(`${trimmed}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (!Number.isFinite(expMs) || !Number.isFinite(todayMs)) return null;
  return Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function computeVaultDocStatus(
  doc: VaultDocumentItem,
  todayIso = getTodayISTIso()
): VaultDocumentStatus {
  const isMarked =
    doc.hasFile ||
    doc.docNumber.trim().length > 0 ||
    doc.issueDate.trim().length > 0;

  if (!isMarked) return "missing";

  const days = getVaultDaysToExpiry(doc.expiryDate, todayIso);
  if (days !== null) {
    if (days < 0) return "expired";
    if (days <= 30) return "expiring_soon";
  }

  return "ready";
}
