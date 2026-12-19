"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { formatDateIST } from "@/lib/formatters";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import {
  checkTenderUpdatesOnServer,
  mergeUpdateCheckIntoTender,
} from "@/lib/tender-update-watch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/ToastProvider";
import { Tender, TenderUpdateWatchStatus } from "@/types/tender";

function getWatchStatusMeta(
  status?: TenderUpdateWatchStatus | null,
  linkedLiveTenderId?: string | null
): { label: string; className: string } {
  if (status === "update_found") {
    return {
      label: "Update Found",
      className: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    };
  }
  if (status === "linked_live" || linkedLiveTenderId) {
    return {
      label: "Linked to Live Sync",
      className: "bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]",
    };
  }
  if (status === "checked_no_change") {
    return {
      label: "Up to Date",
      className: "bg-[#F8FAFC] text-[#334155] border-[#CBD5E1]",
    };
  }
  if (status === "captcha_protected") {
    return {
      label: "CAPTCHA Protected",
      className: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    };
  }
  return {
    label: "Not Linked",
    className: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  };
}

export function PortalUpdateWatchCard({ tender }: { tender: Tender }) {
  const { updateTenderRecord } = useTenderContext();
  const { showToast } = useToast();

  const [urlInput, setUrlInput] = useState(tender.sourceUrl ?? "");
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const savedSafeUrl = sanitizeExternalHttpUrl(tender.sourceUrl);
  const statusMeta = getWatchStatusMeta(
    tender.lastUpdateStatus,
    tender.linkedLiveTenderId
  );

  const handleSaveAndCheck = async () => {
    setFeedback(null);
    const trimmed = urlInput.trim();
    const safeInputUrl = trimmed ? sanitizeExternalHttpUrl(trimmed) : null;

    if (trimmed && !safeInputUrl) {
      setFeedback({
        tone: "error",
        text: "Please enter a valid public HTTP/HTTPS official tender notice URL.",
      });
      return;
    }

    setChecking(true);
    try {
      const result = await checkTenderUpdatesOnServer({
        tenderNumber: tender.tenderNumber,
        sourceUrl: safeInputUrl,
        currentDeadline: tender.deadlineDate,
        knownDocumentUrls: tender.officialDocuments
          .map((d) => d.downloadUrl || d.sourcePortalUrl)
          .filter(Boolean),
      });

      const {
        updatedTender,
        addedCorrigendaCount,
        addedDocsCount,
        deadlineUpdated,
      } = mergeUpdateCheckIntoTender(tender, result, safeInputUrl);

      updateTenderRecord(tender.id, () => updatedTender);

      if (result.status === "captcha_protected") {
        setFeedback({ tone: "warning", text: result.message });
        showToast("Portal is CAPTCHA-protected — check notice directly", "info");
      } else if (result.status === "update_found") {
        const parts: string[] = [];
        if (addedCorrigendaCount > 0) {
          parts.push(`${addedCorrigendaCount} update(s)`);
        }
        if (addedDocsCount > 0) {
          parts.push(`${addedDocsCount} document link(s)`);
        }
        if (deadlineUpdated) {
          parts.push(`deadline updated to ${updatedTender.deadlineDate}`);
        }
        const summaryText =
          parts.length > 0
            ? `Added ${parts.join(", ")}.`
            : result.message;
        setFeedback({ tone: "success", text: summaryText });
        showToast(summaryText, "success");
      } else if (result.status === "linked_live") {
        setFeedback({ tone: "success", text: result.message });
        showToast("Linked to live portal record — up to date", "success");
      } else if (result.status === "checked_no_change") {
        setFeedback({ tone: "info", text: result.message });
        showToast("Checked official notice — no new changes", "info");
      } else {
        setFeedback({ tone: "warning", text: result.message });
        showToast("Could not reach portal URL", "info");
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to check tender updates right now.",
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E2E8F0] text-[#0F766E]">
            <Link2 className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold text-[#0F172A]">
            Portal Update Watch
          </span>
          <Badge className={statusMeta.className}>{statusMeta.label}</Badge>
        </div>
        {tender.lastUpdateCheckAt && (
          <span className="text-[11px] text-[#64748B] tabular-nums">
            Last checked: {formatDateIST(tender.lastUpdateCheckAt)}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`watch-url-${tender.id}`}
          className="text-[11px] font-medium text-[#475569]"
        >
          Official Tender Notice URL
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id={`watch-url-${tender.id}`}
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            disabled={checking}
            placeholder="https://eprocure.gov.in/... or https://www.becil.com/..."
            className="h-8 flex-1 bg-white border-[#E2E8F0] text-xs"
          />
          <Button
            type="button"
            size="sm"
            disabled={checking}
            onClick={() => void handleSaveAndCheck()}
            className="h-8 shrink-0 bg-[#0F766E] text-white hover:bg-[#0D625B]"
          >
            {checking ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Checking...
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Save &amp; Check Updates
              </>
            )}
          </Button>
        </div>
      </div>

      {savedSafeUrl && (
        <div className="flex items-center justify-between gap-2">
          <a
            href={savedSafeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Official Notice
          </a>
        </div>
      )}

      {feedback && (
        <div
          className={
            feedback.tone === "success"
              ? "flex items-start gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-2 text-[11px] text-[#065F46]"
              : feedback.tone === "warning"
                ? "flex items-start gap-2 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-2 text-[11px] text-[#92400E]"
                : feedback.tone === "error"
                  ? "flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-2 text-[11px] text-[#991B1B]"
                  : "flex items-start gap-2 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2 text-[11px] text-[#334155]"
          }
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          ) : feedback.tone === "warning" ? (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
