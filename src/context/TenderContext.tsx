"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AlertPreferences,
  BidPipelineEntry,
  BidSynopsisOverrides,
  CompanyProfile,
  CustomTemplate,
  CustomTemplateAnswer,
  EligibilityResult,
  PortalConnectorId,
  PortalSyncLog,
  Tender,
  VaultDocumentItem,
} from "@/types/tender";
import {
  MafRequest,
  MafStatus,
  OemCertification,
  OemMatchResult,
  OemProduct,
  OemProfile,
  WorkspaceEdition,
} from "@/types/oem";
import { DEFAULT_STARTUP_PROFILE } from "@/data/presets";
import { DEFAULT_OEM_PROFILE, INITIAL_MAF_REQUESTS } from "@/data/oem-presets";
import { MOCK_TENDERS } from "@/data/mock-tenders";
import { DEFAULT_VAULT_DOCUMENTS } from "@/lib/document-vault";
import {
  evaluateTenderEligibility,
  getAverageTurnoverLakhs,
} from "@/lib/eligibility-engine";
import { evaluateOemTenderMatch } from "@/lib/oem-matcher";
import { deletePdfBlob } from "@/lib/pdf-storage";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { BID_PIPELINE_META } from "@/lib/pipeline";
import { useToast } from "@/components/ui/ToastProvider";
import {
  LICENSE_TIER_META,
  LicenseTier,
  isSupabaseBrowserConfigured,
  normalizeLicenseTier,
} from "@/lib/supabase/config";

export type NavSection =
  | "all-tenders"
  | "startup-opportunities"
  | "company-profile"
  | "growth-simulator"
  | "tracked-alerts";

export type OemNavSection = "oem-radar" | "oem-catalog" | "oem-maf";

export type DrawerTab =
  | "summary"
  | "synopsis"
  | "eligibility"
  | "docs"
  | "updates"
  | "oem-match";

export interface EvaluatedTender {
  tender: Tender;
  evaluation: EligibilityResult;
}

export interface EvaluatedOemTender {
  tender: Tender;
  match: OemMatchResult;
}

export interface SyncSummary {
  totalFetched: number;
  totalNew: number;
  totalUpdated: number;
  totalStored: number;
  syncedPortals: string[];
  completedAt: string;
}

interface TenderContextValue {
  edition: WorkspaceEdition;
  setEdition: (next: WorkspaceEdition) => void;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  oemNav: OemNavSection;
  setOemNav: (nav: OemNavSection) => void;
  companyProfile: CompanyProfile;
  updateProfile: (next: CompanyProfile) => void;
  avgTurnoverLakhs: number;
  oemProfile: OemProfile;
  updateOemProfile: (next: OemProfile) => void;
  mergeImportedOemData: (payload: {
    legalName?: string | null;
    headquarters?: string | null;
    websiteUrl?: string;
    certifications?: OemCertification[];
    products: OemProduct[];
  }) => void;
  evaluatedOemTenders: EvaluatedOemTender[];
  mafRequests: MafRequest[];
  addMafRequest: (req: Omit<MafRequest, "id" | "updatedDate">) => MafRequest;
  updateMafStatus: (id: string, status: MafStatus) => void;
  deleteMafRequest: (id: string) => void;
  allTenders: Tender[];
  liveTenders: Tender[];
  isLoadingLive: boolean;
  syncLogs: PortalSyncLog[];
  isSyncing: boolean;
  syncError: string;
  syncSummary: SyncSummary | null;
  dismissSyncSummary: () => void;
  refreshLiveTenders: () => Promise<void>;
  syncPortals: (portals?: PortalConnectorId[]) => Promise<void>;
  analyzeLiveTender: (tenderId: string) => Promise<void>;
  evaluatedTenders: EvaluatedTender[];
  addAnalyzedTender: (tender: Tender) => void;
  updateTenderRecord: (
    tenderId: string,
    updater: (prev: Tender) => Tender
  ) => void;
  deleteCustomTender: (tenderId: string) => void;
  trackedIds: string[];
  toggleTrackTender: (tenderId: string) => void;
  selectedTenderId: string | null;
  setSelectedTenderId: (id: string | null) => void;
  selectedDrawerTab: DrawerTab | null;
  setSelectedDrawerTab: (tab: DrawerTab | null) => void;
  openTenderTab: (id: string, tab?: DrawerTab) => void;
  selectedItem: EvaluatedTender | null;
  selectedOemItem: EvaluatedOemTender | null;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  preparedBy: string;
  setPreparedBy: (name: string) => void;
  synopsisOverrides: Record<string, BidSynopsisOverrides>;
  updateSynopsisOverrides: (
    tenderId: string,
    patch: BidSynopsisOverrides
  ) => void;
  customTemplates: CustomTemplate[];
  addCustomTemplate: (template: CustomTemplate) => void;
  removeCustomTemplate: (templateId: string) => void;
  customAnswersMap: Record<string, CustomTemplateAnswer[]>;
  saveCustomAnswers: (
    tenderId: string,
    templateId: string,
    answers: CustomTemplateAnswer[]
  ) => void;
  authUser: { id: string; email: string | null } | null;
  isAdmin: boolean;
  supabaseConfigured: boolean;
  licenseTier: LicenseTier;
  signOut: () => Promise<void>;
  alertPreferences: AlertPreferences;
  updateAlertPreferences: (patch: Partial<AlertPreferences>) => void;
  pipelineEntries: Record<string, BidPipelineEntry>;
  updatePipelineEntry: (
    tenderId: string,
    patch: Partial<BidPipelineEntry>
  ) => void;
  vaultDocuments: VaultDocumentItem[];
  updateVaultDocument: (id: string, patch: Partial<VaultDocumentItem>) => void;
}

