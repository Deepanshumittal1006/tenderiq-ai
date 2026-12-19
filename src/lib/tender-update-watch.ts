import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import {
  CorrigendumUpdate,
  OfficialDocument,
  Tender,
  TenderUpdateWatchStatus,
} from "@/types/tender";

export interface TenderUpdateCheckResult {
  status: TenderUpdateWatchStatus;
  checkedAt: string;
  message: string;
  matchedLiveTenderId: string | null;
  sourceUrl: string | null;
  deadlineDate: string | null;
  deadlineChanged: boolean;
  corrigenda: CorrigendumUpdate[];
  officialDocuments: OfficialDocument[];
}

export async function checkTenderUpdatesOnServer(params: {
  tenderNumber?: string | null;
  sourceUrl?: string | null;
  currentDeadline?: string | null;
  knownDocumentUrls?: string[];
}): Promise<TenderUpdateCheckResult> {
  const res = await fetch("/api/check-tender-updates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => null)) as
    | (TenderUpdateCheckResult & { error?: string })
    | null;

  if (!res.ok) {
    throw new Error(data?.error || "Unable to check tender updates right now.");
  }

  if (!data || !data.status) {
    throw new Error("Unexpected response while checking tender updates.");
  }

  return data;
}

function docDedupKey(doc: OfficialDocument): string {
  return (doc.downloadUrl || doc.fileName || doc.title).trim().toLowerCase();
}

function updateDedupKey(upd: CorrigendumUpdate): string {
  return `${upd.date}|${upd.type}|${upd.summary.trim().toLowerCase()}`;
}

export function mergeUpdateCheckIntoTender(
  tender: Tender,
  result: TenderUpdateCheckResult,
  overrideSourceUrl?: string | null
): {
  updatedTender: Tender;
  addedCorrigendaCount: number;
  addedDocsCount: number;
  deadlineUpdated: boolean;
} {
  const safeUrl =
    sanitizeExternalHttpUrl(result.sourceUrl) ??
    sanitizeExternalHttpUrl(overrideSourceUrl) ??
    sanitizeExternalHttpUrl(tender.sourceUrl) ??
    null;

  const existingUpdKeys = new Set(tender.updates.map(updateDedupKey));
  const newCorrigenda = result.corrigenda.filter((u) => {
    const key = updateDedupKey(u);
    if (existingUpdKeys.has(key)) return false;
    existingUpdKeys.add(key);
    return true;
  });

  const existingDocKeys = new Set(tender.officialDocuments.map(docDedupKey));
  const newDocs = result.officialDocuments.filter((d) => {
    const key = docDedupKey(d);
    if (existingDocKeys.has(key)) return false;
    existingDocKeys.add(key);
    return true;
  });

  const nextDeadline =
    result.deadlineChanged && result.deadlineDate
      ? result.deadlineDate
      : tender.deadlineDate;

  const deadlineUpdated = Boolean(
    result.deadlineChanged &&
      result.deadlineDate &&
      result.deadlineDate !== tender.deadlineDate
  );

  const updatedTender: Tender = {
    ...tender,
    sourceUrl: safeUrl,
    linkedLiveTenderId:
      result.matchedLiveTenderId ?? tender.linkedLiveTenderId ?? null,
    lastUpdateCheckAt: result.checkedAt,
    lastUpdateStatus: result.status,
    deadlineDate: nextDeadline,
    updates:
      newCorrigenda.length > 0
        ? [...newCorrigenda, ...tender.updates]
        : tender.updates,
    officialDocuments:
      newDocs.length > 0
        ? [...tender.officialDocuments, ...newDocs]
        : tender.officialDocuments,
  };

  return {
    updatedTender,
    addedCorrigendaCount: newCorrigenda.length,
    addedDocsCount: newDocs.length,
    deadlineUpdated,
  };
}
