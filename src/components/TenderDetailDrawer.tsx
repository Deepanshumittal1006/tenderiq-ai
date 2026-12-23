"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderDown,
  HelpCircle,
  Info,
  Loader2,
  Scale,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCog,
  X,
  XCircle,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import {
  formatDateIST,
  formatDeadlineCountdown,
  formatINRFromLakhs,
  getDaysRemaining,
} from "@/lib/formatters";
import {
  BidDocType,
  buildWordCompatibleHtml,
  generateComplianceMatrixCsv,
  generateDocumentContent,
} from "@/lib/doc-generator";
import {
  downloadAllOfficialDocuments,
  downloadOfficialDocument,
} from "@/lib/official-docs";
import {
  formatClientUploadError,
  uploadAndAnalyzeRfpPdf,
} from "@/lib/pdf-upload-client";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { BidSynopsisTab } from "@/components/BidSynopsisTab";
import { OemDrawerPanel } from "@/components/OemDrawerPanel";
import { PortalUpdateWatchCard } from "@/components/PortalUpdateWatchCard";
import { PreBidRepresentationPanel } from "@/components/PreBidRepresentationPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { BID_PIPELINE_META, BID_PIPELINE_STATUSES } from "@/lib/pipeline";
import {
  computeVaultDocStatus,
  getVaultDaysToExpiry,
} from "@/lib/document-vault";
import { BidPipelineStatus, ParameterStatus } from "@/types/tender";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TermTooltip } from "@/components/ui/TermTooltip";
import { cn } from "@/lib/utils";

function StatusIcon({ status }: { status: ParameterStatus }) {
  switch (status) {
    case "PASS":
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />;
    case "EXEMPT":
      return <Sparkles className="h-4 w-4 shrink-0 text-[#0F766E]" />;
    case "CONDITIONAL":
      return <HelpCircle className="h-4 w-4 shrink-0 text-[#D97706]" />;
    case "FAIL":
      return <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />;
  }
}

