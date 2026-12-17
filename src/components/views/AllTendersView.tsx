"use client";

import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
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

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return evaluatedTenders.filter(({ tender, evaluation }) => {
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
  }, [
    evaluatedTenders,
    globalSearch,
    portalFilter,
    domainFilter,
    classFilter,
    dateFilter,
    sourceFilter,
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
    dateFilter.preset !== "ALL" ||
    Boolean(dateFilter.fromDate) ||
    Boolean(dateFilter.toDate);

  return (
    <div className="space-y-3.5">
      {/* Compact Classification Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2">
        <div className="text-xs text-[#64748B]">
          Showing <strong className="text-[#0F172A]">{filtered.length}</strong>{" "}
          of {evaluatedTenders.length} multi-portal tenders (including S7
          ineligible edge cases)
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          {(
            ["S1", "S2", "S3", "S4", "S5", "S6", "S7"] as ClassificationCode[]
          ).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() =>
                setClassFilter(classFilter === code ? "ALL" : code)
              }
              className={`rounded border px-2 py-0.5 transition-colors cursor-pointer ${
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
        <div className="flex flex-wrap items-center gap-2.5">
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

          <div className="w-full sm:w-52">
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

          <div className="w-full sm:w-52">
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

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPortalFilter("ALL");
                setDomainFilter("ALL");
                setClassFilter("ALL");
                setSourceFilter("ALL");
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
          filtered.map((item) => <TenderCard key={item.tender.id} item={item} />)
        )}
      </div>
    </div>
  );
}
