import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { PortalConnectorId, PortalName, PortalSyncLog, PortalSyncStatus, Tender } from "@/types/tender";

function resolveDataDir(): string {
  if (process.env.DATA_DIR?.trim()) {
    return path.resolve(process.env.DATA_DIR.trim());
  }
  if (process.env.VERCEL === "1") {
    return path.join(os.tmpdir(), "tenderiq-data");
  }
  return path.join(process.cwd(), ".data");
}

const DATA_DIR = resolveDataDir();
const LIVE_TENDERS_FILE = path.join(DATA_DIR, "live-tenders.json");
const SYNC_LOGS_FILE = path.join(DATA_DIR, "sync-logs.json");

const fileLocks = new Map<string, Promise<void>>();

async function withFileLock<T>(
  filePath: string,
  task: () => Promise<T>
): Promise<T> {
  const prev = fileLocks.get(filePath) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => {
    release = res;
  });
  const tail = prev.then(() => gate);
  fileLocks.set(filePath, tail);

  await prev;
  try {
    return await task();
  } finally {
    release();
    if (fileLocks.get(filePath) === tail) {
      fileLocks.delete(filePath);
    }
  }
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Atomic JSON write via temp file + rename so concurrent requests never corrupt state.
 */
async function writeJsonAtomic<T>(filePath: string, data: T): Promise<void> {
  await ensureDataDir();
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    throw err;
  }
}

export interface TenderRepository {
  getLiveTenders(): Promise<Tender[]>;
  saveLiveTenders(tenders: Tender[]): Promise<void>;
  getLiveTenderById(id: string): Promise<Tender | null>;
  updateLiveTender(updated: Tender): Promise<Tender[]>;
  deleteLiveTender(id: string): Promise<Tender[]>;
  getSyncLogs(): Promise<PortalSyncLog[]>;
  saveSyncLogs(logs: PortalSyncLog[]): Promise<void>;
}

const fileTenderStore: TenderRepository = {
  async getLiveTenders(): Promise<Tender[]> {
    const data = await readJsonFile<Tender[]>(LIVE_TENDERS_FILE, []);
    return Array.isArray(data) ? data : [];
  },

  async saveLiveTenders(tenders: Tender[]): Promise<void> {
    await withFileLock(LIVE_TENDERS_FILE, () =>
      writeJsonAtomic(LIVE_TENDERS_FILE, tenders)
    );
  },

  async getLiveTenderById(id: string): Promise<Tender | null> {
    const all = await this.getLiveTenders();
    return all.find((t) => t.id === id) ?? null;
  },

  async updateLiveTender(updated: Tender): Promise<Tender[]> {
    return withFileLock(LIVE_TENDERS_FILE, async () => {
      const all = await this.getLiveTenders();
      const idx = all.findIndex((t) => t.id === updated.id);
      const next =
        idx >= 0
          ? all.map((t, i) => (i === idx ? updated : t))
          : [updated, ...all];
      await writeJsonAtomic(LIVE_TENDERS_FILE, next);
      return next;
    });
  },

  async deleteLiveTender(id: string): Promise<Tender[]> {
    return withFileLock(LIVE_TENDERS_FILE, async () => {
      const all = await this.getLiveTenders();
      const next = all.filter((t) => t.id !== id);
      await writeJsonAtomic(LIVE_TENDERS_FILE, next);
      return next;
    });
  },

  async getSyncLogs(): Promise<PortalSyncLog[]> {
    const data = await readJsonFile<PortalSyncLog[]>(SYNC_LOGS_FILE, []);
    return Array.isArray(data) ? data : [];
  },

  async saveSyncLogs(logs: PortalSyncLog[]): Promise<void> {
    await withFileLock(SYNC_LOGS_FILE, () =>
      writeJsonAtomic(SYNC_LOGS_FILE, logs)
    );
  },
};

function toLiveTenderRow(t: Tender) {
  return {
    id: t.id,
    portal: t.portal,
    reference_number: t.tenderNumber === "Not Mentioned" ? null : t.tenderNumber,
    title: t.title,
    source_url: t.sourceUrl ?? null,
    data: t,
    updated_at: t.syncedAt ?? new Date().toISOString(),
  };
}

