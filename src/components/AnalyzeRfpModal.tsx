"use client";

import { useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  AlertCircle,
  FileText,
  FileUp,
  Layers,
  Link2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import {
  MAX_COMBINED_PDF_BYTES,
  MAX_MULTI_PDF_COUNT,
  MAX_SINGLE_PDF_BYTES,
  formatClientUploadError,
  uploadAndAnalyzeCombinedRfpPdfs,
  uploadAndAnalyzeRfpPdf,
} from "@/lib/pdf-upload-client";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import {
  checkTenderUpdatesOnServer,
  mergeUpdateCheckIntoTender,
} from "@/lib/tender-update-watch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { Tender } from "@/types/tender";

type UploadMode = "combine" | "separate";

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AnalyzeRfpModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    companyProfile,
    addAnalyzedTender,
    updateTenderRecord,
    setSelectedTenderId,
  } = useTenderContext();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<UploadMode>("combine");
  const [sourceUrlInput, setSourceUrlInput] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [batchSummary, setBatchSummary] = useState<
    Array<{ fileName: string; ok: boolean; message: string }>
  >([]);

  const resetModal = () => {
    setSelectedFiles([]);
    setMode("combine");
    setSourceUrlInput("");
    setIsBusy(false);
    setProgressText("");
    setErrorMsg("");
    setBatchSummary([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const addFiles = (incomingList: FileList | File[] | null | undefined) => {
    if (!incomingList || incomingList.length === 0) return;
    setErrorMsg("");
    setBatchSummary([]);

    const incoming = Array.from(incomingList);
    const errors: string[] = [];
    const validAdditions: File[] = [];

    for (const file of incoming) {
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        errors.push(`"${file.name}" skipped — only PDF (.pdf) files are allowed.`);
        continue;
      }
      if (file.size === 0) {
        errors.push(`"${file.name}" skipped — file is empty.`);
        continue;
      }
      if (file.size > MAX_SINGLE_PDF_BYTES) {
        errors.push(`"${file.name}" skipped — exceeds the 20 MB per-file limit.`);
        continue;
      }
      validAdditions.push(file);
    }

    setSelectedFiles((prev) => {
      const existingKeys = new Set(
        prev.map((f) => `${f.name}:${f.size}:${f.lastModified}`)
      );
      const next = [...prev];
      for (const file of validAdditions) {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (existingKeys.has(key)) continue;
        if (next.length >= MAX_MULTI_PDF_COUNT) {
          errors.push(`Maximum ${MAX_MULTI_PDF_COUNT} PDF files allowed per upload.`);
          break;
        }
        existingKeys.add(key);
        next.push(file);
      }
      return next;
    });

    if (errors.length > 0) {
      setErrorMsg(errors[0]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setErrorMsg("");
  };

  const runBackgroundUpdateCheck = (
    tender: Tender,
    safeSourceUrl: string | null
  ) => {
    void (async () => {
      try {
        const checkRes = await checkTenderUpdatesOnServer({
          tenderNumber: tender.tenderNumber,
          sourceUrl: safeSourceUrl,
          currentDeadline: tender.deadlineDate,
          knownDocumentUrls: tender.officialDocuments
            .map((d) => d.downloadUrl || d.sourcePortalUrl)
            .filter(Boolean),
        });

        const { updatedTender, addedCorrigendaCount, deadlineUpdated } =
          mergeUpdateCheckIntoTender(tender, checkRes, safeSourceUrl);

        updateTenderRecord(tender.id, (prev) => ({
          ...prev,
          sourceUrl: updatedTender.sourceUrl,
          linkedLiveTenderId: updatedTender.linkedLiveTenderId,
          lastUpdateCheckAt: updatedTender.lastUpdateCheckAt,
          lastUpdateStatus: updatedTender.lastUpdateStatus,
          deadlineDate: updatedTender.deadlineDate,
          updates: updatedTender.updates,
          officialDocuments: updatedTender.officialDocuments,
        }));

        if (checkRes.matchedLiveTenderId) {
          showToast(
            addedCorrigendaCount > 0 || deadlineUpdated
              ? "Auto-linked to live portal record with new updates"
              : "Auto-linked to live portal record",
            "success"
          );
        } else if (checkRes.status === "update_found") {
          showToast("Updates detected on official notice URL", "success");
        } else if (checkRes.status === "captcha_protected") {
          showToast(
            "Portal is CAPTCHA-protected — manual check recommended",
            "info"
          );
        }
      } catch {
        // Non-fatal background check
      }
    })();
  };

  const handleAnalyze = async () => {
    if (selectedFiles.length === 0) return;
    setErrorMsg("");
    setBatchSummary([]);

    const totalBytes = selectedFiles.reduce((acc, f) => acc + f.size, 0);
    if (mode === "combine" && totalBytes > MAX_COMBINED_PDF_BYTES) {
      setErrorMsg(
        "Combined PDF size exceeds the 40 MB safety limit. Remove a large file or switch to 'Analyze Separately'."
      );
      return;
    }

    let safeSourceUrl: string | null = null;
    if (mode === "combine") {
      const trimmedUrl = sourceUrlInput.trim();
      safeSourceUrl = trimmedUrl ? sanitizeExternalHttpUrl(trimmedUrl) : null;
      if (trimmedUrl && !safeSourceUrl) {
        setErrorMsg(
          "Please enter a valid public HTTP/HTTPS official tender portal URL, or leave it blank."
        );
        return;
      }
    }

    setIsBusy(true);

    try {
      if (mode === "combine") {
        setProgressText(
          selectedFiles.length === 1
            ? `Analyzing ${selectedFiles[0].name}...`
            : `Analyzing ${selectedFiles.length} PDFs together...`
        );

        const analyzedTender =
          selectedFiles.length === 1
            ? await uploadAndAnalyzeRfpPdf(selectedFiles[0], companyProfile)
            : await uploadAndAnalyzeCombinedRfpPdfs(
                selectedFiles,
                companyProfile
              );

        const tenderWithUrl = safeSourceUrl
          ? { ...analyzedTender, sourceUrl: safeSourceUrl }
          : analyzedTender;

        addAnalyzedTender(tenderWithUrl);
        setSelectedTenderId(tenderWithUrl.id);
        onOpenChange(false);
        resetModal();
        runBackgroundUpdateCheck(tenderWithUrl, safeSourceUrl);
        return;
      }

      // Separate (batch) mode — run sequentially via single-file endpoint
      const results: Array<{
        fileName: string;
        ok: boolean;
        message: string;
        tender?: Tender;
      }> = [];

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setProgressText(
          `Analyzing ${i + 1} of ${selectedFiles.length}: ${file.name}...`
        );
        try {
          const tender = await uploadAndAnalyzeRfpPdf(file, companyProfile);
          addAnalyzedTender(tender);
          runBackgroundUpdateCheck(tender, null);
          results.push({
            fileName: file.name,
            ok: true,
            message: tender.title,
            tender,
          });
        } catch (err) {
          results.push({
            fileName: file.name,
            ok: false,
            message: formatClientUploadError(err),
          });
        }
      }

      const succeeded = results.filter((r) => r.ok && r.tender);
      const failed = results.filter((r) => !r.ok);

      if (failed.length === 0 && succeeded.length > 0) {
        const lastTender = succeeded[succeeded.length - 1].tender!;
        setSelectedTenderId(lastTender.id);
        showToast(
          `Analyzed ${succeeded.length} tender PDF${succeeded.length === 1 ? "" : "s"} successfully`,
          "success"
        );
        onOpenChange(false);
        resetModal();
      } else {
        setBatchSummary(
          results.map((r) => ({
            fileName: r.fileName,
            ok: r.ok,
            message: r.message,
          }))
        );
        if (succeeded.length > 0) {
          setSelectedTenderId(succeeded[succeeded.length - 1].tender!.id);
          showToast(
            `${succeeded.length} analyzed, ${failed.length} failed`,
            "info"
          );
        }
        setErrorMsg(
          succeeded.length === 0
            ? "All files failed to analyze. Review the errors below."
            : `${succeeded.length} of ${results.length} PDF(s) succeeded. Review failed file(s) below.`
        );
      }
    } catch (err) {
      setErrorMsg(formatClientUploadError(err));
    } finally {
      setIsBusy(false);
      setProgressText("");
    }
  };

  const totalBytes = selectedFiles.reduce((acc, f) => acc + f.size, 0);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!isBusy) {
          onOpenChange(next);
          if (!next) resetModal();
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/25 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl focus:outline-none max-h-[90vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <DialogPrimitive.Title className="text-sm font-semibold text-[#0F172A]">
                  Analyze Government RFP PDF
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-[#64748B]">
                  Upload up to {MAX_MULTI_PDF_COUNT} PDFs (RFP, ATC, BOQ,
                  Corrigendum). Our 12-parameter engine verifies S1–S7
                  eligibility.
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                disabled={isBusy}
                aria-label="Close"
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </DialogPrimitive.Close>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isBusy) setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (!isBusy) addFiles(e.dataTransfer.files);
            }}
            onClick={() => !isBusy && fileInputRef.current?.click()}
            className={cn(
              "mt-4 flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 text-center transition-colors cursor-pointer",
              dragActive
                ? "border-[#0F766E] bg-[#F0FDFA]/60"
                : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0F766E]/60",
              isBusy && "pointer-events-none opacity-60"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={(e) => addFiles(e.target.files)}
            />
            <FileUp className="h-6 w-6 text-[#0F766E]" />
            <div className="mt-2 text-sm font-medium text-[#0F172A]">
              Drop GeM / CPPP / State RFP PDFs here, or click to browse
            </div>
            <div className="mt-0.5 text-xs text-[#64748B]">
              Up to {MAX_MULTI_PDF_COUNT} PDFs · Max 20 MB per file (ATC, BOQ &amp;
              Corrigendum supported)
            </div>
          </div>

          {/* Selected Files List */}
          {selectedFiles.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#475569]">
                <span>
                  Selected Files ({selectedFiles.length}/{MAX_MULTI_PDF_COUNT})
                </span>
                <span className="tabular-nums text-[#64748B]">
                  Total: {formatMb(totalBytes)}
                </span>
              </div>
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1.5">
                {selectedFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5 text-xs border border-[#E2E8F0]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                      <span className="truncate font-medium text-[#0F172A]">
                        {file.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] text-[#64748B] tabular-nums">
                        {formatMb(file.size)}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Remove ${file.name}`}
                        onClick={() => removeFile(idx)}
                        className="rounded p-0.5 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#475569] cursor-pointer disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 2-Option Mode Toggle */}
          <div className="mt-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#334155]">
              <Layers className="h-3.5 w-3.5 text-[#0F766E]" />
              Upload Mode
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setMode("combine")}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer disabled:opacity-50",
                  mode === "combine"
                    ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F172A]"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                )}
              >
                <div className="text-xs font-semibold">Combine as 1 Tender</div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">
                  Main RFP + ATC + BOQ + Corrigendum
                </div>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setMode("separate")}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer disabled:opacity-50",
                  mode === "separate"
                    ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F172A]"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                )}
              >
                <div className="text-xs font-semibold">Analyze Separately</div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">
                  Batch — 1 tender card per PDF
                </div>
              </button>
            </div>
          </div>

          {/* Optional Official Tender Portal URL (Combine mode) */}
          {mode === "combine" && (
            <div className="mt-3.5 space-y-1.5">
              <label
                htmlFor="rfp-source-url"
                className="flex items-center gap-1.5 text-xs font-medium text-[#334155]"
              >
                <Link2 className="h-3.5 w-3.5 text-[#0F766E]" />
                Official Tender Portal URL (optional — for update tracking)
              </label>
              <Input
                id="rfp-source-url"
                type="url"
                value={sourceUrlInput}
                onChange={(e) => setSourceUrlInput(e.target.value)}
                disabled={isBusy}
                placeholder="https://eprocure.gov.in/... or https://www.becil.com/..."
                className="h-8 text-xs border-[#E2E8F0] bg-white"
              />
            </div>
          )}

          {/* Live Progress Banner */}
          {isBusy && (
            <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#0F172A]">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0F766E]" />
              <span className="truncate font-medium">
                {progressText || "Analyzing RFP document(s)..."}
              </span>
            </div>
          )}

          {/* Batch Summary (only when some/all files fail) */}
          {batchSummary.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px]">
              {batchSummary.map((item, idx) => (
                <li
                  key={`${item.fileName}-${idx}`}
                  className={cn(
                    "flex items-start justify-between gap-2",
                    item.ok ? "text-[#065F46]" : "text-[#991B1B]"
                  )}
                >
                  <span className="font-medium truncate">{item.fileName}</span>
                  <span className="text-right shrink-0 max-w-[60%] truncate">
                    {item.ok ? "Added" : item.message}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
            <span className="text-[11px] text-[#64748B]">
              Evaluating for <strong>{companyProfile.companyName}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  onOpenChange(false);
                  resetModal();
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={selectedFiles.length === 0 || isBusy}
                onClick={() => void handleAnalyze()}
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    {mode === "combine"
                      ? selectedFiles.length > 1
                        ? `Analyze ${selectedFiles.length} PDFs`
                        : "Run AI Analysis"
                      : `Run Batch (${selectedFiles.length})`}
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
