import crypto from "node:crypto";
import { NormalizedLiveTender } from "@/lib/connectors/types";
import { Tender, TenderDomain } from "@/types/tender";

export function inferTenderDomain(title: string): TenderDomain {
  const t = title.toLowerCase();
  if (/cyber|soc|siem|security|vapt|forensic|cert-in|audit/.test(t)) {
    return "Cybersecurity & SOC";
  }
  if (/cctv|surveillance|camera|anpr|biometric/.test(t)) {
    return "CCTV & Surveillance";
  }
  if (/firewall|sd-wan|network|switch|router|wi-?fi|lan|cabling/.test(t)) {
    return "Network & Firewall";
  }
  if (/cloud|data cent|server|hci|kubernetes|hosting|storage/.test(t)) {
    return "Cloud & Data Center";
  }
  if (/software|portal|app|e-gov|erp|website|digital/.test(t)) {
    return "e-Governance & Software";
  }
  return "IT Infra & SI";
}

export function buildDedupKey(
  portal: string,
  referenceNumber: string | null | undefined,
  title: string
): string {
  const ref = (referenceNumber ?? "").trim().toLowerCase();
  const useRef = ref && ref !== "not mentioned" ? ref : title.trim().toLowerCase();
  const normalized = useRef.replace(/[^a-z0-9]+/g, " ").trim();
  return `${portal.toLowerCase()}::${normalized}`;
}

export function createStableLiveTenderId(dedupKey: string): string {
  const hash = crypto
    .createHash("sha1")
    .update(dedupKey)
    .digest("hex")
    .slice(0, 10);
  return `live-${hash}`;
}

export function toStoredLiveTender(
  raw: NormalizedLiveTender,
  syncedAt: string
): Tender {
  const dedupKey = buildDedupKey(raw.portal, raw.referenceNumber, raw.title);
  const id = createStableLiveTenderId(dedupKey);
  const tenderNumber =
    raw.referenceNumber && raw.referenceNumber.trim()
      ? raw.referenceNumber.trim()
      : "Not Mentioned";

  const briefSynopsis = `${raw.portal} live tender notice from ${raw.department}. Run AI Deep Analysis to extract full BOQ, 12-parameter eligibility, and 58-point Bid Synopsis.`;

  return {
    id,
    tenderNumber,
    portal: raw.portal,
    domain: inferTenderDomain(raw.title),
    title: raw.title.trim(),
    briefSynopsis,
    scopeOfWorkBrief: null,
    department: raw.department,
    location: raw.location || "India",
    state: raw.state || "India",
    estimatedValueLakhs: raw.estimatedValueLakhs ?? null,
    publishedDate: raw.publishedDate ?? null,
    preBidDate: null,
    deadlineDate: raw.submissionDeadline ?? null,
    aiSummary: `Live listing synced from ${raw.portal} (${raw.sourceUrl}). Click "Run AI Deep Analysis" to parse the official PDF and verify exact S1–S7 Startup/SI clauses.`,
    requirements: {
      minAvgTurnoverLakhs: 0,
      minSimilarWorkCount: 0,
      minSingleWorkValueLakhs: 0,
      emdAmountLakhs: raw.emdAmountLakhs ?? null,
      pbgPercent: 3,
      bidValidityDays: 90,
      portalHeaderStartupExempt: false,
      portalHeaderMseExempt: false,
      turnoverWaiverAllowed: false,
      experienceWaiverAllowed: false,
      emdWaiverAllowed: false,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: [],
      mandatoryCerts: [],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: true,
      clarificationExplanation:
        "Live portal listing synced without full PDF parsing yet. Run AI Deep Analysis (or upload the RFP PDF) to verify Startup/MSE exemptions and PQ clauses.",
      requiresClassILocalContent: false,
      minNetWorthLakhs: 0,
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [],
    clauses: [],
    updates: (raw.corrigendumTexts ?? []).map((txt, idx) => ({
      id: `${id}-sync-upd-${idx + 1}`,
      date: raw.publishedDate ?? syncedAt.slice(0, 10),
      corrigendumNo: `Portal Notice #${idx + 1}`,
      type: "PQ Clarification",
      summary: txt,
      impactOnStartup: "Neutral",
    })),
    officialDocuments: raw.officialDocuments,
    isLiveSynced: true,
    aiDeepAnalyzed: false,
    sourceUrl: raw.sourceUrl,
    syncedAt,
    dedupKey,
    complianceChecklist: [],
  };
}
