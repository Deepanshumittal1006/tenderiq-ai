"use client";

import { useEffect } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import { PortalSyncStatus } from "@/types/tender";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function SyncStatusBadge({ status }: { status: PortalSyncStatus }) {
  switch (status) {
    case "synced":
      return (
        <Badge className="bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]">
          <CheckCircle2 className="h-3 w-3" />
          Synced
        </Badge>
      );
    case "captcha_protected":
      return (
        <Badge className="bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]">
          <ShieldAlert className="h-3 w-3" />
          CAPTCHA Protected
        </Badge>
      );
    case "error":
      return (
        <Badge className="bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]">
          <AlertCircle className="h-3 w-3" />
          Error
        </Badge>
      );
    default:
      return (
        <Badge className="bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]">
          Not Synced
        </Badge>
      );
  }
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PortalSyncModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    syncLogs,
    liveTenders,
    isSyncing,
    syncError,
    syncSummary,
    syncPortals,
    refreshLiveTenders,
  } = useTenderContext();

  useEffect(() => {
    if (open) {
      void refreshLiveTenders();
    }
  }, [open, refreshLiveTenders]);

  const latestSyncAt = syncLogs
    .map((l) => l.lastSyncedAt)
    .filter((d): d is string => Boolean(d))
    .sort()
    .pop() ?? null;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/25 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl focus:outline-none max-h-[88vh] flex flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <DialogPrimitive.Title className="text-sm font-semibold text-[#0F172A]">
                  Live Indian Govt Portal Sync Engine
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-[#64748B]">
                  {liveTenders.length} live synced tender(s) · Last sync:{" "}
                  <span className="font-mono text-[#0F172A]">
                    {formatSyncTimestamp(latestSyncAt)}
                  </span>
                </DialogPrimitive.Description>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={isSyncing}
                onClick={() => syncPortals()}
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Syncing live portals...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Now
                  </>
                )}
              </Button>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="Close Portal Sync modal"
                  className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </DialogPrimitive.Close>
            </div>
          </div>

          <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 pr-1">
            {syncSummary && (
              <div className="flex items-center gap-2 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] p-3 text-xs text-[#115E59]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />
                <span className="font-medium">
                  Sync complete: +{syncSummary.totalNew} new tender
                  {syncSummary.totalNew === 1 ? "" : "s"},{" "}
                  {syncSummary.totalUpdated} update
                  {syncSummary.totalUpdated === 1 ? "" : "s"} (
                  {syncSummary.totalFetched} fetched
                  {syncSummary.syncedPortals.length > 0
                    ? ` across ${syncSummary.syncedPortals.join(", ")}`
                    : ""}
                  ).
                </span>
              </div>
            )}

            {syncError && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{syncError}</span>
              </div>
            )}

            {syncLogs.map((log) => (
              <div
                key={log.connectorId}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/60 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {log.name}
                    </span>
                    {sanitizeExternalHttpUrl(log.sourceUrl) && (
                      <a
                        href={sanitizeExternalHttpUrl(log.sourceUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#0F766E] hover:underline"
                      >
                        Portal
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <SyncStatusBadge status={log.status} />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      disabled={isSyncing}
                      onClick={() => syncPortals([log.connectorId])}
                    >
                      <RefreshCw className="h-3 w-3" />
                      Sync
                    </Button>
                  </div>
                </div>

                <div className="text-xs text-[#334155]">{log.message}</div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B] tabular-nums">
                  <span>Last Sync: {formatSyncTimestamp(log.lastSyncedAt)}</span>
                  <span>Fetched: {log.fetchedCount}</span>
                  <span>New: {log.newCount}</span>
                  <span>Updated: {log.updatedCount}</span>
                </div>
              </div>
            ))}

            <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs text-[#64748B] space-y-1">
              <div>
                <strong className="text-[#0F172A]">
                  1-Click Hybrid Sync Engine:
                </strong>{" "}
                Clicking <strong className="text-[#0F172A]">Sync Now</strong>{" "}
                automatically fetches BECIL (fast Cheerio), GeM (up to 30 live
                bids via Playwright), NeGD, STPI &amp; NICSI from the app. You
                can also run{" "}
                <code className="font-mono text-[#0F766E]">
                  npm run sync:live
                </code>{" "}
                or{" "}
                <code className="font-mono text-[#0F766E]">
                  npm run sync:watch
                </code>{" "}
                for scheduled CLI polling.
              </div>
              <div>
                <strong className="text-[#0F172A]">
                  External Feed Ingestion API:
                </strong>{" "}
                Push bulk GeM/CPPP/State tender feeds to{" "}
                <code className="font-mono text-[#0F766E]">
                  POST /api/ingest/feed
                </code>{" "}
                with <code className="font-mono">x-api-key</code> (
                <code className="font-mono">INGEST_API_KEY</code>).
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
