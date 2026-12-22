import { NextRequest, NextResponse } from "next/server";
import { ALL_CONNECTORS, buildDefaultSyncLogs } from "@/lib/connectors";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { NormalizedLiveTender } from "@/lib/connectors/types";
import { authorizeIngestRequest } from "@/lib/security/auth";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import {
  IngestFeedBodySchema,
  sanitizeFileName,
} from "@/lib/security/validation";
import {
  SupabaseStoreError,
  jsonTenderStore,
} from "@/lib/storage/tender-store";
import { mergeIncomingLiveTenders } from "@/lib/sync/dedup";
import { OfficialDocument, PortalName } from "@/types/tender";

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "ingest-feed", 30, 60_000);
  if (limited) return limited;

  const providedKey =
    req.headers.get("x-api-key")?.trim() ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();

  const authCheck = authorizeIngestRequest({
    providedKey,
    expectedKey: process.env.INGEST_API_KEY,
    nodeEnv: process.env.NODE_ENV,
  });
  if (!authCheck.ok) {
    return NextResponse.json(
      { error: authCheck.error },
      { status: authCheck.status }
    );
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400 }
      );
    }

    const parsed = IngestFeedBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid feed payload schema." },
        { status: 400 }
      );
    }

    const { source, tenders: incomingItems, portalLogs } = parsed.data;
    const syncedAt = new Date().toISOString();
    const normalized: NormalizedLiveTender[] = [];

    for (const item of incomingItems) {
      const portal: PortalName = item.portal ?? "CPPP";
      const sourceUrl =
        sanitizeExternalHttpUrl(item.sourceUrl) ?? "https://eprocure.gov.in";

      const pubDate = parseIndianPortalDate(item.publishedDate ?? null);
      const deadline = parseIndianPortalDate(item.submissionDeadline ?? null);

      const docs: OfficialDocument[] = Array.isArray(item.documents)
        ? item.documents
            .filter((d) => d && (d.downloadUrl || d.fileName || d.title))
            .map((d, i) => {
              const safeDownloadUrl =
                sanitizeExternalHttpUrl(d.downloadUrl, sourceUrl) ?? undefined;
              const rawName =
                d.fileName?.trim() ||
                safeDownloadUrl?.split("/").pop()?.split("?")[0] ||
                "Tender_Document.pdf";
              return {
                id: `feed-doc-${Date.now()}-${i}`,
                title: d.title?.trim() || "Official Tender Document",
                type: d.type ?? "RFP",
                fileName: sanitizeFileName(rawName),
                fileSize: "External Feed",
                publishedDate: parseIndianPortalDate(d.publishedDate) ?? pubDate,
                sourcePortalUrl: sourceUrl,
                downloadUrl: safeDownloadUrl,
              };
            })
        : [];

      normalized.push({
        portal,
        referenceNumber: item.referenceNumber?.trim() || null,
        title: item.title.trim(),
        department: item.department?.trim() || "Government Procuring Entity",
        location: item.location?.trim() || "India",
        state: item.state?.trim() || "India",
        publishedDate: pubDate,
        submissionDeadline: deadline,
        estimatedValueLakhs:
          typeof item.estimatedValueLakhs === "number" &&
          Number.isFinite(item.estimatedValueLakhs)
            ? Math.max(0, item.estimatedValueLakhs)
            : null,
        emdAmountLakhs:
          typeof item.emdAmountLakhs === "number" &&
          Number.isFinite(item.emdAmountLakhs)
            ? Math.max(0, item.emdAmountLakhs)
            : null,
        sourceUrl,
        officialDocuments: docs,
      });
    }

    let inserted = 0;
    let updated = 0;
    const existing = await jsonTenderStore.getLiveTenders();
    let finalTenders = existing;

    if (normalized.length > 0) {
      const merged = mergeIncomingLiveTenders(existing, normalized, syncedAt);
      finalTenders = merged.mergedTenders;
      inserted = merged.newCount;
      updated = merged.updatedCount;
      await jsonTenderStore.saveLiveTenders(finalTenders);
    }

    if (Array.isArray(portalLogs) && portalLogs.length > 0) {
      const existingLogs = await jsonTenderStore.getSyncLogs();
      const logMap = new Map(
        buildDefaultSyncLogs().map((d) => [d.connectorId, d])
      );
      for (const prev of existingLogs) {
        logMap.set(prev.connectorId, prev);
      }
      for (const pl of portalLogs) {
        logMap.set(pl.connectorId, {
          ...pl,
          newCount: pl.newCount ?? 0,
          updatedCount: pl.updatedCount ?? 0,
        });
      }
      await jsonTenderStore.saveSyncLogs(
        ALL_CONNECTORS.map((c) => logMap.get(c.id)!)
      );
    }

    return NextResponse.json({
      source: source || "external-feed",
      inserted,
      updated,
      total: finalTenders.length,
    });
  } catch (err) {
    console.error("[/api/ingest/feed] Error:", err);
    if (err instanceof SupabaseStoreError) {
      return NextResponse.json(
        { error: "Failed to persist tender feed." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Failed to ingest tender feed." },
      { status: 500 }
    );
  }
}
