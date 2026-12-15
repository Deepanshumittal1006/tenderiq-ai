"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { buildBidSynopsisRows } from "@/lib/bid-synopsis";
import {
  exportBidSynopsisXlsx,
  exportCustomTemplateXlsx,
} from "@/lib/excel-synopsis";
import { parseCustomTemplateFile } from "@/lib/custom-template";
import { getPdfBlob } from "@/lib/pdf-storage";
import {
  formatClientUploadError,
  uploadAndAnalyzeRfpPdf,
} from "@/lib/pdf-upload-client";
import {
  CustomTemplateAnswer,
  EligibilityResult,
  Tender,
} from "@/types/tender";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TermTooltip } from "@/components/ui/TermTooltip";
import { cn } from "@/lib/utils";

function renderSynopsisLabel(key: string, label: string) {
  switch (key) {
    case "emdAmount":
      return (
        <>
          <TermTooltip term="EMD" /> Amount
        </>
      );
    case "emdInFavour":
      return (
        <>
          <TermTooltip term="EMD" /> In Favour
        </>
      );
    case "emdValidity":
      return (
        <>
          <TermTooltip term="EMD" /> Validity
        </>
      );
    case "paymentModeOfEmd":
      return (
        <>
          Payment Mode of <TermTooltip term="EMD" />
        </>
      );
    case "emdExemption":
      return (
        <>
          <TermTooltip term="EMD" /> Exemption
        </>
      );
    case "pbg":
      return (
        <div>
          <div>
            Security Deposit After Winning (<TermTooltip term="PBG" label="PBG" />)
          </div>
          <div className="text-[10px] font-normal text-[#64748B]">
            Official: PBG (%, Amount, Duration)
          </div>
        </div>
      );
    case "jvAllowed":
      return (
        <>
          <TermTooltip term="JV" /> Allowed or Not
        </>
      );
    case "eligibilityTechnical":
      return (
        <>
          Eligibility Criteria (<TermTooltip term="PQ" />) — Technical
          Capability / Experience
        </>
      );
    case "eligibilityFinancial":
      return (
        <div>
          <div>
            Financial Eligibility Rules (<TermTooltip term="PQ" />)
          </div>
          <div className="text-[10px] font-normal text-[#64748B]">
            Official: Financial PQ Criteria
          </div>
        </div>
      );
    case "qcbs":
      return (
        <div>
          <div>
            Quality + Price Scoring (<TermTooltip term="QCBS" />)
          </div>
          <div className="text-[10px] font-normal text-[#64748B]">
            Official: QCBS (if any)
          </div>
        </div>
      );
    case "msePreference":
      return (
        <>
          <TermTooltip term="MSE" label="MSE" /> Preference (Y/N)
        </>
      );
    case "miiPreference":
      return (
        <>
          <TermTooltip term="MII" /> Preference (Y/N)
        </>
      );
    case "msmeMseExemption":
      return (
        <>
          <TermTooltip term="MSE" label="MSME / MSE" /> Exemption
          (State/Central)
        </>
      );
    case "manpowerOm":
      return (
        <>
          No of Manpower Mandatory or Optional During{" "}
          <TermTooltip term="O&M" />
        </>
      );
    case "reverseAuction":
      return (
        <div>
          <div>
            Live Reverse Auction (<TermTooltip term="RA" />)
          </div>
          <div className="text-[10px] font-normal text-[#64748B]">
            Official: RA (Reverse Auction)
          </div>
        </div>
      );
    case "sla":
      return (
        <>
          <TermTooltip term="SLA" /> (Service Level Agreement)
        </>
      );
    case "defectLiabilityPeriod":
      return (
        <div>
          <div>
            Free Repair / Support Period (<TermTooltip term="DLP" />)
          </div>
          <div className="text-[10px] font-normal text-[#64748B]">
            Official: Defect Liability Period
          </div>
        </div>
      );
    case "liquidatedDamages":
      return (
        <div>
          <div>
            Late Delivery Penalty (<TermTooltip term="LD" label="LD Clause" />)
          </div>
          <div className="text-[10px] font-normal text-[#64748B]">
            Official: Liquidated Damages Clause
          </div>
        </div>
      );
    default:
      return label;
  }
}

