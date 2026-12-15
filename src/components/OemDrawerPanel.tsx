"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Handshake,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { buildWordCompatibleHtml } from "@/lib/doc-generator";
import { generateMafLetterText } from "@/lib/maf-generator";
import { OemMatchResult } from "@/types/oem";
import { Tender } from "@/types/tender";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TermTooltip } from "@/components/ui/TermTooltip";

export function OemDrawerPanel({
  tender,
  match,
}: {
  tender: Tender;
  match: OemMatchResult;
}) {
  const { oemProfile, addMafRequest, setOemNav, setSelectedTenderId } =
    useTenderContext();

  const [partnerSiName, setPartnerSiName] = useState("");
  const [issuedMsg, setIssuedMsg] = useState("");

  const coveredModels =
    match.matchedProducts.length > 0
      ? match.matchedProducts.map((p) => p.modelName)
      : oemProfile.products.slice(0, 1).map((p) => p.modelName);

  const handleIssueMaf = () => {
    const partner = partnerSiName.trim() || "Authorized Partner SI";
    addMafRequest({
      partnerSiName: partner,
      tenderId: tender.id,
      tenderNumber: tender.tenderNumber,
      tenderTitle: tender.title,
      department: tender.department,
      productsCovered: coveredModels,
      status: "MAF Issued",
      notes: `Issued from OEM Spec-Match (${match.matchScore}% fit)`,
    });

    const letter = generateMafLetterText({
      oem: oemProfile,
      partnerSiName: partner,
      tender,
      tenderNumber: tender.tenderNumber,
      tenderTitle: tender.title,
      department: tender.department,
      productsCovered: coveredModels,
    });

    const blob = new Blob(
      [buildWordCompatibleHtml(`MAF - ${tender.tenderNumber}`, letter)],
      { type: "application/msword" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `MAF_${tender.tenderNumber.replace(/[^a-zA-Z0-9]/g, "_")}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setIssuedMsg(
      `MAF logged & downloaded for "${partner}" (${coveredModels.join(", ")}).`
    );
    setPartnerSiName("");
  };

  return (
    <div className="space-y-4">
      {/* Spec Match Summary */}
      <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA]/70 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
            <Cpu className="h-3.5 w-3.5" />
            <span>
              <TermTooltip term="OEM" /> Technical Spec-Match ({match.matchScore}
              %)
            </span>
          </span>
          <Badge className="bg-white text-[#0F766E] border-[#99F6E4]">
            {match.matchTier}
          </Badge>
        </div>
        <p className="text-xs text-[#334155] leading-relaxed">
          {match.summaryReason}
        </p>
      </div>

      {/* Matched Products & BOQ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
          <h5 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
            Matched Catalog Products ({match.matchedProducts.length})
          </h5>
          {match.matchedProducts.length === 0 ? (
            <p className="mt-2 text-xs text-[#64748B]">
              No direct model match; check category compatibility.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {match.matchedProducts.map((p) => (
                <li
                  key={p.id}
                  className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5"
                >
                  <div className="font-mono font-semibold text-[#0F172A]">
                    {p.modelName}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {p.category} · MII {p.miiLocalContentPct}%
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
          <h5 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
            <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
            <span>
              Certification &amp; <TermTooltip term="MII" /> Gaps (
              {match.certificationGaps.length})
            </span>
          </h5>
          {match.certificationGaps.length === 0 ? (
            <p className="mt-2 text-xs text-[#059669]">
              All tender MII & certification baselines satisfied by{" "}
              {oemProfile.legalName}.
            </p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs text-[#9A3412]">
              {match.certificationGaps.map((g, i) => (
                <li key={i}>• {g}</li>
              ))}
            </ul>
          )}

          {match.matchedBoqItems.length > 0 && (
            <div className="mt-3 pt-2 border-t border-[#F1F5F9]">
              <div className="text-[11px] font-medium text-[#64748B]">
                Matched <TermTooltip term="BOQ" /> Line Items:
              </div>
              <ul className="mt-1 space-y-0.5 text-[11px] text-[#334155]">
                {match.matchedBoqItems.map((b, i) => (
                  <li key={i}>• {b}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Quick Issue MAF */}
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
            <Handshake className="h-4 w-4 text-[#0F766E]" />
            <span>
              1-Click Issue Manufacturer Authorization Form (
              <TermTooltip term="MAF" />)
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedTenderId(null);
              setOemNav("oem-maf");
            }}
            className="text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
          >
            Open MAF Tracker →
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            className="h-8 text-xs bg-white"
            placeholder="Partner SI / Startup Name (e.g. KavachNet Pvt Ltd)"
            value={partnerSiName}
            onChange={(e) => setPartnerSiName(e.target.value)}
          />
          <Button size="sm" className="h-8 text-xs shrink-0" onClick={handleIssueMaf}>
            <Download className="h-3.5 w-3.5" />
            Log & Download MAF (.doc)
          </Button>
        </div>

        {issuedMsg && (
          <p className="text-xs text-[#065F46] font-medium">{issuedMsg}</p>
        )}
      </div>
    </div>
  );
}
