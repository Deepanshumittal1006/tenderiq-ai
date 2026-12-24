"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { formatINRFromLakhs, getDaysRemaining } from "@/lib/formatters";
import {
  DateFilterState,
  INITIAL_DATE_FILTER,
  matchesDateFilter,
} from "@/lib/date-filter";
import {
  exportEligibilityReportCsv,
  openPrintableEligibilityReport,
} from "@/lib/report-export";
import { ClassificationCode, PortalName } from "@/types/tender";
import { TenderCard } from "@/components/TenderCard";
import { DateFilterControl } from "@/components/DateFilterControl";
import { FeedLoadingSkeleton } from "@/components/FeedLoadingSkeleton";
import { PolicyKbDialog } from "@/components/PolicyKbDialog";
import {
  SourceFilterPill,
  TenderSourceFilter,
  matchesSourceFilter,
} from "@/components/SourceFilterPill";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { TermTooltip } from "@/components/ui/TermTooltip";

type ExemptionFilter =
  | "ALL"
  | "ZERO_EXPERIENCE"
  | "TURNOVER_WAIVER"
  | "EMD_WAIVER"
  | "OEM_SUPPORT";

type SortMode = "READINESS" | "DEADLINE" | "VALUE";
type KpiFilter = "ALL" | "ELIGIBLE" | "EXEMPTION" | "CLOSING_SOON";