export function BidSynopsisTab({
  tender,
  evaluation,
}: {
  tender: Tender;
  evaluation: EligibilityResult;
}) {
  const {
    companyProfile,
    preparedBy,
    setPreparedBy,
    synopsisOverrides,
    updateSynopsisOverrides,
    customTemplates,
    addCustomTemplate,
    removeCustomTemplate,
    customAnswersMap,
    saveCustomAnswers,
    analyzeLiveTender,
    addAnalyzedTender,
    setSelectedTenderId,
  } = useTenderContext();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const livePdfInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [fillingCustom, setFillingCustom] = useState(false);
  const [exportingCustom, setExportingCustom] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const [autoFillingLive, setAutoFillingLive] = useState(false);
  const [uploadingLivePdf, setUploadingLivePdf] = useState(false);
  const [liveFillError, setLiveFillError] = useState("");

  const isIncompleteLiveSync = Boolean(
    tender.isLiveSynced &&
      !tender.aiDeepAnalyzed &&
      (!tender.scopeOfWorkBrief || tender.boq.length === 0)
  );

  const activeOverrides = synopsisOverrides[tender.id];
  const synopsisRows = buildBidSynopsisRows(
    tender,
    evaluation,
    preparedBy,
    activeOverrides
  );

  const effectiveTemplate =
    customTemplates.find((t) => t.id === selectedTemplateId) ??
    customTemplates[0] ??
    null;

  const filledAnswers = effectiveTemplate
    ? customAnswersMap[`${tender.id}:${effectiveTemplate.id}`] ?? null
    : null;

  const handleUploadTemplate = async (file: File | undefined | null) => {
    if (!file) return;
    setTemplateError("");
    try {
      const fields = await parseCustomTemplateFile(file);
      if (fields.length === 0) {
        setTemplateError(
          "No field labels found in the uploaded file. Put field names in column A (or column B after S.No)."
        );
        return;
      }
      const created = {
        id: `tpl-${Date.now()}`,
        name: file.name,
        uploadedAt: new Date().toISOString().slice(0, 10),
        fields,
      };
      addCustomTemplate(created);
      setSelectedTemplateId(created.id);
    } catch (err) {
      setTemplateError(
        err instanceof Error ? err.message : "Could not parse template file."
      );
    }
  };

  const handleFillCustomTemplate = async () => {
    if (!effectiveTemplate) return;
    setTemplateError("");
    setFillingCustom(true);

    try {
      const formData = new FormData();
      formData.append("fields", JSON.stringify(effectiveTemplate.fields));

      const tenderContextPayload = {
        tenderNumber: tender.tenderNumber,
        portal: tender.portal,
        domain: tender.domain,
        title: tender.title,
        briefSynopsis: tender.briefSynopsis,
        scopeOfWorkBrief: tender.scopeOfWorkBrief,
        department: tender.department,
        location: tender.location,
        state: tender.state,
        estimatedValueLakhs: tender.estimatedValueLakhs,
        publishedDate: tender.publishedDate,
        preBidDate: tender.preBidDate,
        deadlineDate: tender.deadlineDate,
        aiSummary: tender.aiSummary,
        requirements: tender.requirements,
        boq: tender.boq,
        clauses: tender.clauses,
        updates: tender.updates,
        synopsisFields: tender.synopsisFields,
        eligibilityClassification: `${evaluation.classification} (${evaluation.classificationLabel})`,
        readinessScore: `${evaluation.readinessScore}/100`,
      };
      formData.append("tenderContext", JSON.stringify(tenderContextPayload));

      const blobDoc = tender.officialDocuments.find((d) => d.blobKey);
      if (blobDoc?.blobKey) {
        const pdfBlob = await getPdfBlob(blobDoc.blobKey);
        if (pdfBlob) {
          formData.append("file", pdfBlob, blobDoc.fileName);
        }
      }

      const res = await fetch("/api/fill-custom-template", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        answers?: CustomTemplateAnswer[];
        error?: string;
      };
      if (!res.ok || !data.answers) {
        throw new Error(
          data.error || `Failed to fill template (HTTP ${res.status}).`
        );
      }

      saveCustomAnswers(tender.id, effectiveTemplate.id, data.answers);
    } catch (err) {
      setTemplateError(
        err instanceof Error ? err.message : "Failed to fill custom template."
      );
    } finally {
      setFillingCustom(false);
    }
  };

  return (
    <div className="space-y-5">
      {isIncompleteLiveSync && (
        <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#0F766E]">
                Live Portal Listing — Full 58-Point Synopsis Pending
              </div>
              <p className="mt-0.5 text-xs text-[#334155] leading-relaxed">
                This tender was synced from the live portal listing. Run AI Deep
                Analysis or upload its RFP PDF to auto-fill all 58 Bid Synopsis
                points.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={livePdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.currentTarget.value = "";
                  if (!file) return;
                  setLiveFillError("");
                  setUploadingLivePdf(true);
                  try {
                    const analyzed = await uploadAndAnalyzeRfpPdf(
                      file,
                      companyProfile
                    );
                    addAnalyzedTender(analyzed);
                    setSelectedTenderId(analyzed.id);
                  } catch (err) {
                    setLiveFillError(formatClientUploadError(err));
                  } finally {
                    setUploadingLivePdf(false);
                  }
                }}
              />
              <Button
                size="sm"
                disabled={autoFillingLive || uploadingLivePdf}
                onClick={async () => {
                  setLiveFillError("");
                  setAutoFillingLive(true);
                  try {
                    await analyzeLiveTender(tender.id);
                  } catch (err) {
                    setLiveFillError(formatClientUploadError(err));
                  } finally {
                    setAutoFillingLive(false);
                  }
                }}
              >
                {autoFillingLive ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Auto-Filling...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Auto-Fill 58 Points with AI
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={autoFillingLive || uploadingLivePdf}
                onClick={() => livePdfInputRef.current?.click()}
              >
                {uploadingLivePdf ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <FileUp className="h-3.5 w-3.5 text-[#0F766E]" />
                    Upload RFP PDF
                  </>
                )}
              </Button>
            </div>
          </div>
          {liveFillError && (
            <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
              {liveFillError}
            </div>
          )}
        </div>
      )}

      {/* Editable Fields + Download 58-Point Synopsis */}
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
              58-Point Standard Bid Synopsis
            </h4>
            <p className="text-[11px] text-[#64748B]">
              Sheet: <span className="font-mono">SYNOPSIS</span> · Missing PDF
              fields marked strictly as &ldquo;Not mentioned&rdquo;
            </p>
          </div>
          <Button
            size="sm"
            disabled={exportingXlsx}
            onClick={async () => {
              setExportingXlsx(true);
              try {
                await exportBidSynopsisXlsx(tender, synopsisRows);
              } finally {
                setExportingXlsx(false);
              }
            }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {exportingXlsx ? "Generating .xlsx..." : "Download Synopsis (.xlsx)"}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1 border-t border-[#E2E8F0]">
          <div className="sm:col-span-4">
            <label className="text-[11px] font-medium text-[#334155]">
              Prepared By (Saved Globally)
            </label>
            <Input
              className="mt-1 h-8 text-xs bg-white"
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              placeholder="Your Name / Bid Team"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-medium text-[#334155]">
              Winning %
            </label>
            <Input
              type="number"
              min={0}
              max={100}
              className="mt-1 h-8 text-xs bg-white tabular-nums"
              value={
                activeOverrides?.winningPercent ?? evaluation.readinessScore
              }
              onChange={(e) =>
                updateSynopsisOverrides(tender.id, {
                  winningPercent: Math.max(
                    0,
                    Math.min(100, Number(e.target.value) || 0)
                  ),
                })
              }
            />
          </div>
          <div className="sm:col-span-6">
            <label className="text-[11px] font-medium text-[#334155]">
              Remark / Suggestions (Row 53)
            </label>
            <Input
              className="mt-1 h-8 text-xs bg-white"
              value={
                activeOverrides?.remarks ??
                tender.synopsisFields?.remarksSuggestions ??
                ""
              }
              onChange={(e) =>
                updateSynopsisOverrides(tender.id, { remarks: e.target.value })
              }
              placeholder="Add bidder notes, pre-bid strategy, or margin remark..."
            />
          </div>
        </div>
      </div>

      {/* Custom Checklist / Synopsis Template Uploader & Filler */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
              Custom List Template (.xlsx / .csv)
            </h4>
            <p className="text-[11px] text-[#64748B]">
              Upload your own Excel/CSV checklist and auto-fill it for this
              tender with Gemini AI.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              className="hidden"
              onChange={(e) => {
                void handleUploadTemplate(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5 text-[#0F766E]" />
              Upload Custom List Template (.xlsx / .csv)
            </Button>
          </div>
        </div>

        {customTemplates.length > 0 && effectiveTemplate && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9]">
            <div className="w-full sm:w-64">
              <Select
                aria-label="Select custom template"
                className="h-8 text-xs"
                value={effectiveTemplate.id}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                {customTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.fields.length} fields)
                  </option>
                ))}
              </Select>
            </div>

            <Button
              size="sm"
              className="h-8 text-xs"
              disabled={fillingCustom}
              onClick={handleFillCustomTemplate}
            >
              {fillingCustom ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Filling Template...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Fill My Custom List for This Tender
                </>
              )}
            </Button>

            {filledAnswers && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]"
                disabled={exportingCustom}
                onClick={async () => {
                  setExportingCustom(true);
                  try {
                    await exportCustomTemplateXlsx(
                      tender,
                      effectiveTemplate.name,
                      filledAnswers
                    );
                  } finally {
                    setExportingCustom(false);
                  }
                }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Download Filled (.xlsx)
              </Button>
            )}

            <button
              type="button"
              aria-label="Remove selected custom template"
              title="Delete saved template"
              onClick={() => removeCustomTemplate(effectiveTemplate.id)}
              className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {templateError && (
          <div className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{templateError}</span>
          </div>
        )}

        {filledAnswers && effectiveTemplate && (
          <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-3 py-2 font-medium w-10">#</th>
                  <th className="px-3 py-2 font-medium w-2/5">
                    Custom Field ({effectiveTemplate.name})
                  </th>
                  <th className="px-3 py-2 font-medium">
                    Extracted Answer
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {filledAnswers.map((row, idx) => (
                  <tr key={`${row.field}-${idx}`}>
                    <td className="px-3 py-2 font-mono text-[#64748B] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 font-medium text-[#0F172A]">
                      {row.field}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2",
                        row.answer === "Not mentioned"
                          ? "italic text-[#94A3B8]"
                          : "text-[#334155]"
                      )}
                    >
                      {row.answer}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 58-Point Bid Synopsis Table */}
      <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="px-3 py-2.5 font-medium w-12 text-center">
                S.No
              </th>
              <th className="px-3 py-2.5 font-medium w-[38%]">Bid Synopsis</th>
              <th className="px-3 py-2.5 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {synopsisRows.map((row) => {
              const isMissing = row.detail === "Not mentioned";
              const isConclusion = row.key === "conclusion";
              return (
                <tr key={row.sNo} className="hover:bg-[#F8FAFC]/60">
                  <td className="px-3 py-2 text-center font-mono text-[#64748B] tabular-nums align-top">
                    {row.sNo}
                  </td>
                  <td className="px-3 py-2 font-medium text-[#0F172A] align-top">
                    {renderSynopsisLabel(row.key, row.label)}
                  </td>
                  <td
                    className={cn(
                      "px-3 py-2 align-top leading-relaxed whitespace-pre-line break-words",
                      isMissing
                        ? "italic text-[#94A3B8]"
                        : isConclusion
                          ? "font-medium text-[#0F172A]"
                          : "text-[#334155]"
                    )}
                  >
                    {isConclusion ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          className={
                            evaluation.eligibleToBid
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : evaluation.classification === "S6"
                                ? "bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]"
                                : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                          }
                        >
                          {evaluation.eligibleToBid
                            ? "Eligible"
                            : evaluation.classification === "S6"
                              ? "Clarification Needed"
                              : "Not Eligible"}
                        </Badge>
                        <span>{row.detail}</span>
                      </div>
                    ) : (
                      row.detail
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
