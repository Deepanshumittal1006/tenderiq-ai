"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Handshake,
  Plus,
  Trash2,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { buildWordCompatibleHtml } from "@/lib/doc-generator";
import { generateMafLetterFromRequest } from "@/lib/maf-generator";
import { formatDateIST } from "@/lib/formatters";
import { MafRequest, MafStatus } from "@/types/oem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TermTooltip } from "@/components/ui/TermTooltip";

function mafStatusClass(status: MafStatus): string {
  switch (status) {
    case "Bid Won":
      return "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]";
    case "MAF Issued":
      return "bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]";
    case "Approved":
      return "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]";
    case "Requested":
      return "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]";
  }
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function OemMafTrackerView() {
  const {
    mafRequests,
    addMafRequest,
    updateMafStatus,
    deleteMafRequest,
    oemProfile,
    allTenders,
  } = useTenderContext();

  const [partnerName, setPartnerName] = useState("");
  const [selectedTenderId, setSelectedTenderId] = useState(
    allTenders[0]?.id ?? ""
  );
  const [selectedProducts, setSelectedProducts] = useState<string[]>(
    oemProfile.products.slice(0, 1).map((p) => p.modelName)
  );
  const [previewReqId, setPreviewReqId] = useState<string | null>(
    mafRequests[0]?.id ?? null
  );
  const [copied, setCopied] = useState(false);

  const activePreviewReq: MafRequest | null =
    mafRequests.find((m) => m.id === previewReqId) ?? mafRequests[0] ?? null;

  const previewTender = activePreviewReq
    ? allTenders.find((t) => t.id === activePreviewReq.tenderId)
    : undefined;

  const mafLetterText = activePreviewReq
    ? generateMafLetterFromRequest(activePreviewReq, oemProfile, previewTender)
    : "";

  const handleCreateMaf = () => {
    const t = allTenders.find((x) => x.id === selectedTenderId);
    if (!partnerName.trim() || !t) return;
    const created = addMafRequest({
      partnerSiName: partnerName.trim(),
      tenderId: t.id,
      tenderNumber: t.tenderNumber,
      tenderTitle: t.title,
      department: t.department,
      productsCovered:
        selectedProducts.length > 0
          ? selectedProducts
          : oemProfile.products.slice(0, 1).map((p) => p.modelName),
      status: "Requested",
    });
    setPartnerName("");
    setPreviewReqId(created.id);
  };

  const toggleProductChoice = (modelName: string) => {
    setSelectedProducts((prev) =>
      prev.includes(modelName)
        ? prev.filter((m) => m !== modelName)
        : [...prev, modelName]
    );
  };

  return (
    <div className="space-y-5">
      {/* Create MAF Entry */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Handshake className="h-4 w-4 text-[#0F766E]" />
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Log Partner / Startup MAF Request
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="text-xs font-medium text-[#334155]">
              Partner <TermTooltip term="SI" /> / Startup Legal Name
            </label>
            <Input
              className="mt-1"
              placeholder="e.g. KavachNet Innovations Pvt Ltd"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
            />
          </div>
          <div className="md:col-span-6">
            <label className="text-xs font-medium text-[#334155]">
              Target Government Tender
            </label>
            <Select
              className="mt-1"
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
            >
              {allTenders.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.portal}] {t.tenderNumber} — {t.title.slice(0, 64)}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-2 flex items-end">
            <Button
              className="w-full"
              disabled={!partnerName.trim() || !selectedTenderId}
              onClick={handleCreateMaf}
            >
              <Plus className="h-4 w-4" />
              Add MAF
            </Button>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#334155]">
            Products Covered in <TermTooltip term="MAF" />
          </label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {oemProfile.products.map((p) => {
              const active = selectedProducts.includes(p.modelName);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProductChoice(p.modelName)}
                  className={`rounded border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                    active
                      ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-medium"
                      : "border-[#E2E8F0] bg-white text-[#64748B]"
                  }`}
                >
                  {p.modelName}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* MAF Pipeline Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-4 py-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Partner <TermTooltip term="MAF" /> Tracker ({mafRequests.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="px-4 py-2.5 font-medium">
                  Partner <TermTooltip term="SI" /> / Startup
                </th>
                <th className="px-3 py-2.5 font-medium">Tender</th>
                <th className="px-3 py-2.5 font-medium">Products Covered</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Updated</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {mafRequests.map((req) => (
                <tr
                  key={req.id}
                  className={
                    activePreviewReq?.id === req.id ? "bg-[#F0FDFA]/40" : ""
                  }
                >
                  <td className="px-4 py-3 font-medium text-[#0F172A]">
                    {req.partnerSiName}
                  </td>
                  <td className="px-3 py-3 max-w-[260px]">
                    <div className="font-mono text-[11px] text-[#0F766E]">
                      {req.tenderNumber}
                    </div>
                    <div className="truncate text-[#64748B]">
                      {req.tenderTitle}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {req.productsCovered.map((m) => (
                        <Badge
                          key={m}
                          className="bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] font-mono text-[10px]"
                        >
                          {m}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Select
                      aria-label={`Status for ${req.partnerSiName}`}
                      className={`h-7 text-xs w-32 ${mafStatusClass(req.status)}`}
                      value={req.status}
                      onChange={(e) =>
                        updateMafStatus(req.id, e.target.value as MafStatus)
                      }
                    >
                      <option value="Requested">Requested</option>
                      <option value="Approved">Approved</option>
                      <option value="MAF Issued">MAF Issued</option>
                      <option value="Bid Won">Bid Won</option>
                    </Select>
                  </td>
                  <td className="px-3 py-3 font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                    {formatDateIST(req.updatedDate)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => setPreviewReqId(req.id)}
                      >
                        <FileText className="h-3 w-3 text-[#0F766E]" />
                        MAF Letter
                      </Button>
                      <button
                        type="button"
                        aria-label="Delete MAF entry"
                        onClick={() => deleteMafRequest(req.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 1-Click MAF Letter Generator Preview */}
      {activePreviewReq && (
        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                1-Click MAF Letter Preview — {activePreviewReq.partnerSiName}
              </h3>
              <p className="text-xs text-[#64748B]">
                Pre-filled for Tender{" "}
                <span className="font-mono">{activePreviewReq.tenderNumber}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(mafLetterText);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  } catch {
                    // Clipboard ignored
                  }
                }}
              >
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
                  downloadBlob(
                    `MAF_${activePreviewReq.tenderNumber.replace(/[^a-zA-Z0-9]/g, "_")}.txt`,
                    mafLetterText,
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
                  downloadBlob(
                    `MAF_${activePreviewReq.tenderNumber.replace(/[^a-zA-Z0-9]/g, "_")}.doc`,
                    buildWordCompatibleHtml(
                      `MAF - ${activePreviewReq.tenderNumber}`,
                      mafLetterText
                    ),
                    "application/msword"
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                .DOC (Word)
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#1E293B]">
              {mafLetterText}
            </pre>
          </div>
        </Card>
      )}
    </div>
  );
}