const EDITION_STORAGE_KEY = "tenderiq_workspace_edition_v1";
const OEM_PROFILE_STORAGE_KEY = "tenderiq_oem_profile_v1";
const OEM_MAFS_STORAGE_KEY = "tenderiq_oem_mafs_v1";
const PROFILE_STORAGE_KEY = "tenderiq_company_profile_v1";
const TRACKED_STORAGE_KEY = "tenderiq_tracked_ids_v1";
const CUSTOM_TENDERS_STORAGE_KEY = "tenderiq_custom_tenders_v1";
const PREPARED_BY_STORAGE_KEY = "tenderiq_prepared_by_v1";
const SYNOPSIS_OVERRIDES_STORAGE_KEY = "tenderiq_synopsis_overrides_v1";
const CUSTOM_TEMPLATES_STORAGE_KEY = "tenderiq_custom_templates_v1";
const CUSTOM_ANSWERS_STORAGE_KEY = "tenderiq_custom_answers_v1";
const ALERT_PREFS_STORAGE_KEY = "tenderiq_alert_preferences_v1";
const PIPELINE_STORAGE_KEY = "tenderiq_pipeline_entries_v1";
const DOCUMENT_VAULT_STORAGE_KEY = "tenderiq_document_vault_v1";

const DEFAULT_ALERT_PREFS: AlertPreferences = {
  emailAlertsEnabled: false,
  alertEmail: "",
  frequency: "daily",
  includeCorrigenda: true,
  minMatchOnly: true,
  lastAlertSentAt: null,
};

const DEFAULT_TRACKED = ["tnd-01", "tnd-02", "tnd-04", "tnd-06"];
const EMPTY_TENDERS: Tender[] = [];
const EMPTY_OVERRIDES: Record<string, BidSynopsisOverrides> = {};
const EMPTY_TEMPLATES: CustomTemplate[] = [];
const EMPTY_ANSWERS_MAP: Record<string, CustomTemplateAnswer[]> = {};
const EMPTY_PIPELINE: Record<string, BidPipelineEntry> = {};

function createLocalStorageStore<T>(
  key: string,
  fallback: T,
  validate: (val: unknown) => val is T
) {
  let cachedRaw: string | null = null;
  let cachedValue: T = fallback;
  const listeners = new Set<() => void>();

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  const getSnapshot = (): T => {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      if (raw === cachedRaw) return cachedValue;
      const parsed: unknown = JSON.parse(raw);
      if (validate(parsed)) {
        cachedRaw = raw;
        cachedValue = parsed;
        return cachedValue;
      }
    } catch {
      // Ignore malformed JSON
    }
    return fallback;
  };

  const getServerSnapshot = (): T => fallback;

  const setValue = (next: T) => {
    const raw = JSON.stringify(next);
    cachedRaw = raw;
    cachedValue = next;
    try {
      window.localStorage.setItem(key, raw);
    } catch {
      // Ignore storage quota errors
    }
    listeners.forEach((l) => l());
  };

  return { subscribe, getSnapshot, getServerSnapshot, setValue };
}

const editionStore = createLocalStorageStore<WorkspaceEdition>(
  EDITION_STORAGE_KEY,
  "bidder",
  (v): v is WorkspaceEdition => v === "bidder" || v === "oem"
);

