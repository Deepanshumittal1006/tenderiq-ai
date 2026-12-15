import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PortalSyncLog, Tender } from "@/types/tender";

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

export const jsonTenderStore: TenderRepository = {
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
