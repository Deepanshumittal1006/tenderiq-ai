import { runHybridPortalSync } from "../src/lib/connectors/hybrid-sync";
import { NormalizedLiveTender } from "../src/lib/connectors/types";
import { PortalConnectorId, PortalSyncLog } from "../src/types/tender";

try {
  // Node 20.12+ / Node 24 native .env.local loader
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env.local");
  }
} catch {
  // .env.local optional
}

const WATCH_INTERVAL_MS = 1 * 60 * 60 * 1000; // 1 hour
const TARGET_INGEST_URL =
  process.env.INGEST_URL?.trim() ||
  process.env.INGEST_TARGET_URL?.trim() ||
  "http://localhost:3000/api/ingest/feed";

const WORKER_TARGET_IDS: PortalConnectorId[] = [
  "becil",
  "negd",
  "stpi",
  "nicsi",
  "meity",
  "nielit",
  "dic",
  "cdac",
  "cppp",
  "gem",
];

async function runSyncCycle(): Promise<void> {
  console.log(
    `[${new Date().toISOString()}] Starting hybrid live portal sync (Cheerio + Playwright)...`
  );

  const results = await runHybridPortalSync(WORKER_TARGET_IDS);
  const allTenders: NormalizedLiveTender[] = [];
  const seenKeys = new Set<string>();
  const portalLogs: PortalSyncLog[] = [];

  for (const r of results) {
    const docCount = r.tenders.reduce(
      (sum, t) => sum + t.officialDocuments.length,
      0
    );
    console.log(
      `  - ${r.portal}: status=${r.status}, fetched=${r.tenders.length}, docs=${docCount} | ${r.message}`
    );
    for (const tender of r.tenders) {
      const key = `${tender.portal}:${(tender.referenceNumber || tender.title).toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        allTenders.push(tender);
      }
    }
    portalLogs.push({
      connectorId: r.connectorId,
      portal: r.portal,
      name: r.name,
      sourceUrl: r.sourceUrl,
      status: r.status,
      lastSyncedAt: r.syncedAt,
      fetchedCount: r.tenders.length,
      newCount: 0,
      updatedCount: 0,
      message: r.message,
    });
  }

  console.log(
    `  -> Combined deduplicated batch: ${allTenders.length} tender(s) across ${results.length} portal(s).`
  );

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const ingestKey = process.env.INGEST_API_KEY?.trim();
  if (ingestKey) {
    headers["x-api-key"] = ingestKey;
  }

  try {
    const res = await fetch(TARGET_INGEST_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({
        source: "playwright-worker",
        tenders: allTenders.map((t) => ({
          portal: t.portal,
          referenceNumber: t.referenceNumber,
          title: t.title,
          department: t.department,
          location: t.location,
          state: t.state,
          publishedDate: t.publishedDate,
          submissionDeadline: t.submissionDeadline,
          estimatedValueLakhs: t.estimatedValueLakhs,
          emdAmountLakhs: t.emdAmountLakhs,
          sourceUrl: t.sourceUrl,
          documents: t.officialDocuments.map((d) => ({
            title: d.title,
            type: d.type,
            fileName: d.fileName,
            downloadUrl: d.downloadUrl,
            publishedDate: d.publishedDate,
          })),
        })),
        portalLogs,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const data = (await res.json()) as {
      inserted?: number;
      updated?: number;
      total?: number;
      error?: string;
    };

    if (!res.ok) {
      console.error(
        `  ! Ingest API rejected payload (${res.status}): ${data.error || "Unknown error"}`
      );
      return;
    }

    console.log(
      `  ✓ Ingested into ${TARGET_INGEST_URL}: inserted=${data.inserted ?? 0}, updated=${data.updated ?? 0}, totalStored=${data.total ?? 0}`
    );
  } catch (err) {
    console.error(
      `  ! Could not push to ${TARGET_INGEST_URL} (is the Next.js server running?):`,
      err instanceof Error ? err.message : err
    );
  }
}

async function main() {
  const isWatch = process.argv.includes("--watch");
  await runSyncCycle();

  if (!isWatch) {
    return;
  }

  console.log("Watch mode enabled: next sync in 1 hour.");
  const timer = setInterval(() => {
    void runSyncCycle();
  }, WATCH_INTERVAL_MS);

  const shutdown = () => {
    clearInterval(timer);
    console.log("Shutting down Playwright sync worker cleanly.");
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Sync worker fatal error:", err);
  process.exit(1);
});
