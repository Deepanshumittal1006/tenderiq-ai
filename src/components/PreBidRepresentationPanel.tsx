"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mail,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { CompanyProfile, EligibilityResult, Tender } from "@/types/tender";
import {
  getAverageTurnoverLakhs,
} from "@/lib/eligibility-engine";
import { getCompanyAgeYears } from "@/lib/formatters";
import {
  buildDeterministicPreBidDraft,
  PreBidDraft,
  PreBidQueryRow,
  PreBidTenderInput,
} from "@/lib/pre-bid-queries";
import {
  exportPreBidQueriesXlsx,
  exportPreBidRepresentationDoc,
} from "@/lib/pre-bid-export";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/ToastProvider";

interface PreBidRepresentationPanelProps {
  tender: Tender;
  evaluation: EligibilityResult;
  companyProfile: CompanyProfile;
}

export function PreBidRepresentationPanel({
  tender,
  evaluation,
  companyProfile,
}: PreBidRepresentationPanelProps) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<PreBidDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedTable, setCopiedTable] = useState(false);
  const [exportingXlsx, setExportingXlsx] = useState(false);

  const isUnanalyzedLive = Boolean(
    tender.isLiveSynced && !tender.aiDeepAnalyzed
  );

  const tenderMeta: PreBidTenderInput = {
    title: tender.title,
    referenceId: tender.tenderNumber || "Not Mentioned",
    portal: tender.portal,
    department: tender.department || "Concerned Department",
    submissionDeadline: tender.deadlineDate,
    briefSynopsis: tender.briefSynopsis,
    policyNotes: evaluation.recommendedActions.join(" "),
  };

  const payload = {
    tender: tenderMeta,
    eligibilityGaps: evaluation.eligibilityGaps.map((g) => ({
      parameter: g.parameter,
      severity: g.severity,
      requiredValue: g.requiredValue,
      companyValue: g.companyValue,
      gapSummary: g.gapSummary,
      evidence: g.evidence,
      remediation: g.remediation,
    })),
    companyProfile: {
      name: companyProfile.companyName,
      dpiitRecognized: companyProfile.dpiitRegistered,
      dpiitNumber: companyProfile.dpiitNumber,
      udyamRegistered: companyProfile.udyamRegistered,
      udyamNumber: companyProfile.udyamNumber,
      turnoverLakhs: getAverageTurnoverLakhs(companyProfile),
      yearsActive: getCompanyAgeYears(companyProfile.incorporationDate),
      certifications: companyProfile.certifications,
    },
  };

  const handleGenerate = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/pre-bid-queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to generate pre-bid queries.");
      }
      setDraft(data as PreBidDraft);
    } catch (err) {
      const fallback = buildDeterministicPreBidDraft(payload);
      setDraft({
        ...fallback,
        fallbackReason:
          err instanceof Error
            ? `${err.message} — generated draft directly from eligibility gaps.`
            : "Generated draft directly from eligibility gaps.",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateRow = (
    index: number,
    field: keyof PreBidQueryRow,
    value: string
  ) => {
    if (!draft) return;
    const nextQueries = draft.queries.map((row, idx) =>
      idx === index ? { ...row, [field]: value } : row
    );
    setDraft({ ...draft, queries: nextQueries });
  };

  const addRow = () => {
    if (!draft) return;
    const nextSr = draft.queries.length + 1;
    setDraft({
      ...draft,
      queries: [
        ...draft.queries,
        {
          srNo: nextSr,
          clauseRef: "Not Mentioned (verify in RFP PDF)",
          rfpRequirement: "",
          issueConcern: "",
          requestedAmendment: "",
          policyReference: "GFR 2017 Rule 173(i) (as applicable)",
        },
      ],
    });
  };

  const removeRow = (index: number) => {
    if (!draft) return;
    const nextQueries = draft.queries
      .filter((_, idx) => idx !== index)
      .map((row, idx) => ({ ...row, srNo: idx + 1 }));
    setDraft({ ...draft, queries: nextQueries });
  };

  const handleCopyEmail = async () => {
    if (!draft) return;
    const text = `Subject: ${draft.emailSubject}\n\n${draft.emailBody}`;
    await navigator.clipboard.writeText(text);
    setCopiedEmail(true);
    showToast("Pre-bid email copied to clipboard");
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleCopyTable = async () => {
    if (!draft) return;
    const header = [
      "Sr.",
      "Clause / Ref",
      "RFP Requirement",
      "Issue / Concern",
      "Requested Amendment",
      "Policy Reference",
    ].join("\t");
    const rows = draft.queries.map((q) =>
      [
        q.srNo,
        q.clauseRef,
        q.rfpRequirement,
        q.issueConcern,
        q.requestedAmendment,
        q.policyReference,
      ]
        .map((c) => String(c).replace(/\s+/g, " ").trim())
        .join("\t")
    );
    await navigator.clipboard.writeText([header, ...rows].join("\n"));
    setCopiedTable(true);
    showToast("Pre-bid query table copied");
    setTimeout(() => setCopiedTable(false), 1800);
  };

  const handleExportXlsx = async () => {
    if (!draft) return;
    setExportingXlsx(true);
    try {
      await exportPreBidQueriesXlsx(tenderMeta, draft);
    } finally {
      setExportingXlsx(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-4 w-4 text-[#0F766E]" />
            <h5 className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
              Auto Pre-Bid Query &amp; Representation Generator
            </h5>
          </div>
          {isUnanalyzedLive ? (
            <p className="mt-1 text-[11px] text-[#64748B]">
              Run AI Deep Analysis first for exact RFP clause references, or generate a draft from the current gaps.
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-[#64748B]">
              Convert detected eligibility gaps into a formal pre-bid clarification table and representation email.
            </p>
          )}
        </div>

        <Button
          size="sm"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="h-8 text-xs shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating Draft...
            </>
          ) : draft ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Generate Pre-Bid Queries
            </>
          )}
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {draft && (
        <div className="space-y-4 pt-2 border-t border-[#F1F5F9]">
          {/* Source / Fallback Note & Export Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                className={
                  draft.source === "ai"
                    ? "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] text-[10px]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] text-[10px]"
                }
              >
                {draft.source === "ai"
                  ? "AI-Assisted Pre-Bid Draft"
                  : "Deterministic Gap Draft"}
              </Badge>
              {draft.fallbackReason && (
                <span className="text-[11px] text-[#64748B]">
                  {draft.fallbackReason}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => void handleCopyEmail()}
              >
                {copiedEmail ? (
                  <Check className="h-3 w-3 text-[#0F766E]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedEmail ? "Copied Email" : "Copy Email"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => void handleCopyTable()}
              >
                {copiedTable ? (
                  <Check className="h-3 w-3 text-[#0F766E]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedTable ? "Copied Table" : "Copy Table"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                disabled={exportingXlsx}
                onClick={() => void handleExportXlsx()}
              >
                {exportingXlsx ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3 w-3 text-[#0F766E]" />
                )}
                Export .xlsx
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => exportPreBidRepresentationDoc(tenderMeta, draft)}
              >
                <FileText className="h-3 w-3 text-[#0F766E]" />
                Export .doc
              </Button>
            </div>
          </div>

          {/* 1. Editable Queries Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">
                1. Editable Pre-Bid Queries Table ({draft.queries.length})
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={addRow}
              >
                <Plus className="h-3 w-3" />
                Add Row
              </Button>
            </div>

            <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wide text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-2 py-2 w-10 text-center">Sr.</th>
                    <th className="px-2 py-2 w-36">Clause / Ref</th>
                    <th className="px-2 py-2 w-40">RFP Requirement</th>
                    <th className="px-2 py-2 w-44">Issue / Concern</th>
                    <th className="px-2 py-2 w-56">Requested Amendment</th>
                    <th className="px-2 py-2 w-44">Policy Reference</th>
                    <th className="px-2 py-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {draft.queries.map((q, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="px-2 py-2 text-center font-mono text-[11px] text-[#64748B]">
                        {q.srNo}
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          value={q.clauseRef}
                          onChange={(e) =>
                            updateRow(idx, "clauseRef", e.target.value)
                          }
                          className="h-8 text-[11px] bg-[#F8FAFC]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Textarea
                          rows={2}
                          value={q.rfpRequirement}
                          onChange={(e) =>
                            updateRow(idx, "rfpRequirement", e.target.value)
                          }
                          className="min-h-[54px] text-[11px] bg-[#F8FAFC]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Textarea
                          rows={2}
                          value={q.issueConcern}
                          onChange={(e) =>
                            updateRow(idx, "issueConcern", e.target.value)
                          }
                          className="min-h-[54px] text-[11px] bg-[#F8FAFC]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Textarea
                          rows={2}
                          value={q.requestedAmendment}
                          onChange={(e) =>
                            updateRow(idx, "requestedAmendment", e.target.value)
                          }
                          className="min-h-[54px] text-[11px] bg-white"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Textarea
                          rows={2}
                          value={q.policyReference}
                          onChange={(e) =>
                            updateRow(idx, "policyReference", e.target.value)
                          }
                          className="min-h-[54px] text-[11px] bg-[#F8FAFC]"
                        />
                      </td>
                      <td className="px-1.5 py-2 text-center">
                        <button
                          type="button"
                          aria-label="Delete query row"
                          onClick={() => removeRow(idx)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Formal Representation Email Draft */}
          <div className="space-y-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <Mail className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>2. Formal Representation Email Draft</span>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                Email Subject
              </label>
              <Input
                value={draft.emailSubject}
                onChange={(e) =>
                  setDraft({ ...draft, emailSubject: e.target.value })
                }
                className="h-8 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                Email Body
              </label>
              <Textarea
                rows={10}
                value={draft.emailBody}
                onChange={(e) =>
                  setDraft({ ...draft, emailBody: e.target.value })
                }
                className="text-xs leading-relaxed bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