const oemProfileStore = createLocalStorageStore<OemProfile>(
  OEM_PROFILE_STORAGE_KEY,
  DEFAULT_OEM_PROFILE,
  (v): v is OemProfile =>
    Boolean(v && typeof v === "object" && "legalName" in v)
);

const oemMafsStore = createLocalStorageStore<MafRequest[]>(
  OEM_MAFS_STORAGE_KEY,
  INITIAL_MAF_REQUESTS,
  (v): v is MafRequest[] => Array.isArray(v)
);

const profileStore = createLocalStorageStore<CompanyProfile>(
  PROFILE_STORAGE_KEY,
  DEFAULT_STARTUP_PROFILE,
  (v): v is CompanyProfile =>
    Boolean(v && typeof v === "object" && "companyName" in v)
);

const trackedStore = createLocalStorageStore<string[]>(
  TRACKED_STORAGE_KEY,
  DEFAULT_TRACKED,
  (v): v is string[] => Array.isArray(v)
);

const customTendersStore = createLocalStorageStore<Tender[]>(
  CUSTOM_TENDERS_STORAGE_KEY,
  EMPTY_TENDERS,
  (v): v is Tender[] => Array.isArray(v)
);

const preparedByStore = createLocalStorageStore<string>(
  PREPARED_BY_STORAGE_KEY,
  "Founder & Bid Team",
  (v): v is string => typeof v === "string"
);

const synopsisOverridesStore = createLocalStorageStore<
  Record<string, BidSynopsisOverrides>
>(
  SYNOPSIS_OVERRIDES_STORAGE_KEY,
  EMPTY_OVERRIDES,
  (v): v is Record<string, BidSynopsisOverrides> =>
    Boolean(v && typeof v === "object" && !Array.isArray(v))
);

const customTemplatesStore = createLocalStorageStore<CustomTemplate[]>(
  CUSTOM_TEMPLATES_STORAGE_KEY,
  EMPTY_TEMPLATES,
  (v): v is CustomTemplate[] => Array.isArray(v)
);

const vaultDocumentsStore = createLocalStorageStore<VaultDocumentItem[]>(
  DOCUMENT_VAULT_STORAGE_KEY,
  DEFAULT_VAULT_DOCUMENTS,
  (v): v is VaultDocumentItem[] => Array.isArray(v)
);

const pipelineStore = createLocalStorageStore<
  Record<string, BidPipelineEntry>
>(
  PIPELINE_STORAGE_KEY,
  EMPTY_PIPELINE,
  (v): v is Record<string, BidPipelineEntry> =>
    Boolean(v && typeof v === "object" && !Array.isArray(v))
);

const customAnswersStore = createLocalStorageStore<
  Record<string, CustomTemplateAnswer[]>
>(
  CUSTOM_ANSWERS_STORAGE_KEY,
  EMPTY_ANSWERS_MAP,
  (v): v is Record<string, CustomTemplateAnswer[]> =>
    Boolean(v && typeof v === "object" && !Array.isArray(v))
);

const alertPrefsStore = createLocalStorageStore<AlertPreferences>(
  ALERT_PREFS_STORAGE_KEY,
  DEFAULT_ALERT_PREFS,
  (v): v is AlertPreferences =>
    Boolean(v && typeof v === "object" && "emailAlertsEnabled" in v)
);

const TenderContext = createContext<TenderContextValue | undefined>(undefined);

