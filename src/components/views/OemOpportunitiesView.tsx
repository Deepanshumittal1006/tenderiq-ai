"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  Cpu,
  FileSpreadsheet,
  IndianRupee,
  RotateCcw,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import {
  formatDateIST,
  formatDeadlineCountdown,
  formatINRFromLakhs,
  getDaysRemaining,
} from "@/lib/formatters";
import { escapeSafeCsvCell } from "@/lib/security/csv-sanitize";
import { OemCategory, OemMatchTier } from "@/types/oem";
import { PortalName } from "@/types/tender";
import { TermTooltip } from "@/components/ui/TermTooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

function tierBadgeClass(tier: OemMatchTier): string {
  switch (tier) {
    case "Strong Match":
      return "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]";
    case "Partial Match":
      return "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]";
    case "Low Match":
      return "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]";
  }
}

export function OemOpportunitiesView() {
  const {
    evaluatedOemTenders,
    oemProfile,
    mafRequests,
    globalSearch,
    setSelectedTenderId,
    setOemNav,
  } = useTenderContext();

  const [portalFilter, setPortalFilter] = useState<"ALL" | PortalName>("ALL");
  const [tierFilter, setTierFilter] = useState<"ALL" | OemMatchTier>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | OemCategory>(
    "ALL"
  );

  const kpis = useMemo(() => {
    const matched = evaluatedOemTenders.filter((i) => i.match.matchScore >= 40);
    const strong = evaluatedOemTenders.filter(
      (i) => i.match.matchTier === "Strong Match"
    );
    const pipelineLakhs = matched.reduce(
      (sum, i) => sum + (i.tender.estimatedValueLakhs ?? 0),
      0
    );
    const activeMafs = mafRequests.filter((m) => m.status !== "Bid Won").length;

    return {
      matchedCount: matched.length,
      strongCount: strong.length,
      pipelineLakhs,
      activeMafs,
    };
  }, [evaluatedOemTenders, mafRequests]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return evaluatedOemTenders
      .filter(({ tender, match }) => {
        if (q) {
          const hay =
            `${tender.title} ${tender.tenderNumber} ${tender.department} ${match.matchedProducts.map((p) => p.modelName).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (portalFilter !== "ALL" && tender.portal !== portalFilter) {
          return false;
        }
        if (tierFilter !== "ALL" && match.matchTier !== tierFilter) {
          return false;
        }
        if (
          categoryFilter !== "ALL" &&
          !match.matchedProducts.some((p) => p.category === categoryFilter)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.match.matchScore - a.match.matchScore);
  }, [
    evaluatedOemTenders,
    globalSearch,
    portalFilter,
    tierFilter,
    categoryFilter,
  ]);

  const exportOemCsv = () => {
    const headers = [
      "Tender ID",
      "Portal",
      "Title",
      "Department",
      "Est. Value (INR)",
      "Deadline",
      "Match %",
      "Match Tier",
      "Matched OEM Products",
      "MAF Pathway",
      "Certification Gaps",
    ];
    const rows = filtered.map(({ tender, match }) => [
      tender.tenderNumber,
      tender.portal,
      tender.title,
      tender.department,
      formatINRFromLakhs(tender.estimatedValueLakhs),
      tender.deadlineDate ?? "Not Mentioned",
      `${match.matchScore}%`,
      match.matchTier,
      match.matchedProducts.map((p) => p.modelName).join("; ") || "None",
      match.mafRequired ? "MAF / OEM Pathway" : "Standard",
      match.certificationGaps.join(" | ") || "None",
    ]);

    const csv = [
      headers.map(escapeSafeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeSafeCsvCell).join(",")),
    ].join("\r\n");

    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = oemProfile.legalName.replace(/[^a-zA-Z0-9]/g, "_");
    a.href = url;
    a.download = `TenderIQ_OEM_Pipeline_${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const hasFilters =
    portalFilter !== "ALL" || tierFilter !== "ALL" || categoryFilter !== "ALL";

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              OEM Opportunity Radar
            </h2>
            <p className="text-xs text-[#64748B]">
              Matching <TermTooltip term="BOQ" /> &amp; technical specs across{" "}
              {evaluatedOemTenders.length} tenders for{" "}
              <strong className="text-[#0F172A]">{oemProfile.legalName}</strong>{" "}
              ({oemProfile.products.length} catalog products).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportOemCsv}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
            Export OEM Pipeline (.csv)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOemNav("oem-catalog")}
          >
            Manage Catalog
          </Button>
        </div>
      </div>

      {/* 4 Subtle KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs font-medium text-[#64748B]">
            Matched RFPs (≥40%)
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#0F172A] tabular-nums">
            {kpis.matchedCount}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            <TermTooltip term="BOQ" /> / category aligned opportunities
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium text-[#64748B]">
            Addressable Pipeline Value
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatINRFromLakhs(kpis.pipelineLakhs)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Across matched <TermTooltip term="OEM" /> tenders
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium text-[#64748B]">
            Strong Spec Matches (≥75%)
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#0F766E] tabular-nums">
            {kpis.strongCount}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            High-fit <TermTooltip term="BOQ" /> &amp; certification alignment
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium text-[#64748B]">
            Active <TermTooltip term="MAF" /> Requests
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#0F172A] tabular-nums">
            {kpis.activeMafs}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            <TermTooltip term="SI" /> / Startup partner authorizations
          </div>
        </Card>
      </div>

      {/* Clean Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white p-3">
        <div className="w-full sm:w-44">
          <Select
            aria-label="Filter by Portal"
            value={portalFilter}
            onChange={(e) =>
              setPortalFilter(e.target.value as "ALL" | PortalName)
            }
          >
            <option value="ALL">All Portals</option>
            <option value="GeM">GeM</option>
            <option value="CPPP">CPPP</option>
            <option value="State eProcure">State eProcure</option>
            <option value="NICSI">NICSI</option>
            <option value="STPI">STPI</option>
            <option value="BECIL">BECIL</option>
            <option value="NeGD">NeGD</option>
          </Select>
        </div>

        <div className="w-full sm:w-48">
          <Select
            aria-label="Filter by Match Tier"
            value={tierFilter}
            onChange={(e) =>
              setTierFilter(e.target.value as "ALL" | OemMatchTier)
            }
          >
            <option value="ALL">All Match Tiers</option>
            <option value="Strong Match">Strong Match (≥75%)</option>
            <option value="Partial Match">Partial Match (40–74%)</option>
            <option value="Low Match">Low Match (&lt;40%)</option>
          </Select>
        </div>

        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter by Product Category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "ALL" | OemCategory)
            }
          >
            <option value="ALL">All Product Categories</option>
            <option value="Cybersecurity/NGFW">Cybersecurity/NGFW</option>
            <option value="CCTV & Surveillance">CCTV & Surveillance</option>
            <option value="Networking Switches">Networking Switches</option>
            <option value="Servers & Storage">Servers & Storage</option>
            <option value="IT Infra & Endpoints">IT Infra & Endpoints</option>
            <option value="Cloud/SIEM">Cloud/SIEM</option>
          </Select>
        </div>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPortalFilter("ALL");
              setTierFilter("ALL");
              setCategoryFilter("ALL");
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        )}
      </div>

      {/* OEM Tender Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              No matched OEM tenders for the current filters
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try resetting filters or importing additional products in Product
              Catalog & Website.
            </p>
          </Card>
        ) : (
          filtered.map(({ tender, match }) => {
            const daysLeft = getDaysRemaining(tender.deadlineDate);
            const isClosed = daysLeft !== null && daysLeft < 0;
            return (
              <Card
                key={tender.id}
                className="p-4 hover:border-[#CBD5E1] transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]">
                      {tender.portal}
                    </Badge>
                    <span className="font-mono text-xs text-[#64748B]">
                      {tender.tenderNumber}
                    </span>
                    <span className="text-xs text-[#94A3B8]">•</span>
                    <span className="text-xs text-[#64748B]">
                      {tender.domain}
                    </span>
                    {match.mafRequired && (
                      <Badge className="bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]">
                        MAF / OEM Pathway
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Badge className={tierBadgeClass(match.matchTier)}>
                      {match.matchTier}
                    </Badge>
                    <div className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
                      <span className="text-[11px] text-[#64748B]">Spec Fit</span>
                      <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                        {match.matchScore}%
                      </span>
                      <Progress
                        value={match.matchScore}
                        className="w-12 h-1.5 hidden sm:block"
                        indicatorClassName={cn(
                          match.matchScore >= 75
                            ? "bg-[#0F766E]"
                            : match.matchScore >= 40
                              ? "bg-[#D97706]"
                              : "bg-[#94A3B8]"
                        )}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-2.5">
                  <h3 className="text-sm sm:text-[15px] font-semibold text-[#0F172A]">
                    {tender.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
                    {match.summaryReason}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                    <span className="truncate">
                      {tender.department} · {tender.location}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#F1F5F9] pt-2.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155] tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                      <IndianRupee className="h-3.5 w-3.5 text-[#64748B]" />
                      Est. Value: {formatINRFromLakhs(tender.estimatedValueLakhs)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#64748B]">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {tender.deadlineDate === null
                        ? "Deadline: Not Mentioned"
                        : isClosed
                          ? `${formatDateIST(tender.deadlineDate)} (Closed)`
                          : `${formatDateIST(tender.deadlineDate)} (${formatDeadlineCountdown(tender.deadlineDate)})`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {match.matchedProducts.slice(0, 2).map((prod) => (
                      <Badge
                        key={prod.id}
                        className="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] font-mono text-[11px]"
                      >
                        {prod.modelName}
                      </Badge>
                    ))}
                    <Button
                      size="sm"
                      className="h-7 text-xs ml-1"
                      onClick={() => setSelectedTenderId(tender.id)}
                    >
                      View Spec Match & Issue MAF
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
