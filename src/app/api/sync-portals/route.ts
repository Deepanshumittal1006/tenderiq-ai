import { NextRequest, NextResponse } from "next/server";
import {
  ALL_CONNECTORS,
  PORTAL_CONNECTORS,
  buildDefaultSyncLogs,
} from "@/lib/connectors";
import {
  SyncInProgressError,
  runHybridPortalSync,
} from "@/lib/connectors/hybrid-sync";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { SyncPortalsBodySchema } from "@/lib/security/validation";
import {
  SupabaseStoreError,
  jsonTenderStore,
} from "@/lib/storage/tender-store";
import { mergeIncomingLiveTenders } from "@/lib/sync/dedup";
import { PortalConnectorId, PortalSyncLog } from "@/types/tender";

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "sync-portals", 10, 60_000);
  if (limited) return limited;

  try {
    let selectedIds: PortalConnectorId[] | null = null;
    const rawText = (await req.text()).trim();
    if (rawText.length > 0) {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        return NextResponse.json(
          { error: "Invalid JSON request body." },
          { status: 400 }
        );
      }
      const parsed = SyncPortalsBodySchema.safeParse(parsedJson);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid portal filter payload." },
          { status: 400 }
        );
      }
      if (parsed.data.portals && parsed.data.portals.length > 0) {
        selectedIds = parsed.data.portals.filter(
          (id): id is PortalConnectorId => id in PORTAL_CONNECTORS
        );
      }
    }

    const results = await runHybridPortalSync(selectedIds);

    const existingTenders = await jsonTenderStore.getLiveTenders();
    const existingLogs = await jsonTenderStore.getSyncLogs();
    const logMap = new Map(
      buildDefaultSyncLogs().map((d) => [d.connectorId, d])
    );
    for (const prev of existingLogs) {
      logMap.set(prev.connectorId, prev);
    }

    let workingTenders = existingTenders;
    let totalFetched = 0;
    let totalNew = 0;
    let totalUpdated = 0;
    const syncedPortals: string[] = [];

    for (const result of results) {
      totalFetched += result.tenders.length;
      if (result.status === "synced" && result.tenders.length > 0) {
        syncedPortals.push(result.portal);
      }

      let newCount = 0;
      let updatedCount = 0;
      if (result.tenders.length > 0) {
        const merged = mergeIncomingLiveTenders(
          workingTenders,
          result.tenders,
          result.syncedAt
        );
        workingTenders = merged.mergedTenders;
        newCount = merged.newCount;
        updatedCount = merged.updatedCount;
        totalNew += newCount;
        totalUpdated += updatedCount;
      }

      const log: PortalSyncLog = {
        connectorId: result.connectorId,
        portal: result.portal,
        name: result.name,
        sourceUrl: result.sourceUrl,
        status: result.status,
        lastSyncedAt: result.syncedAt,
        fetchedCount: result.tenders.length,
        newCount,
        updatedCount,
        message: result.message,
      };
      logMap.set(result.connectorId, log);
    }

    const updatedLogs = ALL_CONNECTORS.map((c) => logMap.get(c.id)!);

    await Promise.all([
      jsonTenderStore.saveLiveTenders(workingTenders),
      jsonTenderStore.saveSyncLogs(updatedLogs),
    ]);

    return NextResponse.json({
      tenders: workingTenders,
      logs: updatedLogs,
      summary: {
        totalFetched,
        totalNew,
        totalUpdated,
        totalStored: workingTenders.length,
        syncedPortals,
      },
    });
  } catch (err) {
    if (err instanceof SyncInProgressError) {
      return NextResponse.json(
        { error: "Sync already in progress. Please wait for the active crawl to finish." },
        { status: 409 }
      );
    }
    console.error("[/api/sync-portals] Error:", err);
    if (err instanceof SupabaseStoreError) {
      return NextResponse.json(
        { error: "Failed to persist synchronized portal data." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Failed to synchronize portals." },
      { status: 500 }
    );
  }
}