export function StartupOpportunitiesView() {
  const {
    evaluatedTenders,
    globalSearch,
    companyProfile,
    setActiveNav,
    isLoadingLive,
  } = useTenderContext();

  const [portalFilter, setPortalFilter] = useState<"ALL" | PortalName>("ALL");
  const [classFilter, setClassFilter] = useState<"ALL" | ClassificationCode>(
    "ALL"
  );
  const [exemptionFilter, setExemptionFilter] =
    useState<ExemptionFilter>("ALL");
  const [dateFilter, setDateFilter] =
    useState<DateFilterState>(INITIAL_DATE_FILTER);
  const [sourceFilter, setSourceFilter] = useState<TenderSourceFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("READINESS");
  const [hideClosed, setHideClosed] = useState(true);
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>("ALL");
  const [policyKbOpen, setPolicyKbOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [pagination, setPagination] = useState<{ key: string; limit: number }>({
    key: "",
    limit: 20,
  });

  const filterKey = `${globalSearch}|${portalFilter}|${classFilter}|${exemptionFilter}|${sourceFilter}|${hideClosed}|${sortBy}|${kpiFilter}|${dateFilter.preset}|${dateFilter.fromDate}|${dateFilter.toDate}`;
  const visibleLimit = pagination.key === filterKey ? pagination.limit : 20;

  // Startup Opportunities focuses on S1-S6 (actionable & clarification-ready)
  const startupPool = useMemo(
    () =>
      evaluatedTenders.filter(
        (item) => item.evaluation.classification !== "S7"
      ),
    [evaluatedTenders]
  );

  // KPI metrics calculated dynamically from active profile
  const kpis = useMemo(() => {
    const eligible = evaluatedTenders.filter((i) => i.evaluation.eligibleToBid);
    const exemptionMatches = evaluatedTenders.filter((i) =>
      ["S2", "S3", "S4", "S5"].includes(i.evaluation.classification)
    );
    const closingSoon = eligible.filter((i) => {
      const days = getDaysRemaining(i.tender.deadlineDate);
      return days !== null && days >= 0 && days <= 5;
    });
    const totalValueLakhs = eligible.reduce(
      (sum, i) => sum + (i.tender.estimatedValueLakhs ?? 0),
      0
    );

    return {
      eligibleCount: eligible.length,
      exemptionCount: exemptionMatches.length,
      closingSoonCount: closingSoon.length,
      totalValueLakhs,
      clarificationCount: evaluatedTenders.filter(
        (i) => i.evaluation.classification === "S6"
      ).length,
    };
  }, [evaluatedTenders]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return startupPool
      .filter(({ tender, evaluation }) => {
        const daysLeft = getDaysRemaining(tender.deadlineDate);
        if (hideClosed && daysLeft !== null && daysLeft < 0) {
          return false;
        }
        if (kpiFilter === "ELIGIBLE" && !evaluation.eligibleToBid) {
          return false;
        }
        if (
          kpiFilter === "EXEMPTION" &&
          !["S2", "S3", "S4", "S5"].includes(evaluation.classification)
        ) {
          return false;
        }
        if (
          kpiFilter === "CLOSING_SOON" &&
          (!evaluation.eligibleToBid ||
            daysLeft === null ||
            daysLeft < 0 ||
            daysLeft > 5)
        ) {
          return false;
        }
        if (q) {
          const hay =
            `${tender.title} ${tender.tenderNumber} ${tender.department} ${tender.domain} ${tender.portal}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (portalFilter !== "ALL" && tender.portal !== portalFilter) {
          return false;
        }
        if (
          classFilter !== "ALL" &&
          evaluation.classification !== classFilter
        ) {
          return false;
        }
        if (exemptionFilter === "ZERO_EXPERIENCE") {
          const p3 = evaluation.parameters.find((p) => p.id === "P3");
          if (p3?.status !== "EXEMPT") return false;
        } else if (exemptionFilter === "TURNOVER_WAIVER") {
          const p2 = evaluation.parameters.find((p) => p.id === "P2");
          if (p2?.status !== "EXEMPT") return false;
        } else if (exemptionFilter === "EMD_WAIVER") {
          const p6 = evaluation.parameters.find((p) => p.id === "P6");
          if (p6?.status !== "EXEMPT") return false;
        } else if (exemptionFilter === "OEM_SUPPORT") {
          if (evaluation.classification !== "S5") return false;
        }
        if (!matchesDateFilter(tender, dateFilter)) {
          return false;
        }
        if (!matchesSourceFilter(tender, sourceFilter)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "READINESS") {
          return b.evaluation.readinessScore - a.evaluation.readinessScore;
        }
        if (sortBy === "DEADLINE") {
          const da = getDaysRemaining(a.tender.deadlineDate);
          const db = getDaysRemaining(b.tender.deadlineDate);
          return (da ?? Number.POSITIVE_INFINITY) - (db ?? Number.POSITIVE_INFINITY);
        }
        return (
          (b.tender.estimatedValueLakhs ?? -1) -
          (a.tender.estimatedValueLakhs ?? -1)
        );
      });
  }, [
    startupPool,
    hideClosed,
    kpiFilter,
    globalSearch,
    portalFilter,
    classFilter,
    exemptionFilter,
    dateFilter,
    sourceFilter,
    sortBy,
  ]);

  const sourceCounts = useMemo(() => {
    const live = startupPool.filter((i) => i.tender.isLiveSynced).length;
    const sample = startupPool.filter(
      (i) => !i.tender.isLiveSynced && !i.tender.isUserAnalyzed
    ).length;
    return { live, sample };
  }, [startupPool]);

  const hasActiveFilters =
    portalFilter !== "ALL" ||
    classFilter !== "ALL" ||
    exemptionFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    !hideClosed ||
    kpiFilter !== "ALL" ||
    dateFilter.preset !== "ALL" ||
    Boolean(dateFilter.fromDate) ||
    Boolean(dateFilter.toDate);

  return (
    <div className="space-y-3.5">
      {/* Subtle Context Banner + Policy KB + Export Report */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Startup &amp; <TermTooltip term="MSE" /> Opportunity Mode
            </h2>
            <p className="text-xs text-[#64748B]">
              Evaluated independently across 12 GoI parameters for{" "}
              <span className="font-medium text-[#0F172A]">
                {companyProfile.companyName}
              </span>
              . Excluded {evaluatedTenders.length - startupPool.length} S7
              disqualified tender(s).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPolicyKbOpen(true)}
          >
            <BookOpen className="h-3.5 w-3.5 text-[#0F766E]" />
            Policy KB
          </Button>

          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExportMenuOpen((o) => !o)}
            >
              <Download className="h-3.5 w-3.5 text-[#0F766E]" />
              Export Report
              <ChevronDown className="h-3 w-3 text-[#64748B]" />
            </Button>
            {exportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setExportMenuOpen(false)}
                />
                <div className="absolute right-0 z-30 mt-1.5 w-52 rounded-lg border border-[#E2E8F0] bg-white p-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      exportEligibilityReportCsv(filtered, companyProfile);
                      setExportMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>Export CSV / Excel ({filtered.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openPrintableEligibilityReport(filtered, companyProfile);
                      setExportMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>Printable PDF Report</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveNav("company-profile")}
          >
            Adjust Profile
          </Button>
        </div>
      </div>

      {/* Top Subtle 4-Card KPI Strip (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <Card
          role="button"
          tabIndex={0}
          onClick={() =>
            setKpiFilter((prev) => (prev === "ELIGIBLE" ? "ALL" : "ELIGIBLE"))
          }
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setKpiFilter((prev) =>
                prev === "ELIGIBLE" ? "ALL" : "ELIGIBLE"
              );
            }
          }}
          className={`p-3 sm:p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35 ${
            kpiFilter === "ELIGIBLE"
              ? "border-[#0F766E] bg-[#F0FDFA]/50"
              : "hover:border-[#CBD5E1]"
          }`}
        >
          <div className="text-[11px] sm:text-xs font-medium text-[#64748B]">
            Eligible Today (S1–S5)
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-semibold text-[#0F172A] tabular-nums">
            {kpis.eligibleCount}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#64748B] leading-snug">
            +{kpis.clarificationCount} awaiting pre-bid clarity (S6)
          </div>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() =>
            setKpiFilter((prev) => (prev === "EXEMPTION" ? "ALL" : "EXEMPTION"))
          }
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setKpiFilter((prev) =>
                prev === "EXEMPTION" ? "ALL" : "EXEMPTION"
              );
            }
          }}
          className={`p-3 sm:p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35 ${
            kpiFilter === "EXEMPTION"
              ? "border-[#0F766E] bg-[#F0FDFA]/50"
              : "hover:border-[#CBD5E1]"
          }`}
        >
          <div className="text-[11px] sm:text-xs font-medium text-[#64748B]">
            Exemption Matches
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-semibold text-[#0F766E] tabular-nums">
            {kpis.exemptionCount}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#64748B] leading-snug">
            Via Experience, Turnover, or <TermTooltip term="OEM" />{" "}
            <TermTooltip term="MAF" />
          </div>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() =>
            setKpiFilter((prev) =>
              prev === "CLOSING_SOON" ? "ALL" : "CLOSING_SOON"
            )
          }
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setKpiFilter((prev) =>
                prev === "CLOSING_SOON" ? "ALL" : "CLOSING_SOON"
              );
            }
          }}
          className={`p-3 sm:p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35 ${
            kpiFilter === "CLOSING_SOON"
              ? "border-[#0F766E] bg-[#F0FDFA]/50"
              : "hover:border-[#CBD5E1]"
          }`}
        >
          <div className="text-[11px] sm:text-xs font-medium text-[#64748B]">
            Closing Soon (≤ 5 Days)
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-semibold text-[#0F172A] tabular-nums">
            {kpis.closingSoonCount}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#64748B] leading-snug">
            Eligible bids requiring urgent <TermTooltip term="MAF" />/docs
          </div>
        </Card>

        <Card className="p-3 sm:p-4">
          <div className="text-[11px] sm:text-xs font-medium text-[#64748B]">
            Total Opportunity Value
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatINRFromLakhs(kpis.totalValueLakhs)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#64748B] leading-snug">
            Addressable across verified S1–S5 bids
          </div>
        </Card>
      </div>

      {/* Clean Filter Bar */}
      <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-2.5">
        {/* Mobile compact toggle row */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Filters</span>
            {(portalFilter !== "ALL" ||
              classFilter !== "ALL" ||
              exemptionFilter !== "ALL" ||
              sortBy !== "READINESS" ||
              dateFilter.preset !== "ALL" ||
              dateFilter.fromDate ||
              dateFilter.toDate) && (
              <span className="rounded-full bg-[#0F766E] px-1.5 py-0 text-[10px] font-semibold text-white">
                {(portalFilter !== "ALL" ? 1 : 0) +
                  (classFilter !== "ALL" ? 1 : 0) +
                  (exemptionFilter !== "ALL" ? 1 : 0) +
                  (sortBy !== "READINESS" ? 1 : 0) +
                  (dateFilter.preset !== "ALL" ||
                  dateFilter.fromDate ||
                  dateFilter.toDate
                    ? 1
                    : 0)}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setHideClosed((prev) => !prev)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
              hideClosed
                ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                : "border-[#E2E8F0] bg-white text-[#64748B]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hideClosed ? "bg-[#0F766E]" : "bg-[#94A3B8]"
              }`}
            />
            Hide Closed
          </button>
        </div>

        <div
          className={`${
            mobileFiltersOpen ? "grid grid-cols-2 gap-2" : "hidden"
          } md:flex md:flex-wrap md:items-center md:gap-2.5`}
        >
          <div className="w-full md:w-44">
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
              <option value="MeitY">MeitY</option>
              <option value="NIELIT">NIELIT</option>
              <option value="DIC">DIC</option>
              <option value="C-DAC">C-DAC</option>
            </Select>
          </div>

          <div className="w-full md:w-52">
            <Select
              aria-label="Filter by Classification"
              value={classFilter}
              onChange={(e) =>
                setClassFilter(e.target.value as "ALL" | ClassificationCode)
              }
            >
              <option value="ALL">All Classifications (S1–S6)</option>
              <option value="S1">S1 · Fully Eligible</option>
              <option value="S2">S2 · Experience Exempt</option>
              <option value="S3">S3 · Turnover Exempt</option>
              <option value="S4">S4 · Combined Relaxations</option>
              <option value="S5">S5 · OEM Support</option>
              <option value="S6">S6 · Clarification Needed</option>
            </Select>
          </div>

          <div className="w-full md:w-52">
            <Select
              aria-label="Filter by Exemption Type"
              value={exemptionFilter}
              onChange={(e) =>
                setExemptionFilter(e.target.value as ExemptionFilter)
              }
            >
              <option value="ALL">All Exemption Types</option>
              <option value="ZERO_EXPERIENCE">Zero Experience Waiver</option>
              <option value="TURNOVER_WAIVER">Turnover Waiver</option>
              <option value="EMD_WAIVER">EMD / Bid Security Waiver</option>
              <option value="OEM_SUPPORT">OEM Support (MAF)</option>
            </Select>
          </div>

          <div className="w-full md:w-56 md:ml-auto">
            <Select
              aria-label="Sort tenders"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
            >
              <option value="READINESS">Sort: Readiness Score</option>
              <option value="DEADLINE">Sort: Deadline Soonest</option>
              <option value="VALUE">Sort: Value High–Low</option>
            </Select>
          </div>

          <button
            type="button"
            onClick={() => setHideClosed((prev) => !prev)}
            className={`hidden md:inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors cursor-pointer ${
              hideClosed
                ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hideClosed ? "bg-[#0F766E]" : "bg-[#94A3B8]"
              }`}
            />
            Hide Closed
          </button>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPortalFilter("ALL");
                setClassFilter("ALL");
                setExemptionFilter("ALL");
                setSourceFilter("ALL");
                setHideClosed(true);
                setKpiFilter("ALL");
                setDateFilter(INITIAL_DATE_FILTER);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <DateFilterControl value={dateFilter} onChange={setDateFilter} />
          <SourceFilterPill
            value={sourceFilter}
            onChange={setSourceFilter}
            liveCount={sourceCounts.live}
            sampleCount={sourceCounts.sample}
          />
        </div>
      </div>

      {/* Tender Feed */}
      <div className="space-y-3">
        {isLoadingLive && <FeedLoadingSkeleton />}
        {filtered.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              No matching startup opportunities found
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try resetting your filters or check All Tenders to inspect S7
              ineligibility reasons.
            </p>
          </Card>
        ) : (
          <>
            {filtered.slice(0, visibleLimit).map((item) => (
              <TenderCard key={item.tender.id} item={item} />
            ))}
            {filtered.length > visibleLimit && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPagination({
                      key: filterKey,
                      limit: visibleLimit + 20,
                    })
                  }
                  className="bg-white text-xs text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E]"
                >
                  Show 20 more ({filtered.length - visibleLimit} remaining)
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Policy Knowledge Base Drawer */}
      <PolicyKbDialog open={policyKbOpen} onOpenChange={setPolicyKbOpen} />
    </div>
  );
}
