import { NextRequest, NextResponse } from "next/server";
import { buildDefaultSyncLogs } from "@/lib/connectors";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { jsonTenderStore } from "@/lib/storage/tender-store";

export async function GET(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "live-tenders", 60, 60_000);
  if (limited) return limited;

  try {
    const [tenders, storedLogs] = await Promise.all([
      jsonTenderStore.getLiveTenders(),
      jsonTenderStore.getSyncLogs(),
    ]);

    const defaults = buildDefaultSyncLogs();
    const byId = new Map(storedLogs.map((l) => [l.connectorId, l]));
    const logs = defaults.map((d) => byId.get(d.connectorId) ?? d);

    return NextResponse.json({ tenders, logs });
  } catch (err) {
    console.error("[/api/live-tenders] Error:", err);
    return NextResponse.json(
      { error: "Failed to read live tenders store." },
      { status: 500 }
    );
  }
}