export const jsonTenderStore: TenderRepository = {
  async getLiveTenders(): Promise<Tender[]> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.getLiveTenders();

    const { data, error } = await admin
      .from("live_tenders")
      .select("data")
      .order("updated_at", { ascending: false })
      .limit(500);

    if (error) {
      console.error("[tender-store] Supabase getLiveTenders error:", error.message);
      return fileTenderStore.getLiveTenders();
    }

    return (data ?? [])
      .map((row) => (row as { data?: Tender }).data)
      .filter((t): t is Tender => Boolean(t && t.id));
  },

  async saveLiveTenders(tenders: Tender[]): Promise<void> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.saveLiveTenders(tenders);

    if (tenders.length === 0) return;

    const rows = tenders.map(toLiveTenderRow);
    const chunkSize = 100;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = await admin
        .from("live_tenders")
        .upsert(chunk, { onConflict: "id" });
      if (error) {
        throw new Error(`Supabase live_tenders upsert failed: ${error.message}`);
      }
    }
  },

  async getLiveTenderById(id: string): Promise<Tender | null> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.getLiveTenderById(id);

    const { data, error } = await admin
      .from("live_tenders")
      .select("data")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("[tender-store] Supabase getLiveTenderById error:", error.message);
      return fileTenderStore.getLiveTenderById(id);
    }

    return (data as { data?: Tender } | null)?.data ?? null;
  },

  async updateLiveTender(updated: Tender): Promise<Tender[]> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.updateLiveTender(updated);

    const { error } = await admin
      .from("live_tenders")
      .upsert(toLiveTenderRow(updated), { onConflict: "id" });

    if (error) {
      throw new Error(`Supabase updateLiveTender failed: ${error.message}`);
    }

    return this.getLiveTenders();
  },

  async deleteLiveTender(id: string): Promise<Tender[]> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.deleteLiveTender(id);

    const { error } = await admin.from("live_tenders").delete().eq("id", id);
    if (error) {
      throw new Error(`Supabase deleteLiveTender failed: ${error.message}`);
    }

    return this.getLiveTenders();
  },

  async getSyncLogs(): Promise<PortalSyncLog[]> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.getSyncLogs();

    const { data, error } = await admin.from("sync_logs").select("*");
    if (error) {
      console.error("[tender-store] Supabase getSyncLogs error:", error.message);
      return fileTenderStore.getSyncLogs();
    }

    return (data ?? []).map((r) => {
      const row = r as {
        connector_id: PortalConnectorId;
        portal: PortalName;
        name?: string;
        source_url?: string;
        status: PortalSyncStatus;
        synced_at?: string | null;
        fetched_count?: number;
        new_count?: number;
        updated_count?: number;
        message?: string;
      };
      return {
        connectorId: row.connector_id,
        portal: row.portal,
        name: row.name ?? row.portal,
        sourceUrl: row.source_url ?? "",
        status: row.status,
        lastSyncedAt: row.synced_at ?? null,
        fetchedCount: row.fetched_count ?? 0,
        newCount: row.new_count ?? 0,
        updatedCount: row.updated_count ?? 0,
        message: row.message ?? "",
      };
    });
  },

  async saveSyncLogs(logs: PortalSyncLog[]): Promise<void> {
    const admin = createSupabaseAdminClient();
    if (!admin) return fileTenderStore.saveSyncLogs(logs);

    if (logs.length === 0) return;

    const rows = logs.map((l) => ({
      connector_id: l.connectorId,
      portal: l.portal,
      name: l.name,
      source_url: l.sourceUrl,
      status: l.status,
      fetched_count: l.fetchedCount,
      new_count: l.newCount,
      updated_count: l.updatedCount,
      message: l.message,
      synced_at: l.lastSyncedAt,
    }));

    const { error } = await admin
      .from("sync_logs")
      .upsert(rows, { onConflict: "connector_id" });

    if (error) {
      throw new Error(`Supabase sync_logs upsert failed: ${error.message}`);
    }
  },
};