export function TenderProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [activeNav, setActiveNav] = useState<NavSection>(
    "startup-opportunities"
  );
  const [oemNav, setOemNav] = useState<OemNavSection>("oem-radar");
  const [selectedTenderId, setSelectedTenderIdState] = useState<string | null>(
    null
  );
  const [selectedDrawerTab, setSelectedDrawerTab] = useState<DrawerTab | null>(
    null
  );
  const setSelectedTenderId = useCallback((id: string | null) => {
    setSelectedDrawerTab(null);
    setSelectedTenderIdState(id);
  }, []);
  const openTenderTab = useCallback((id: string, tab?: DrawerTab) => {
    setSelectedDrawerTab(tab ?? null);
    setSelectedTenderIdState(id);
  }, []);
  const [globalSearch, setGlobalSearch] = useState("");
  const [liveTenders, setLiveTenders] = useState<Tender[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState(true);
  const [syncLogs, setSyncLogs] = useState<PortalSyncLog[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(null);
  const syncLockRef = useRef(false);
  const [authUser, setAuthUser] = useState<{
    id: string;
    email: string | null;
  } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [licenseTier, setLicenseTier] = useState<LicenseTier>("enterprise");
  const supabaseConfigured = isSupabaseBrowserConfigured();
  const workspaceSyncTimerRef = useRef<number | null>(null);

  const refreshLiveTenders = useCallback(async () => {
    try {
      const res = await fetch("/api/live-tenders");
      if (!res.ok) return;
      const data = (await res.json()) as {
        tenders?: Tender[];
        logs?: PortalSyncLog[];
      };
      if (Array.isArray(data.tenders)) setLiveTenders(data.tenders);
      if (Array.isArray(data.logs)) setSyncLogs(data.logs);
    } catch {
      // Offline / initial fallback
    } finally {
      setIsLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/live-tenders")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tenders?: Tender[]; logs?: PortalSyncLog[] } | null) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.tenders)) setLiveTenders(data.tenders);
        if (Array.isArray(data.logs)) setSyncLogs(data.logs);
      })
      .catch(() => {
        // Offline / initial fallback
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLive(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let cancelled = false;

    fetch("/api/workspace")
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          configured?: boolean;
          user?: { id: string; email: string | null } | null;
          isAdmin?: boolean;
          workspace?: {
            licenseTier?: LicenseTier;
            companyProfile?: CompanyProfile | null;
            oemProfile?: OemProfile | null;
            customTenders?: Tender[] | null;
            trackedIds?: string[] | null;
            customTemplate?: {
              preparedBy?: string;
              synopsisOverrides?: Record<string, BidSynopsisOverrides>;
              customTemplates?: CustomTemplate[];
              customAnswersMap?: Record<string, CustomTemplateAnswer[]>;
              pipelineEntries?: Record<string, BidPipelineEntry>;
              vaultDocuments?: VaultDocumentItem[];
            } | null;
            mafRequests?: MafRequest[] | null;
            alertPreferences?: Partial<AlertPreferences> | null;
          } | null;
        };
      })
      .then((data) => {
        if (cancelled || !data?.user || !data.workspace) return;
        setAuthUser(data.user);
        setIsAdmin(Boolean(data.isAdmin));
        const tier = normalizeLicenseTier(data.workspace.licenseTier);
        setLicenseTier(tier);

        const meta = LICENSE_TIER_META[tier];
        const curEdition = editionStore.getSnapshot();
        if (!meta.allowOem && curEdition === "oem") {
          editionStore.setValue("bidder");
        } else if (!meta.allowBidder && curEdition === "bidder") {
          editionStore.setValue("oem");
        }

        const ws = data.workspace;
        if (ws.companyProfile && typeof ws.companyProfile === "object") {
          profileStore.setValue(ws.companyProfile);
        }
        if (ws.oemProfile && typeof ws.oemProfile === "object") {
          oemProfileStore.setValue(ws.oemProfile);
        }
        if (Array.isArray(ws.customTenders)) {
          customTendersStore.setValue(ws.customTenders);
        }
        if (Array.isArray(ws.trackedIds)) {
          trackedStore.setValue(ws.trackedIds);
        }
        if (Array.isArray(ws.mafRequests)) {
          oemMafsStore.setValue(ws.mafRequests);
        }
        if (ws.customTemplate && typeof ws.customTemplate === "object") {
          if (typeof ws.customTemplate.preparedBy === "string") {
            preparedByStore.setValue(ws.customTemplate.preparedBy);
          }
          if (ws.customTemplate.synopsisOverrides) {
            synopsisOverridesStore.setValue(ws.customTemplate.synopsisOverrides);
          }
          if (Array.isArray(ws.customTemplate.customTemplates)) {
            customTemplatesStore.setValue(ws.customTemplate.customTemplates);
          }
          if (ws.customTemplate.customAnswersMap) {
            customAnswersStore.setValue(ws.customTemplate.customAnswersMap);
          }
          if (ws.customTemplate.pipelineEntries) {
            pipelineStore.setValue(ws.customTemplate.pipelineEntries);
          }
          if (Array.isArray(ws.customTemplate.vaultDocuments)) {
            vaultDocumentsStore.setValue(ws.customTemplate.vaultDocuments);
          }
        }
        if (ws.alertPreferences && typeof ws.alertPreferences === "object") {
          alertPrefsStore.setValue({
            ...DEFAULT_ALERT_PREFS,
            ...ws.alertPreferences,
            alertEmail: ws.alertPreferences.alertEmail || data.user.email || "",
          });
        } else if (data.user.email && !alertPrefsStore.getSnapshot().alertEmail) {
          alertPrefsStore.setValue({
            ...alertPrefsStore.getSnapshot(),
            alertEmail: data.user.email,
          });
        }
      })
      .catch(() => {
        // Offline or unauthenticated
      });

    return () => {
      cancelled = true;
    };
  }, [supabaseConfigured]);

  const scheduleWorkspaceSync = useCallback(() => {
    if (!authUser) return;
    if (workspaceSyncTimerRef.current !== null) {
      window.clearTimeout(workspaceSyncTimerRef.current);
    }
    workspaceSyncTimerRef.current = window.setTimeout(() => {
      void fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyProfile: profileStore.getSnapshot(),
          oemProfile: oemProfileStore.getSnapshot(),
          customTenders: customTendersStore.getSnapshot(),
          trackedIds: trackedStore.getSnapshot(),
          mafRequests: oemMafsStore.getSnapshot(),
          customTemplate: {
            preparedBy: preparedByStore.getSnapshot(),
            synopsisOverrides: synopsisOverridesStore.getSnapshot(),
            customTemplates: customTemplatesStore.getSnapshot(),
            customAnswersMap: customAnswersStore.getSnapshot(),
            pipelineEntries: pipelineStore.getSnapshot(),
            vaultDocuments: vaultDocumentsStore.getSnapshot(),
          },
          alertPreferences: alertPrefsStore.getSnapshot(),
        }),
      }).catch(() => {});
    }, 600);
  }, [authUser]);

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setAuthUser(null);
    setIsAdmin(false);
    setLicenseTier("enterprise");
  }, []);

  const edition = useSyncExternalStore(
    editionStore.subscribe,
    editionStore.getSnapshot,
    editionStore.getServerSnapshot
  );

  const oemProfile = useSyncExternalStore(
    oemProfileStore.subscribe,
    oemProfileStore.getSnapshot,
    oemProfileStore.getServerSnapshot
  );

  const mafRequests = useSyncExternalStore(
    oemMafsStore.subscribe,
    oemMafsStore.getSnapshot,
    oemMafsStore.getServerSnapshot
  );

  const companyProfile = useSyncExternalStore(
    profileStore.subscribe,
    profileStore.getSnapshot,
    profileStore.getServerSnapshot
  );

  const trackedIds = useSyncExternalStore(
    trackedStore.subscribe,
    trackedStore.getSnapshot,
    trackedStore.getServerSnapshot
  );

  const customTenders = useSyncExternalStore(
    customTendersStore.subscribe,
    customTendersStore.getSnapshot,
    customTendersStore.getServerSnapshot
  );

  const preparedBy = useSyncExternalStore(
    preparedByStore.subscribe,
    preparedByStore.getSnapshot,
    preparedByStore.getServerSnapshot
  );

  const synopsisOverrides = useSyncExternalStore(
    synopsisOverridesStore.subscribe,
    synopsisOverridesStore.getSnapshot,
    synopsisOverridesStore.getServerSnapshot
  );

  const customTemplates = useSyncExternalStore(
    customTemplatesStore.subscribe,
    customTemplatesStore.getSnapshot,
    customTemplatesStore.getServerSnapshot
  );

  const customAnswersMap = useSyncExternalStore(
    customAnswersStore.subscribe,
    customAnswersStore.getSnapshot,
    customAnswersStore.getServerSnapshot
  );

  const alertPreferences = useSyncExternalStore(
    alertPrefsStore.subscribe,
    alertPrefsStore.getSnapshot,
    alertPrefsStore.getServerSnapshot
  );

  const pipelineEntries = useSyncExternalStore(
    pipelineStore.subscribe,
    pipelineStore.getSnapshot,
    pipelineStore.getServerSnapshot
  );

  const updatePipelineEntry = useCallback(
    (tenderId: string, patch: Partial<BidPipelineEntry>) => {
      const current = pipelineStore.getSnapshot();
      const existing = current[tenderId];
      const next: BidPipelineEntry = {
        status: patch.status ?? existing?.status ?? "new",
        owner: patch.owner ?? existing?.owner ?? "",
        note: patch.note ?? existing?.note ?? "",
        updatedAt: new Date().toISOString(),
      };
      pipelineStore.setValue({ ...current, [tenderId]: next });
      scheduleWorkspaceSync();
      if (patch.status) {
        const label =
          patch.status === "new"
            ? "New"
            : BID_PIPELINE_META[patch.status]?.cardLabel ?? patch.status;
        showToast(`Pipeline updated: ${label}`);
      }
    },
    [scheduleWorkspaceSync, showToast]
  );

  const vaultDocuments = useSyncExternalStore(
    vaultDocumentsStore.subscribe,
    vaultDocumentsStore.getSnapshot,
    vaultDocumentsStore.getServerSnapshot
  );

  const updateVaultDocument = useCallback(
    (id: string, patch: Partial<VaultDocumentItem>) => {
      const current = vaultDocumentsStore.getSnapshot();
      const next = current.map((doc) =>
        doc.id === id
          ? {
              ...doc,
              ...patch,
              updatedAt: new Date().toISOString(),
            }
          : doc
      );
      vaultDocumentsStore.setValue(next);
      scheduleWorkspaceSync();
      if (patch.hasFile === true) {
        showToast("Document marked Ready");
      } else if (patch.hasFile === false) {
        showToast("Document status cleared", "info");
      }
    },
    [scheduleWorkspaceSync, showToast]
  );

  const syncPortals = useCallback(async (portals?: PortalConnectorId[]) => {
    if (syncLockRef.current) return;
    syncLockRef.current = true;
    setIsSyncing(true);
    setSyncError("");
    setSyncSummary(null);
    try {
      const res = await fetch("/api/sync-portals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(portals ? { portals } : {}),
      });
      const data = (await res.json()) as {
        tenders?: Tender[];
        logs?: PortalSyncLog[];
        summary?: {
          totalFetched?: number;
          totalNew?: number;
          totalUpdated?: number;
          totalStored?: number;
          syncedPortals?: string[];
        };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Sync failed (HTTP ${res.status}).`);
      }
      if (Array.isArray(data.tenders)) setLiveTenders(data.tenders);
      if (Array.isArray(data.logs)) setSyncLogs(data.logs);
      const syncedNames =
        data.summary?.syncedPortals && data.summary.syncedPortals.length > 0
          ? data.summary.syncedPortals
          : (data.logs ?? [])
              .filter((l) => l.status === "synced" && l.fetchedCount > 0)
              .map((l) => l.portal);
      setSyncSummary({
        totalFetched: data.summary?.totalFetched ?? 0,
        totalNew: data.summary?.totalNew ?? 0,
        totalUpdated: data.summary?.totalUpdated ?? 0,
        totalStored: data.summary?.totalStored ?? data.tenders?.length ?? 0,
        syncedPortals: syncedNames,
        completedAt: new Date().toISOString(),
      });
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : "Failed to synchronize portals."
      );
    } finally {
      syncLockRef.current = false;
      setIsSyncing(false);
    }
  }, []);

  const dismissSyncSummary = useCallback(() => {
    setSyncSummary(null);
  }, []);

  const analyzeLiveTender = useCallback(
    async (tenderId: string) => {
      const res = await fetch("/api/analyze-live-tender", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenderId, profile: companyProfile }),
      });
      let data: { tender?: Tender; error?: string } = {};
      try {
        data = (await res.json()) as { tender?: Tender; error?: string };
      } catch {
        throw new Error(`Server returned HTTP ${res.status}.`);
      }
      if (!res.ok || !data.tender) {
        throw new Error(data.error || `Analysis failed (HTTP ${res.status}).`);
      }
      setLiveTenders((prev) =>
        prev.map((t) => (t.id === data.tender!.id ? data.tender! : t))
      );
    },
    [companyProfile]
  );

  const allTenders = useMemo(
    () => [...customTenders, ...liveTenders, ...MOCK_TENDERS],
    [customTenders, liveTenders]
  );

  const setEdition = (next: WorkspaceEdition) => {
    const meta = LICENSE_TIER_META[licenseTier];
    if (next === "oem" && !meta.allowOem) return;
    if (next === "bidder" && !meta.allowBidder) return;
    editionStore.setValue(next);
  };

  const updateOemProfile = (next: OemProfile) => {
    oemProfileStore.setValue(next);
    scheduleWorkspaceSync();
  };

  const mergeImportedOemData = (payload: {
    legalName?: string | null;
    headquarters?: string | null;
    websiteUrl?: string;
    certifications?: OemCertification[];
    products: OemProduct[];
  }) => {
    const latest = oemProfileStore.getSnapshot();
    const existingNames = new Set(
      latest.products.map((p) => p.modelName.trim().toLowerCase())
    );
    const addedProducts = payload.products.filter(
      (p) => !existingNames.has(p.modelName.trim().toLowerCase())
    );
    const mergedCerts = Array.from(
      new Set([...latest.certifications, ...(payload.certifications ?? [])])
    );

    oemProfileStore.setValue({
      ...latest,
      legalName: payload.legalName || latest.legalName,
      headquarters: payload.headquarters || latest.headquarters,
      websiteUrl: payload.websiteUrl || latest.websiteUrl,
      certifications: mergedCerts,
      products: [...addedProducts, ...latest.products],
    });
    scheduleWorkspaceSync();
  };

  const addMafRequest = (
    req: Omit<MafRequest, "id" | "updatedDate">
  ): MafRequest => {
    const latest = oemMafsStore.getSnapshot();
    const created: MafRequest = {
      ...req,
      id: `maf-${Date.now()}`,
      updatedDate: new Date().toISOString().slice(0, 10),
    };
    oemMafsStore.setValue([created, ...latest]);
    scheduleWorkspaceSync();
    return created;
  };

  const updateMafStatus = (id: string, status: MafStatus) => {
    const today = new Date().toISOString().slice(0, 10);
    const latest = oemMafsStore.getSnapshot();
    oemMafsStore.setValue(
      latest.map((m) =>
        m.id === id ? { ...m, status, updatedDate: today } : m
      )
    );
    scheduleWorkspaceSync();
  };

  const deleteMafRequest = (id: string) => {
    const latest = oemMafsStore.getSnapshot();
    oemMafsStore.setValue(latest.filter((m) => m.id !== id));
    scheduleWorkspaceSync();
  };

  const updateProfile = (next: CompanyProfile) => {
    profileStore.setValue(next);
    scheduleWorkspaceSync();
  };

  const addAnalyzedTender = (tender: Tender) => {
    const latest = customTendersStore.getSnapshot();
    customTendersStore.setValue([tender, ...latest]);
    scheduleWorkspaceSync();
  };

  const updateTenderRecord = (
    tenderId: string,
    updater: (prev: Tender) => Tender
  ) => {
    const latestCustom = customTendersStore.getSnapshot();
    if (latestCustom.some((t) => t.id === tenderId)) {
      customTendersStore.setValue(
        latestCustom.map((t) => (t.id === tenderId ? updater(t) : t))
      );
      scheduleWorkspaceSync();
      return;
    }

    setLiveTenders((prev) =>
      prev.map((t) => (t.id === tenderId ? updater(t) : t))
    );
  };

  const deleteCustomTender = (tenderId: string) => {
    const latestCustom = customTendersStore.getSnapshot();
    const removed = latestCustom.find((t) => t.id === tenderId);
    if (removed) {
      for (const doc of removed.officialDocuments) {
        if (doc.blobKey) {
          void deletePdfBlob(doc.blobKey);
        }
      }
    }

    customTendersStore.setValue(
      latestCustom.filter((t) => t.id !== tenderId)
    );
    if (selectedTenderId === tenderId) {
      setSelectedTenderId(null);
    }
    const latestTracked = trackedStore.getSnapshot();
    if (latestTracked.includes(tenderId)) {
      trackedStore.setValue(latestTracked.filter((id) => id !== tenderId));
    }

    const latestOverrides = synopsisOverridesStore.getSnapshot();
    if (tenderId in latestOverrides) {
      const nextOverrides = { ...latestOverrides };
      delete nextOverrides[tenderId];
      synopsisOverridesStore.setValue(nextOverrides);
    }

    const latestAnswers = customAnswersStore.getSnapshot();
    const answerKeys = Object.keys(latestAnswers);
    if (answerKeys.some((k) => k.startsWith(`${tenderId}:`))) {
      const nextAnswers = { ...latestAnswers };
      for (const k of answerKeys) {
        if (k.startsWith(`${tenderId}:`)) delete nextAnswers[k];
      }
      customAnswersStore.setValue(nextAnswers);
    }
    scheduleWorkspaceSync();
  };

  const toggleTrackTender = (tenderId: string) => {
    const latest = trackedStore.getSnapshot();
    const exists = latest.includes(tenderId);
    const next = exists
      ? latest.filter((id) => id !== tenderId)
      : [...latest, tenderId];
    trackedStore.setValue(next);
    scheduleWorkspaceSync();
    showToast(
      exists ? "Removed from bookmarks" : "Tender bookmarked",
      exists ? "info" : "success"
    );
  };

  const setPreparedBy = (name: string) => {
    preparedByStore.setValue(name);
    scheduleWorkspaceSync();
  };

  const updateSynopsisOverrides = (
    tenderId: string,
    patch: BidSynopsisOverrides
  ) => {
    const latest = synopsisOverridesStore.getSnapshot();
    const current = latest[tenderId] ?? {};
    synopsisOverridesStore.setValue({
      ...latest,
      [tenderId]: { ...current, ...patch },
    });
    scheduleWorkspaceSync();
  };

  const addCustomTemplate = (template: CustomTemplate) => {
    const latest = customTemplatesStore.getSnapshot();
    customTemplatesStore.setValue([template, ...latest]);
    scheduleWorkspaceSync();
  };

  const removeCustomTemplate = (templateId: string) => {
    const latest = customTemplatesStore.getSnapshot();
    customTemplatesStore.setValue(
      latest.filter((t) => t.id !== templateId)
    );
    const latestAnswers = customAnswersStore.getSnapshot();
    const answerKeys = Object.keys(latestAnswers);
    if (answerKeys.some((k) => k.endsWith(`:${templateId}`))) {
      const nextAnswers = { ...latestAnswers };
      for (const k of answerKeys) {
        if (k.endsWith(`:${templateId}`)) delete nextAnswers[k];
      }
      customAnswersStore.setValue(nextAnswers);
    }
    scheduleWorkspaceSync();
  };

  const saveCustomAnswers = (
    tenderId: string,
    templateId: string,
    answers: CustomTemplateAnswer[]
  ) => {
    const latest = customAnswersStore.getSnapshot();
    customAnswersStore.setValue({
      ...latest,
      [`${tenderId}:${templateId}`]: answers,
    });
    scheduleWorkspaceSync();
  };

  const updateAlertPreferences = (patch: Partial<AlertPreferences>) => {
    const latest = alertPrefsStore.getSnapshot();
    alertPrefsStore.setValue({ ...latest, ...patch });
    scheduleWorkspaceSync();
  };

  const evaluatedTenders = useMemo<EvaluatedTender[]>(() => {
    return allTenders.map((tender) => ({
      tender,
      evaluation: evaluateTenderEligibility(tender, companyProfile),
    }));
  }, [allTenders, companyProfile]);

  const evaluatedOemTenders = useMemo<EvaluatedOemTender[]>(() => {
    return allTenders.map((tender) => ({
      tender,
      match: evaluateOemTenderMatch(tender, oemProfile),
    }));
  }, [allTenders, oemProfile]);

  const selectedItem = useMemo(() => {
    if (!selectedTenderId) return null;
    return (
      evaluatedTenders.find((item) => item.tender.id === selectedTenderId) ??
      null
    );
  }, [evaluatedTenders, selectedTenderId]);

  const selectedOemItem = useMemo(() => {
    if (!selectedTenderId) return null;
    return (
      evaluatedOemTenders.find((item) => item.tender.id === selectedTenderId) ??
      null
    );
  }, [evaluatedOemTenders, selectedTenderId]);

  const avgTurnoverLakhs = useMemo(
    () => getAverageTurnoverLakhs(companyProfile),
    [companyProfile]
  );

  return (
    <TenderContext.Provider
      value={{
        edition,
        setEdition,
        activeNav,
        setActiveNav,
        oemNav,
        setOemNav,
        companyProfile,
        updateProfile,
        avgTurnoverLakhs,
        oemProfile,
        updateOemProfile,
        mergeImportedOemData,
        evaluatedOemTenders,
        mafRequests,
        addMafRequest,
        updateMafStatus,
        deleteMafRequest,
        allTenders,
        liveTenders,
        isLoadingLive,
        syncLogs,
        isSyncing,
        syncError,
        syncSummary,
        dismissSyncSummary,
        refreshLiveTenders,
        syncPortals,
        analyzeLiveTender,
        evaluatedTenders,
        addAnalyzedTender,
        updateTenderRecord,
        deleteCustomTender,
        trackedIds,
        toggleTrackTender,
        selectedTenderId,
        setSelectedTenderId,
        selectedDrawerTab,
        setSelectedDrawerTab,
        openTenderTab,
        selectedItem,
        selectedOemItem,
        globalSearch,
        setGlobalSearch,
        preparedBy,
        setPreparedBy,
        synopsisOverrides,
        updateSynopsisOverrides,
        customTemplates,
        addCustomTemplate,
        removeCustomTemplate,
        customAnswersMap,
        saveCustomAnswers,
        authUser,
        isAdmin,
        supabaseConfigured,
        licenseTier,
        signOut,
        alertPreferences,
        updateAlertPreferences,
        pipelineEntries,
        updatePipelineEntry,
        vaultDocuments,
        updateVaultDocument,
      }}
    >
      {children}
    </TenderContext.Provider>
  );
}

export function useTenderContext() {
  const ctx = useContext(TenderContext);
  if (!ctx) {
    throw new Error("useTenderContext must be used inside TenderProvider");
  }
  return ctx;
}