function StatusPill({ status }: { status: ParameterStatus }) {
  const styles: Record<ParameterStatus, string> = {
    PASS: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    EXEMPT: "bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]",
    CONDITIONAL: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    FAIL: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
  };
  const plainLabels: Record<ParameterStatus, string> = {
    PASS: "Met",
    EXEMPT: "Waived",
    CONDITIONAL: "Check",
    FAIL: "Gap",
  };

  return (
    <Badge className={cn("text-[11px]", styles[status])}>
      {status} · {plainLabels[status]}
    </Badge>
  );
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function TenderDetailDrawer() {
  const {
    edition,
    setEdition,
    setActiveNav,
    selectedItem,
    selectedOemItem,
    selectedDrawerTab,
    setSelectedTenderId,
    companyProfile,
    oemProfile,
    trackedIds,
    toggleTrackTender,
    deleteCustomTender,
    addAnalyzedTender,
    analyzeLiveTender,
    pipelineEntries,
    updatePipelineEntry,
    vaultDocuments,
  } = useTenderContext();

  const docsPdfInputRef = useRef<HTMLInputElement | null>(null);
  const [docType, setDocType] = useState<BidDocType>("compliance_matrix");
  const [copied, setCopied] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [deepAnalyzing, setDeepAnalyzing] = useState(false);
  const [uploadingInlinePdf, setUploadingInlinePdf] = useState(false);
  const [inlineUploadError, setInlineUploadError] = useState("");
  const [deepAnalyzeError, setDeepAnalyzeError] = useState<{
    tenderId: string;
    message: string;
  } | null>(null);

  if (!selectedItem) {
    return (
      <Sheet open={false} onOpenChange={() => setSelectedTenderId(null)}>
        <SheetContent>
          <SheetTitle className="sr-only">Tender Details</SheetTitle>
        </SheetContent>
      </Sheet>
    );
  }

  const { tender, evaluation } = selectedItem;
  const isTracked = trackedIds.includes(tender.id);
  const daysLeft = getDaysRemaining(tender.deadlineDate);
  const isClosed = daysLeft !== null && daysLeft < 0;
  const safeSourceUrl = sanitizeExternalHttpUrl(tender.sourceUrl);
  const activeDeepError =
    deepAnalyzeError?.tenderId === tender.id ? deepAnalyzeError.message : "";

  const handleDeepAnalyzeLive = async () => {
    setDeepAnalyzing(true);
    setDeepAnalyzeError(null);
    try {
      await analyzeLiveTender(tender.id);
    } catch (err) {
      setDeepAnalyzeError({
        tenderId: tender.id,
        message:
          err instanceof Error ? err.message : "Deep analysis failed.",
      });
    } finally {
      setDeepAnalyzing(false);
    }
  };
  const previewText = generateDocumentContent(
    docType,
    tender,
    companyProfile,
    evaluation
  );
  const safeFileSlug = tender.tenderNumber.replace(/[^a-zA-Z0-9_-]/g, "_");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleInlinePdfUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setInlineUploadError("");
    setUploadingInlinePdf(true);
    try {
      const analyzed = await uploadAndAnalyzeRfpPdf(file, companyProfile);
      addAnalyzedTender(analyzed);
      setSelectedTenderId(analyzed.id);
    } catch (err) {
      setInlineUploadError(formatClientUploadError(err));
    } finally {
      setUploadingInlinePdf(false);
    }
  };

  return (
    <Sheet
      open={Boolean(selectedItem)}
      onOpenChange={(open) => {
        if (!open) setSelectedTenderId(null);
      }}
    >
      <SheetContent>
        {/* Sticky Drawer Header */}
        <div className="border-b border-[#E2E8F0] bg-white px-4 sm:px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]">
                {tender.portal}
              </Badge>
              {tender.isLiveSynced && (
                <Badge className="bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]">
                  Live Portal
                </Badge>
              )}
              <span className="font-mono text-xs text-[#64748B]">
                {tender.tenderNumber}
              </span>
              <span className="text-xs text-[#94A3B8]">•</span>
              <span className="text-xs text-[#64748B]">{tender.domain}</span>
              {safeSourceUrl && (
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                >
                  Source Portal
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {tender.isUserAnalyzed && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => deleteCustomTender(tender.id)}
                  className="text-[#991B1B] border-[#FECACA] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => toggleTrackTender(tender.id)}
                className={cn(
                  isTracked &&
                    "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]/50"
                )}
              >
                <Bookmark
                  className={cn("h-3.5 w-3.5", isTracked && "fill-current")}
                />
                {isTracked ? "Tracked" : "Track"}
              </Button>
              <SheetClose asChild>
                <Button variant="ghost" size="icon" aria-label="Close drawer">
                  <X className="h-4 w-4" />
                </Button>
              </SheetClose>
            </div>
          </div>

          <SheetTitle className="mt-2.5 text-base sm:text-lg font-semibold text-[#0F172A] leading-snug">
            {tender.title}
          </SheetTitle>
          {tender.briefSynopsis && (
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              {tender.briefSynopsis}
            </p>
          )}
          <SheetDescription className="mt-1.5 text-xs text-[#64748B]">
            {tender.department} · {tender.location} ·{" "}
            {tender.deadlineDate === null ? (
              <span className="font-medium text-[#64748B]">
                Deadline: Not Mentioned
              </span>
            ) : isClosed ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#475569] tabular-nums">
                Due {formatDateIST(tender.deadlineDate)}
                <Badge className="bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] text-[10px] py-0">
                  Closed
                </Badge>
              </span>
            ) : (
              <span
                suppressHydrationWarning
                className="font-medium text-[#0F172A] tabular-nums"
              >
                Due {formatDateIST(tender.deadlineDate)} (
                {formatDeadlineCountdown(tender.deadlineDate)})
              </span>
            )}
          </SheetDescription>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            {edition === "oem" && selectedOemItem ? (
              <>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]">
                    {selectedOemItem.match.matchTier}
                  </Badge>
                  <span className="text-xs text-[#64748B] hidden sm:inline">
                    OEM: {oemProfile.legalName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#64748B]">
                    Spec Fit
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    {selectedOemItem.match.matchScore}%
                  </span>
                  <Progress
                    value={selectedOemItem.match.matchScore}
                    className="w-20"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <ClassificationBadge code={evaluation.classification} />
                  <span className="text-xs text-[#64748B] hidden sm:inline">
                    Evaluating as {companyProfile.companyName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#64748B]">
                    Bid Readiness
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    {evaluation.readinessScore}/100
                  </span>
                  <Progress value={evaluation.readinessScore} className="w-20" />
                </div>
              </>
            )}
          </div>

          {/* Bid Decision / Pipeline Control Bar */}
          {(() => {
            const entry = pipelineEntries[tender.id];
            const currentStatus: BidPipelineStatus = entry?.status ?? "new";
            const currentOwner = entry?.owner ?? "";
            const currentNote = entry?.note ?? "";
            return (
              <div className="mt-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                    Bid Decision / Pipeline
                  </span>
                  {entry?.updatedAt && (
                    <span className="text-[10px] font-mono text-[#0F766E]">
                      Saved ·{" "}
                      {new Date(entry.updatedAt).toLocaleString("en-IN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4">
                    <Select
                      aria-label="Bid pipeline status"
                      value={currentStatus}
                      onChange={(e) =>
                        updatePipelineEntry(tender.id, {
                          status: e.target.value as BidPipelineStatus,
                        })
                      }
                      className="h-8 text-xs bg-white"
                    >
                      {BID_PIPELINE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {BID_PIPELINE_META[st].label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      aria-label="Bid owner"
                      value={currentOwner}
                      onChange={(e) =>
                        updatePipelineEntry(tender.id, {
                          owner: e.target.value,
                        })
                      }
                      placeholder="Owner (e.g. Pre-Sales)"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <Input
                      aria-label="Review note or reason"
                      value={currentNote}
                      onChange={(e) =>
                        updatePipelineEntry(tender.id, {
                          note: e.target.value,
                        })
                      }
                      placeholder="Review note (e.g. AVP approved — awaiting MAF)"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Clean Tabs */}
        <Tabs
          defaultValue={
            selectedDrawerTab ?? (edition === "oem" ? "oem-match" : "summary")
          }
          key={`${tender.id}-${edition}-${selectedDrawerTab ?? "default"}`}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <TabsList className="px-4 sm:px-5 shrink-0 overflow-x-auto">
            {edition === "oem" && (
              <TabsTrigger value="oem-match">OEM Spec Match</TabsTrigger>
            )}
            <TabsTrigger value="summary">Summary & BOQ</TabsTrigger>
            <TabsTrigger value="synopsis">Bid Synopsis</TabsTrigger>
            {edition === "bidder" && (
              <TabsTrigger value="eligibility">
                Why You Can Participate
              </TabsTrigger>
            )}
            <TabsTrigger value="docs">Bid Doc Prep</TabsTrigger>
            <TabsTrigger value="updates">
              Updates ({tender.updates.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-y-auto px-4 sm:px-5 pb-8">
            {edition === "oem" && selectedOemItem && (
              <TabsContent value="oem-match">
                <OemDrawerPanel
                  tender={tender}
                  match={selectedOemItem.match}
                />
              </TabsContent>
            )}
            {/* TAB 1: SUMMARY & BOQ */}
            <TabsContent value="summary" className="space-y-5">
              {tender.isLiveSynced && !tender.aiDeepAnalyzed && (
                <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#0F766E]">
                        Live Portal Listing — Deep PDF Analysis Pending
                      </div>
                      <p className="mt-0.5 text-xs text-[#334155]">
                        Download the official govt PDF via Gemini AI to extract full BOQ, S1–S7 Startup/MSE clauses, and the 58-point Bid Synopsis.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={deepAnalyzing}
                      onClick={() => void handleDeepAnalyzeLive()}
                    >
                      {deepAnalyzing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Analyzing Official PDF...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          Run AI Deep Analysis (S1–S7 & 58-Point Synopsis)
                        </>
                      )}
                    </Button>
                  </div>
                  {activeDeepError && (
                    <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                      {activeDeepError}
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
                  <Info className="h-3.5 w-3.5" />
                  AI Bid Summary
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                  {tender.aiSummary}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Key Dates & Commercial Terms
                </h4>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      label: "Estimated Value",
                      value: formatINRFromLakhs(tender.estimatedValueLakhs),
                    },
                    {
                      label: (
                        <>
                          <TermTooltip term="EMD" /> Amount
                        </>
                      ),
                      value:
                        tender.requirements.emdAmountLakhs === null
                          ? "Not Mentioned"
                          : tender.requirements.emdAmountLakhs === 0
                            ? "₹0 / Exempt"
                            : `${formatINRFromLakhs(tender.requirements.emdAmountLakhs)}${tender.requirements.emdWaiverAllowed ? " (Waiver OK)" : ""}`,
                    },
                    {
                      label: (
                        <TermTooltip term="PBG" label="Performance BG" />
                      ),
                      value: `${tender.requirements.pbgPercent}%`,
                    },
                    {
                      label: "Published Date",
                      value: formatDateIST(tender.publishedDate),
                    },
                    {
                      label: "Pre-Bid Date",
                      value: formatDateIST(tender.preBidDate),
                    },
                    {
                      label: "Bid Validity",
                      value: `${tender.requirements.bidValidityDays} Days`,
                    },
                  ].map((stat, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-[#E2E8F0] bg-white p-2.5"
                    >
                      <div className="text-[11px] text-[#64748B]">
                        {stat.label}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-[#0F172A] tabular-nums">
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Extracted{" "}
                    <TermTooltip
                      term="BOQ"
                      label="Bill of Quantities (BOQ)"
                    />{" "}
                    ({tender.boq.length} Items)
                  </h4>
                </div>
                <div className="mt-2 overflow-x-auto rounded-lg border border-[#E2E8F0]">
                  <table className="w-full min-w-[460px] text-left text-xs">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-3 py-2 font-medium">Item & Spec</th>
                        <th className="px-3 py-2 font-medium">Category</th>
                        <th className="px-3 py-2 font-medium text-right">
                          Qty
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] bg-white">
                      {tender.boq.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-[#0F172A]">
                              {item.itemName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#64748B]">
                              {item.specSummary}
                            </div>
                            {item.preferredOem && (
                              <span className="mt-1 inline-block font-mono text-[10px] text-[#0F766E]">
                                Pref. <TermTooltip term="OEM" />:{" "}
                                {item.preferredOem}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 align-top">
                            <Badge className="bg-[#F1F5F9] text-[#334155] border-[#E2E8F0] text-[11px]">
                              {item.category}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 align-top text-right font-mono text-[#0F172A] tabular-nums whitespace-nowrap">
                            {item.qty} {item.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: WHY YOU CAN PARTICIPATE */}
            <TabsContent value="eligibility" className="space-y-5">
              {/* Verdict Banner */}
              <div
                className={cn(
                  "rounded-lg border p-3.5",
                  evaluation.classification === "S7"
                    ? "border-[#FECACA] bg-[#FEF2F2]/70"
                    : evaluation.classification === "S6"
                      ? "border-[#FED7AA] bg-[#FFF7ED]/70"
                      : "border-[#99F6E4] bg-[#F0FDFA]/70"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
                    Why This Entity Can / Cannot Participate
                  </span>
                  <ClassificationBadge code={evaluation.classification} />
                </div>
                <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">
                  {evaluation.headlineVerdict}
                </p>
              </div>

              {/* Why Not Eligible? & Gap Analysis */}
              {evaluation.eligibilityGaps.length > 0 && (() => {
                const hardBlockers = evaluation.eligibilityGaps.filter(
                  (g) => g.severity === "hard_blocker"
                );
                const fixableGaps = evaluation.eligibilityGaps.filter(
                  (g) => g.severity === "fixable_gap"
                );
                const verifyGaps = evaluation.eligibilityGaps.filter(
                  (g) => g.severity === "needs_verification"
                );
                const gapGroups = [
                  {
                    key: "hard_blocker",
                    title: "Hard Blockers",
                    items: hardBlockers,
                    headerClass:
                      "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
                    badgeClass:
                      "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
                  },
                  {
                    key: "fixable_gap",
                    title: "Fixable Gaps",
                    items: fixableGaps,
                    headerClass:
                      "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
                    badgeClass:
                      "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
                  },
                  {
                    key: "needs_verification",
                    title: "Needs AI Verification / Missing Info",
                    items: verifyGaps,
                    headerClass:
                      "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]",
                    badgeClass:
                      "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]",
                  },
                ].filter((group) => group.items.length > 0);

                const uniqueRemediations = Array.from(
                  new Set(
                    evaluation.eligibilityGaps.map((g) => g.remediation)
                  )
                );

                return (
                  <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 space-y-3.5">
                    {/* Pursuit Verdict Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
                          Why Not Eligible? &amp; Gap Analysis
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                          <span>
                            Hard Blockers:{" "}
                            <strong className="font-mono text-[#991B1B]">
                              {hardBlockers.length}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Fixable Gaps:{" "}
                            <strong className="font-mono text-[#92400E]">
                              {fixableGaps.length}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Needs Verification:{" "}
                            <strong className="font-mono text-[#475569]">
                              {verifyGaps.length}
                            </strong>
                          </span>
                        </div>
                      </div>
                      <Badge
                        className={cn(
                          "text-[11px] font-semibold",
                          evaluation.pursuitStatus === "Hard Blocker — Skip"
                            ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                            : evaluation.pursuitStatus === "Eligible"
                              ? "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]"
                              : "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                        )}
                      >
                        {evaluation.pursuitStatus}
                      </Badge>
                    </div>

                    {/* Grouped Gap Tables */}
                    <div className="space-y-3">
                      {gapGroups.map((group) => (
                        <div
                          key={group.key}
                          className="rounded-md border border-[#E2E8F0] overflow-hidden"
                        >
                          <div
                            className={cn(
                              "flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold border-b",
                              group.headerClass
                            )}
                          >
                            <span>{group.title}</span>
                            <span className="font-mono">
                              {group.items.length}
                            </span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[560px] text-left text-xs">
                              <thead className="bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wide text-[#64748B] border-b border-[#E2E8F0]">
                                <tr>
                                  <th className="px-2.5 py-1.5">Requirement</th>
                                  <th className="px-2.5 py-1.5">Tender Needs</th>
                                  <th className="px-2.5 py-1.5">You Have</th>
                                  <th className="px-2.5 py-1.5">What&apos;s Missing</th>
                                  <th className="px-2.5 py-1.5">Evidence</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                                {group.items.map((gap) => (
                                  <tr key={gap.id} className="align-top">
                                    <td className="px-2.5 py-2 font-medium text-[#0F172A]">
                                      {gap.parameter}
                                    </td>
                                    <td className="px-2.5 py-2 text-[#334155]">
                                      {gap.requiredValue}
                                    </td>
                                    <td className="px-2.5 py-2 text-[#64748B]">
                                      {gap.companyValue}
                                    </td>
                                    <td className="px-2.5 py-2 font-medium text-[#0F172A]">
                                      {gap.gapSummary}
                                    </td>
                                    <td className="px-2.5 py-2 text-[11px] text-[#64748B]">
                                      {gap.evidence}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* How You Can Still Qualify */}
                    <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="text-xs font-semibold text-[#0F172A]">
                          How You Can Still Qualify
                        </h5>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {tender.isLiveSynced && !tender.aiDeepAnalyzed && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px]"
                              disabled={deepAnalyzing}
                              onClick={() => void handleDeepAnalyzeLive()}
                            >
                              {deepAnalyzing ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3 text-[#0F766E]" />
                              )}
                              Run AI Deep Analysis
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => {
                              setSelectedTenderId(null);
                              setEdition("bidder");
                              setActiveNav("company-profile");
                            }}
                          >
                            <UserCog className="h-3 w-3 text-[#0F766E]" />
                            Update Company Profile
                          </Button>
                        </div>
                      </div>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#334155]">
                        {uniqueRemediations.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <PreBidRepresentationPanel
                      key={tender.id}
                      tender={tender}
                      evaluation={evaluation}
                      companyProfile={companyProfile}
                    />
                  </div>
                );
              })()}

              {/* Score Breakdown */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Readiness Score Breakdown
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    {evaluation.readinessScore} / 100
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  {[
                    {
                      label: (
                        <>
                          <TermTooltip term="PQ" /> / Commercial
                        </>
                      ),
                      val: `${evaluation.scoreBreakdown.commercialPq}/30`,
                    },
                    {
                      label: "Tech / Certs",
                      val: `${evaluation.scoreBreakdown.technicalCert}/25`,
                    },
                    {
                      label: (
                        <>
                          <TermTooltip term="OEM" /> &amp;{" "}
                          <TermTooltip term="BOQ" />
                        </>
                      ),
                      val: `${evaluation.scoreBreakdown.oemBoq}/20`,
                    },
                    {
                      label: (
                        <>
                          <TermTooltip term="EMD" /> &amp; Scope
                        </>
                      ),
                      val: `${evaluation.scoreBreakdown.emdCompliance}/15`,
                    },
                    {
                      label: "Risk / Time",
                      val: `${evaluation.scoreBreakdown.timelineRiskAdjustment >= 0 ? "+" : ""}${evaluation.scoreBreakdown.timelineRiskAdjustment}`,
                    },
                  ].map((b, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5"
                    >
                      <div className="text-[10px] text-[#64748B]">
                        {b.label}
                      </div>
                      <div className="font-mono font-semibold text-[#0F172A] tabular-nums">
                        {b.val}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Evidence Clauses */}
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Scale className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>
                    Verified <TermTooltip term="RFP" /> Clause &amp; Policy
                    Evidence
                  </span>
                </h4>
                <div className="mt-2 space-y-2.5">
                  {evaluation.evidenceClauses.map((clause) => (
                    <div
                      key={clause.id}
                      className="rounded-lg border border-[#E2E8F0] bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#0F172A]">
                            {clause.parameterName}
                          </span>
                          <span className="font-mono text-[11px] rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[#334155]">
                            {clause.clauseRef} · Pg {clause.pageNumber}
                          </span>
                        </div>
                        <StatusPill status={clause.status} />
                      </div>
                      <p className="mt-1.5 text-xs italic text-[#334155] border-l-2 border-[#CBD5E1] pl-2.5">
                        &ldquo;{clause.excerpt}&rdquo;
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span>Policy Ref: {clause.policyRef}</span>
                        {clause.notes && (
                          <span className="font-medium text-[#9A3412]">
                            {clause.notes}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Independent 12-Parameter Matrix */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  12-Parameter Independent Evaluation
                </h4>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Each rule shows whether you Meet it, get a Startup/MSE Waiver, need to Check a clause, or have a Gap.
                </p>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {evaluation.parameters.map((param) => (
                    <div
                      key={param.id}
                      className="flex items-start gap-2.5 rounded-md border border-[#E2E8F0] bg-white p-2.5"
                    >
                      <StatusIcon status={param.status} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-medium text-[#0F172A]">
                            <span className="font-mono text-[#64748B] mr-1">
                              {param.id}
                            </span>
                            {param.name}
                          </span>
                          <StatusPill status={param.status} />
                        </div>
                        <p className="mt-1 text-[11px] text-[#64748B] leading-snug">
                          {param.summary}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gaps & Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
                  <h5 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />
                    Compliance Gaps & Risks
                  </h5>
                  {evaluation.complianceGaps.length === 0 ? (
                    <p className="mt-2 text-xs text-[#059669]">
                      No material compliance gaps detected for this tender.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs text-[#334155]">
                      {evaluation.complianceGaps.map((gap, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97706]" />
                          <span>{gap}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
                  <h5 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
                    Recommended Next Actions
                  </h5>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#334155]">
                    {evaluation.recommendedActions.map((act, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </TabsContent>

            {/* TAB 3: BID DOC PREP */}
            <TabsContent value="docs" className="space-y-5">
              {/* Company Vault Readiness Strip */}
              {(() => {
                const items = vaultDocuments.map((doc) => ({
                  doc,
                  status: computeVaultDocStatus(doc),
                  days: getVaultDaysToExpiry(doc.expiryDate),
                }));
                const readyCount = items.filter(
                  (i) => i.status === "ready"
                ).length;
                const expiringItems = items.filter(
                  (i) => i.status === "expiring_soon"
                );
                const expiredItems = items.filter(
                  (i) => i.status === "expired"
                );
                const missingCount = items.filter(
                  (i) => i.status === "missing"
                ).length;

                return (
                  <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
                          Company Vault Readiness
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                          <span>
                            Ready:{" "}
                            <strong className="font-mono text-[#0F766E]">
                              {readyCount}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Expiring Soon:{" "}
                            <strong className="font-mono text-[#92400E]">
                              {expiringItems.length}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Expired / Missing:{" "}
                            <strong className="font-mono text-[#991B1B]">
                              {expiredItems.length + missingCount}
                            </strong>
                          </span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px]"
                        onClick={() => {
                          setSelectedTenderId(null);
                          setEdition("bidder");
                          setActiveNav("company-profile");
                        }}
                      >
                        <UserCog className="h-3 w-3 text-[#0F766E]" />
                        Open Document Vault
                      </Button>
                    </div>

                    {(expiredItems.length > 0 || expiringItems.length > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {expiredItems.map(({ doc }) => (
                          <span
                            key={doc.id}
                            className="inline-flex items-center rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#991B1B]"
                          >
                            {doc.name} expired — renew before bidding
                          </span>
                        ))}
                        {expiringItems.map(({ doc, days }) => (
                          <span
                            key={doc.id}
                            className="inline-flex items-center rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#92400E]"
                          >
                            {doc.name} expires in {days ?? 0} day
                            {days === 1 ? "" : "s"} — renew before bidding
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Official Govt-Released Tender Documents */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
                      Official Govt Documents ({tender.officialDocuments?.length ?? 0})
                    </h4>
                    <p className="text-[11px] text-[#64748B]">
                      Department-released NIT, RFP, BOQ, ATC & Corrigendum files
                    </p>
                  </div>
                  {(tender.officialDocuments?.length ?? 0) > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={downloadingAll}
                      onClick={async () => {
                        setDownloadingAll(true);
                        try {
                          await downloadAllOfficialDocuments(tender);
                        } finally {
                          setDownloadingAll(false);
                        }
                      }}
                    >
                      <FolderDown className="h-3.5 w-3.5 text-[#0F766E]" />
                      {downloadingAll ? "Downloading..." : "Download All Docs"}
                    </Button>
                  )}
                </div>

                {(!tender.officialDocuments ||
                  tender.officialDocuments.length === 0) ? (
                  <div className="space-y-2.5 pt-1">
                    <p className="text-xs text-[#64748B]">
                      No direct PDF files were exposed by this portal listing.
                      Open the original tender notice or upload its RFP PDF here
                      for full extraction.
                    </p>
                    <input
                      ref={docsPdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        void handleInlinePdfUpload(e.target.files?.[0]);
                        e.currentTarget.value = "";
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {safeSourceUrl && (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#0F766E]" />
                          Open Original Tender on Portal
                        </a>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={uploadingInlinePdf}
                        onClick={() => docsPdfInputRef.current?.click()}
                      >
                        {uploadingInlinePdf ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
                            Analyzing PDF...
                          </>
                        ) : (
                          <>
                            <FileUp className="h-3.5 w-3.5 text-[#0F766E]" />
                            Upload Tender PDF Here
                          </>
                        )}
                      </Button>
                    </div>
                    {inlineUploadError && (
                      <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                        {inlineUploadError}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {tender.officialDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-white px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge className="bg-[#F1F5F9] text-[#334155] border-[#E2E8F0] text-[10px] font-mono">
                              {doc.type}
                            </Badge>
                            <span className="text-xs font-medium text-[#0F172A] truncate">
                              {doc.title}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] tabular-nums">
                            <span className="font-mono">{doc.fileName}</span>
                            <span>•</span>
                            <span>{doc.fileSize}</span>
                            <span>•</span>
                            <span>{formatDateIST(doc.publishedDate)}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {sanitizeExternalHttpUrl(doc.sourcePortalUrl) && (
                            <a
                              href={sanitizeExternalHttpUrl(doc.sourcePortalUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 text-[11px] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                              title="Open source govt portal"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Portal
                            </a>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => downloadOfficialDocument(doc, tender)}
                          >
                            <Download className="h-3 w-3 text-[#0F766E]" />
                            Download
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  AI-Prepared Bid Submission Drafts
                </h4>
                {(evaluation.classification === "S7" ||
                  evaluation.classification === "S6") && (
                  <div className="flex items-center gap-2 rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2 text-xs text-[#9A3412]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Note: Eligibility gaps detected — review before submitting
                    </span>
                  </div>
                )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  {
                    id: "compliance_matrix" as BidDocType,
                    title: "Compliance Matrix",
                    desc: "Clause & BOQ response",
                  },
                  {
                    id: "exemption_undertaking" as BidDocType,
                    title: "Exemption Undertaking",
                    desc: "DPIIT / MSE / EMD waiver",
                  },
                  {
                    id: "cover_letter" as BidDocType,
                    title: "Technical Cover Letter",
                    desc: "Tailored submission letter",
                  },
                ].map((opt) => {
                  const active = docType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDocType(opt.id)}
                      className={cn(
                        "rounded-lg border p-2.5 text-left transition-colors cursor-pointer",
                        active
                          ? "border-[#0F766E] bg-[#F0FDFA]"
                          : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                        <FileText
                          className={cn(
                            "h-3.5 w-3.5",
                            active ? "text-[#0F766E]" : "text-[#64748B]"
                          )}
                        />
                        {opt.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#64748B]">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                <span className="text-xs text-[#64748B]">
                  Auto-populated for{" "}
                  <strong className="text-[#0F172A]">
                    {companyProfile.companyName}
                  </strong>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopy}>
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#059669]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      triggerDownload(
                        `${safeFileSlug}_${docType}.txt`,
                        previewText,
                        "text/plain;charset=utf-8"
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    .TXT
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      triggerDownload(
                        `${safeFileSlug}_${docType}.doc`,
                        buildWordCompatibleHtml(tender.title, previewText),
                        "application/msword"
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    .DOC (Word)
                  </Button>
                  {docType === "compliance_matrix" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]/60"
                      onClick={() =>
                        triggerDownload(
                          `${safeFileSlug}_compliance_matrix.csv`,
                          generateComplianceMatrixCsv(
                            tender,
                            companyProfile,
                            evaluation
                          ),
                          "text/csv;charset=utf-8"
                        )
                      }
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      .CSV (Excel)
                    </Button>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#1E293B]">
                  {previewText}
                </pre>
              </div>
              </div>
            </TabsContent>

            {/* TAB 4: UPDATES */}
            <TabsContent value="updates" className="space-y-3">
              <PortalUpdateWatchCard key={tender.id} tender={tender} />

              <div className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Tender Updates &amp; Date Extensions (Corrigendum)
              </div>
              {tender.updates.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center">
                  <p className="text-sm font-medium text-[#0F172A]">
                    No corrigenda or date extensions published yet
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Track this tender to monitor pre-bid minutes, deadline extensions, and PQ clarifications.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tender.updates.map((upd) => (
                    <div
                      key={upd.id}
                      className="rounded-lg border border-[#E2E8F0] bg-white p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]">
                            {upd.type}
                          </Badge>
                          <span className="font-mono text-xs font-medium text-[#0F172A]">
                            {upd.corrigendumNo}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            className={
                              upd.impactOnStartup === "Positive"
                                ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                : upd.impactOnStartup === "Restrictive"
                                  ? "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                                  : "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
                            }
                          >
                            {upd.impactOnStartup} Impact
                          </Badge>
                          <span className="text-xs text-[#64748B] tabular-nums">
                            {formatDateIST(upd.date)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                        {upd.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {evaluation.classification === "S6" && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] p-3 text-xs text-[#9A3412]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>Pre-Bid Watch:</strong> Monitor this tab for Buyer Clarification / Corrigendum resolving the conflicting PQ clause before submission.
                  </div>
                </div>
              )}
            </TabsContent>

            {/* TAB 5: 58-POINT BID SYNOPSIS & CUSTOM TEMPLATES */}
            <TabsContent value="synopsis">
              <BidSynopsisTab tender={tender} evaluation={evaluation} />
            </TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
