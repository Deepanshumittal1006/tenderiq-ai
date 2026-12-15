import { NormalizedLiveTender } from "@/lib/connectors/types";
import {
  buildDedupKey,
  toStoredLiveTender,
} from "@/lib/connectors/normalize";
import { CorrigendumUpdate, OfficialDocument, Tender } from "@/types/tender";

export interface DedupMergeResult {
  mergedTenders: Tender[];
  newCount: number;
  updatedCount: number;
}

function docIdentity(doc: OfficialDocument): string {
  return (doc.downloadUrl || doc.fileName || doc.title).trim().toLowerCase();
}

export function mergeIncomingLiveTenders(
  existingTenders: Tender[],
  incomingRaw: NormalizedLiveTender[],
  syncedAt: string
): DedupMergeResult {
  const byDedupKey = new Map<string, Tender>();
  const orderedKeys: string[] = [];

  for (const t of existingTenders) {
    const key =
      t.dedupKey ?? buildDedupKey(t.portal, t.tenderNumber, t.title);
    byDedupKey.set(key, t);
    orderedKeys.push(key);
  }

  let newCount = 0;
  let updatedCount = 0;
  const dateStamp = syncedAt.slice(0, 10);

  for (const raw of incomingRaw) {
    const key = buildDedupKey(raw.portal, raw.referenceNumber, raw.title);
    const existing = byDedupKey.get(key);

    if (!existing) {
      const fresh = toStoredLiveTender(raw, syncedAt);
      byDedupKey.set(key, fresh);
      orderedKeys.unshift(key); // Newest synced tenders first
      newCount += 1;
      continue;
    }

    // Check for deadline changes (extensions) or newly published documents/corrigenda
    let changed = false;
    const newUpdates: CorrigendumUpdate[] = [...existing.updates];
    let nextDeadline = existing.deadlineDate;

    if (
      raw.submissionDeadline &&
      raw.submissionDeadline !== existing.deadlineDate
    ) {
      const prevLabel = existing.deadlineDate ?? "Not Mentioned";
      const isExtension =
        !existing.deadlineDate ||
        raw.submissionDeadline > existing.deadlineDate;
      newUpdates.unshift({
        id: `${existing.id}-ext-${Date.now()}-${newUpdates.length}`,
        date: dateStamp,
        corrigendumNo: `Sync Update #${newUpdates.length + 1}`,
        type: "Date Extension",
        summary: `Submission deadline updated from ${prevLabel} to ${raw.submissionDeadline}.`,
        impactOnStartup: isExtension ? "Positive" : "Restrictive",
      });
      nextDeadline = raw.submissionDeadline;
      changed = true;
    }

    const existingDocKeys = new Set(existing.officialDocuments.map(docIdentity));
    const addedDocs: OfficialDocument[] = [];
    for (const doc of raw.officialDocuments) {
      const dk = docIdentity(doc);
      if (!existingDocKeys.has(dk)) {
        existingDocKeys.add(dk);
        addedDocs.push(doc);
      }
    }

    if (addedDocs.length > 0) {
      const hasCorrigendum = addedDocs.some(
        (d) => d.type === "Corrigendum" || d.type === "Pre-Bid Minutes"
      );
      newUpdates.unshift({
        id: `${existing.id}-doc-${Date.now()}-${newUpdates.length}`,
        date: dateStamp,
        corrigendumNo: `Doc Update #${newUpdates.length + 1}`,
        type: hasCorrigendum ? "PQ Clarification" : "BOQ Amendment",
        summary: `New portal document(s) detected: ${addedDocs
          .map((d) => d.title)
          .join(", ")}.`,
        impactOnStartup: "Neutral",
      });
      changed = true;
    }

    if (changed) {
      updatedCount += 1;
    }

    byDedupKey.set(key, {
      ...existing,
      deadlineDate: nextDeadline,
      publishedDate: existing.publishedDate ?? raw.publishedDate ?? null,
      officialDocuments: [...existing.officialDocuments, ...addedDocs],
      updates: newUpdates,
      syncedAt,
    });
  }

  const mergedTenders = orderedKeys
    .map((k) => byDedupKey.get(k))
    .filter((t): t is Tender => Boolean(t));

  return { mergedTenders, newCount, updatedCount };
}
