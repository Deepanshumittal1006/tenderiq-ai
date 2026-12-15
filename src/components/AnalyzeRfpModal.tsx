"use client";

import { useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { savePdfBlob } from "@/lib/pdf-storage";
import { Tender } from "@/types/tender";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StepState = "idle" | "uploading" | "extracting" | "evaluating" | "done" | "error";

function formatUiErrorMessage(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Failed to analyze RFP PDF.";
  const jsonStart = raw.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: string | { message?: string };
      };
      if (typeof parsed.error === "string") return parsed.error;
      if (parsed.error && typeof parsed.error.message === "string") {
        return parsed.error.message;
      }
    } catch {
      // Fallback below
    }
  }
  return raw;
}

export function AnalyzeRfpModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { companyProfile, addAnalyzedTender, setSelectedTenderId } =
    useTenderContext();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [step, setStep] = useState<StepState>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const resetModal = () => {
    setSelectedFile(null);
    setStep("idle");
    setErrorMsg("");
  };

  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setErrorMsg("Please select a valid PDF (.pdf) RFP document.");
      return;
    }
    setErrorMsg("");
    setSelectedFile(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setErrorMsg("");
    setStep("uploading");

    try {
      const blobKey = `rfp-blob-${Date.now()}`;
      await savePdfBlob(blobKey, selectedFile);

      setStep("extracting");
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("profile", JSON.stringify(companyProfile));
      formData.append("blobKey", blobKey);

      const res = await fetch("/api/analyze-rfp", {
        method: "POST",
        body: formData,
      });

      setStep("evaluating");
      let data: { tender?: Tender; error?: string } = {};
      try {
        data = (await res.json()) as { tender?: Tender; error?: string };
      } catch {
        throw new Error(
          `Server returned an unexpected response (HTTP ${res.status}). Please try again.`
        );
      }

      if (!res.ok || !data.tender) {
        throw new Error(data.error || `Analysis failed (HTTP ${res.status}).`);
      }

      addAnalyzedTender(data.tender);
      setStep("done");
      setSelectedTenderId(data.tender.id);
      onOpenChange(false);
      resetModal();
    } catch (err) {
      setStep("error");
      setErrorMsg(formatUiErrorMessage(err));
    }
  };

  const isBusy =
    step === "uploading" || step === "extracting" || step === "evaluating";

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
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl focus:outline-none">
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
                  Gemini AI extracts BOQ & verbatim clauses; our 12-parameter
                  engine verifies S1–S7 eligibility.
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
              if (!isBusy) handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => !isBusy && fileInputRef.current?.click()}
            className={cn(
              "mt-4 flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors cursor-pointer",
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
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <FileUp className="h-7 w-7 text-[#0F766E]" />
            {selectedFile ? (
              <div className="mt-2">
                <div className="text-sm font-medium text-[#0F172A]">
                  {selectedFile.name}
                </div>
                <div className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to
                  analyze
                </div>
              </div>
            ) : (
              <div className="mt-2">
                <div className="text-sm font-medium text-[#0F172A]">
                  Drop GeM / CPPP / State RFP PDF here, or click to browse
                </div>
                <div className="mt-0.5 text-xs text-[#64748B]">
                  Supports full tender PDFs up to 20 MB (with ATC & Annexures)
                </div>
              </div>
            )}
          </div>

          {/* Step Progress */}
          {isBusy && (
            <div className="mt-4 space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              {[
                { key: "uploading", label: "Storing source PDF locally & preparing upload..." },
                { key: "extracting", label: "Extracting BOQ, Turnover, EMD & verbatim clauses via Gemini..." },
                { key: "evaluating", label: "Evaluating 12 GoI parameters & S1–S7 classification..." },
              ].map((s, idx) => {
                const order = { uploading: 0, extracting: 1, evaluating: 2 };
                const curIdx = order[step as keyof typeof order] ?? 0;
                const done = idx < curIdx;
                const active = idx === curIdx;
                return (
                  <div key={s.key} className="flex items-center gap-2">
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border border-[#CBD5E1]" />
                    )}
                    <span
                      className={cn(
                        active
                          ? "font-medium text-[#0F172A]"
                          : done
                            ? "text-[#059669]"
                            : "text-[#94A3B8]"
                      )}
                    >
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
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
                disabled={!selectedFile || isBusy}
                onClick={handleAnalyze}
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Run AI Analysis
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
