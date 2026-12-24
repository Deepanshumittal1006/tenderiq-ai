"use client";

import { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { getDaysRemaining } from "@/lib/formatters";
import {
  DateFilterState,
  INITIAL_DATE_FILTER,
  matchesDateFilter,
} from "@/lib/date-filter";
import {
  ClassificationCode,
  PortalName,
  TenderDomain,
} from "@/types/tender";
import { TenderCard } from "@/components/TenderCard";
import { DateFilterControl } from "@/components/DateFilterControl";
import { FeedLoadingSkeleton } from "@/components/FeedLoadingSkeleton";
import {
  SourceFilterPill,
  TenderSourceFilter,
  matchesSourceFilter,
} from "@/components/SourceFilterPill";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";

export function AllTendersView() {
  const { evaluatedTenders, globalSearch, isLoadingLive } = useTenderContext();
  const [portalFilter, setPortalFilter] = useState<"ALL" | PortalName>("ALL");
  const [domainFilter, setDomainFilter] = useState<"ALL" | TenderDomain>("ALL");
  const [classFilter, setClassFilter] = useState<"ALL" | ClassificationCode>(
    "ALL"
  );
  const [dateFilter, setDateFilter] =
    useState<DateFilterState>(INITIAL_DATE_FILTER);
  const [sourceFilter, setSourceFilter] = useState<TenderSourceFilter>("ALL");
  const [hideClosed, setHideClosed] = useState(true);
  const [sortBy, setSortBy] = useState<"score" | "deadline" | "published">(
    "score"
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [pagination, setPagination] = useState<{ key: string; limit: number }>({
    key: "",
    limit: 20,
  });

  const filterKey = `${globalSearch}|${portalFilter}|${domainFilter}|${classFilter}|${sourceFilter}|${hideClosed}|${sortBy}|${dateFilter.preset}|${dateFilter.fromDate}|${dateFilter.toDate}`;
  const visibleLimit = pagination.key === filterKey ? pagination.limit : 20;

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const list = evaluatedTenders.filter(({ tender, evaluation }) => {
      if (hideClosed) {
        const days = getDaysRemaining(tender.deadlineDate);
        if (days !== null && days < 0) return false;
      }
      if (q) {
        const hay =
          `${tender.title} ${tender.tenderNumber} ${tender.department} ${tender.domain} ${tender.portal}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (portalFilter !== "ALL" && tender.portal !== portalFilter) return false;
      if (domainFilter !== "ALL" && tender.domain !== domainFilter) return false;
      if (classFilter !== "ALL" && evaluation.classification !== classFilter)
        return false;
      if (!matchesDateFilter(tender, dateFilter)) return false;
      if (!matchesSourceFilter(tender, sourceFilter)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "deadline") {
        if (!a.tender.deadlineDate && !b.tender.deadlineDate) return 0;
        if (!a.tender.deadlineDate) return 1;
        if (!b.tender.deadlineDate) return -1;
        return a.tender.deadlineDate.localeCompare(b.tender.deadlineDate);
      }
      if (sortBy === "published") {
        if (!a.tender.publishedDate && !b.tender.publishedDate) return 0;
        if (!a.tender.publishedDate) return 1;
        if (!b.tender.publishedDate) return -1;
        return b.tender.publishedDate.localeCompare(a.tender.publishedDate);
      }
      return b.evaluation.readinessScore - a.evaluation.readinessScore;
    });
  }, [
    evaluatedTenders,
    hideClosed,
    globalSearch,
    portalFilter,
    domainFilter,
    classFilter,
    dateFilter,
    sourceFilter,
    sortBy,
  ]);

  const sourceCounts = useMemo(() => {
    const live = evaluatedTenders.filter((i) => i.tender.isLiveSynced).length;
    const sample = evaluatedTenders.filter(
      (i) => !i.tender.isLiveSynced && !i.tender.isUserAnalyzed
    ).length;
    return { live, sample };
  }, [evaluatedTenders]);

  const counts = useMemo(() => {
    const map: Record<ClassificationCode, number> = {
      S1: 0,
      S2: 0,
      S3: 0,
      S4: 0,
      S5: 0,
      S6: 0,
      S7: 0,
    };
    evaluatedTenders.forEach((t) => {
      map[t.evaluation.classification] += 1;
    });
    return map;
  }, [evaluatedTenders]);

  const hasFilters =
    portalFilter !== "ALL" ||
    domainFilter !== "ALL" ||
    classFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    !hideClosed ||
    sortBy !== "score" ||
    dateFilter.preset !== "ALL" ||
    Boolean(dateFilter.fromDate) ||
    Boolean(dateFilter.toDate);

  const activeDropdownCount =
    (portalFilter !== "ALL" ? 1 : 0) +
    (domainFilter !== "ALL" ? 1 : 0) +
    (classFilter !== "ALL" ? 1 : 0) +
    (sortBy !== "score" ? 1 : 0) +
    (dateFilter.preset !== "ALL" || dateFilter.fromDate || dateFilter.toDate ? 1 : 0);

  return (
    <div className="space-y-3.5">
      {/* Compact Classification Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 sm:px-3.5 py-2">
        <div className="text-xs text-[#64748B]">
          Showing <strong className="text-[#0F172A]">{filtered.length}</strong>{" "}
          of {evaluatedTenders.length} tenders
        </div>
        <div className="flex w-full md:w-auto flex-nowrap overflow-x-auto items-center gap-1.5 text-xs font-mono pb-0.5 md:pb-0">
          {(
            ["S1", "S2", "S3", "S4", "S5", "S6", "S7"] as ClassificationCode[]
          ).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() =>
                setClassFilter(classFilter === code ? "ALL" : code)
              }
              className={`shrink-0 rounded border px-2 py-0.5 transition-colors cursor-pointer ${
                classFilter === code
                  ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]"
              }`}
            >
              {code}: {counts[code]}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar + Date Filter */}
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
            {activeDropdownCount > 0 && (
              <span className="rounded-full bg-[#0F766E] px-1.5 py-0 text-[10px] font-semibold text-white">
                {activeDropdownCount}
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
              aria-label="Filter by Domain"
              value={domainFilter}
              onChange={(e) =>
                setDomainFilter(e.target.value as "ALL" | TenderDomain)
              }
            >
              <option value="ALL">All Domains</option>
              <option value="Cybersecurity & SOC">Cybersecurity & SOC</option>
              <option value="Network & Firewall">Network & Firewall</option>
              <option value="CCTV & Surveillance">CCTV & Surveillance</option>
              <option value="Cloud & Data Center">Cloud & Data Center</option>
              <option value="IT Infra & SI">IT Infra & SI</option>
              <option value="e-Governance & Software">
                e-Governance & Software
              </option>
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
              <option value="ALL">All Classifications (S1–S7)</option>
              <option value="S1">S1 · Fully Eligible</option>
              <option value="S2">S2 · Experience Exempt</option>
              <option value="S3">S3 · Turnover Exempt</option>
              <option value="S4">S4 · Combined Relaxations</option>
              <option value="S5">S5 · OEM Support</option>
              <option value="S6">S6 · Clarification Needed</option>
              <option value="S7">S7 · Not Eligible</option>
            </Select>
          </div>

          <div className="w-full md:w-48">
            <Select
              aria-label="Sort tenders"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "score" | "deadline" | "published"
                )
              }
            >
              <option value="score">Sort: Readiness Score</option>
              <option value="deadline">Sort: Deadline Soonest</option>
              <option value="published">Sort: Newest Published</option>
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

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPortalFilter("ALL");
                setDomainFilter("ALL");
                setClassFilter("ALL");
                setSourceFilter("ALL");
                setHideClosed(true);
                setSortBy("score");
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

      {/* Feed */}
      <div className="space-y-3">
        {isLoadingLive && <FeedLoadingSkeleton />}
        {filtered.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              No tenders match the current filter combination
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
    </div>
  );
}
