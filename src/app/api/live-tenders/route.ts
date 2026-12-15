import { NextResponse } from "next/server";
import { buildDefaultSyncLogs } from "@/lib/connectors";
import { jsonTenderStore } from "@/lib/storage/tender-store";

export async function GET() {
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
