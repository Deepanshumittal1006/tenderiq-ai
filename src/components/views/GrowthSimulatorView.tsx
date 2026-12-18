"use client";

import { useMemo, useState } from "react";
import { ArrowRight, TrendingUp } from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { GROWTH_SCENARIOS } from "@/data/presets";
import { evaluateTenderEligibility } from "@/lib/eligibility-engine";
import { formatINRFromLakhs } from "@/lib/formatters";
import { CompanyProfile, GrowthScenario, WorkOrder } from "@/types/tender";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

function buildSimulatedProfile(
  base: CompanyProfile,
  scenario: GrowthScenario,
  includeUdyam: boolean,
  includeIso27001: boolean,
  includeCertIn: boolean
): CompanyProfile {
  const workOrders: WorkOrder[] = Array.from(
    { length: scenario.workOrderCount },
    (_, i) => ({
      id: `sim-wo-${scenario.id}-${i}`,
      title: `Simulated Govt SI Deployment #${i + 1}`,
      client: "State Nodal Agency",
      valueLakhs: scenario.workOrderValueLakhs,
      domain: "Cybersecurity & SOC",
      completionYear: 2026,
    })
  );

  const certs = [...base.certifications];
  if (includeIso27001 && !certs.includes("ISO 27001")) {
    certs.push("ISO 27001");
  }
  if (includeCertIn && !certs.includes("CERT-In Empanelled")) {
    certs.push("CERT-In Empanelled");
  }

  return {
    ...base,
    turnoverFy2324Lakhs: scenario.turnoverLakhs,
    turnoverFy2425Lakhs: scenario.turnoverLakhs,
    turnoverFy2526Lakhs: scenario.turnoverLakhs,
    bankSolvencyLakhs: Math.max(
      base.bankSolvencyLakhs,
      Math.round(scenario.turnoverLakhs * 0.2)
    ),
    workOrders,
    udyamRegistered: includeUdyam ? true : base.udyamRegistered,
    msmeCategory:
      includeUdyam && base.msmeCategory === "None"
        ? "Micro"
        : base.msmeCategory,
    udyamNicMatch: includeUdyam ? true : base.udyamNicMatch,
    certifications: certs,
  };
}

function findCurrentScenarioId(
  profile: CompanyProfile,
  avgTurnoverLakhs: number
): GrowthScenario["id"] {
  const maxWoLakhs = profile.workOrders.length
    ? Math.max(...profile.workOrders.map((wo) => wo.valueLakhs))
    : 0;
  const woCount = profile.workOrders.length;

  let bestId: GrowthScenario["id"] = GROWTH_SCENARIOS[0].id;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const s of GROWTH_SCENARIOS) {
    const distance =
      Math.abs(avgTurnoverLakhs - s.turnoverLakhs) / 100 +
      Math.abs(maxWoLakhs - s.workOrderValueLakhs) / 50 +
      Math.abs(woCount - s.workOrderCount);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestId = s.id;
    }
  }
  return bestId;
}

export function GrowthSimulatorView() {
  const { allTenders, avgTurnoverLakhs, companyProfile, setSelectedTenderId } =
    useTenderContext();
  const [simUdyam, setSimUdyam] = useState(false);
  const [simIso27001, setSimIso27001] = useState(false);
  const [simCertIn, setSimCertIn] = useState(false);

  const analyzedTenders = useMemo(
    () =>
      allTenders.filter(
        (tender) => !tender.isLiveSynced || tender.aiDeepAnalyzed === true
      ),
    [allTenders]
  );

  const currentScenarioId = useMemo(
    () => findCurrentScenarioId(companyProfile, avgTurnoverLakhs),
    [companyProfile, avgTurnoverLakhs]
  );

  const scenarioMatrix = useMemo(() => {
    return GROWTH_SCENARIOS.map((scenario) => {
      const simProfile = buildSimulatedProfile(
        companyProfile,
        scenario,
        simUdyam,
        simIso27001,
        simCertIn
      );
      const evals = analyzedTenders.map((tender) => ({
        tender,
        evaluation: evaluateTenderEligibility(tender, simProfile),
      }));
      const eligible = evals.filter((e) => e.evaluation.eligibleToBid);
      const s1Direct = evals.filter(
        (e) => e.evaluation.classification === "S1"
      ).length;
      const totalValue = eligible.reduce(
        (sum, e) => sum + (e.tender.estimatedValueLakhs ?? 0),
        0
      );

      return {
        scenario,
        evals,
        eligibleCount: eligible.length,
        s1Direct,
        totalValue,
      };
    });
  }, [analyzedTenders, companyProfile, simUdyam, simIso27001, simCertIn]);

  const baseValue = scenarioMatrix[0]?.totalValue ?? 0;

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Startup Growth & Eligibility Simulator (Scenarios A–D)
              </h2>
              <p className="text-xs text-[#64748B]">
                Simulates how turnover & work-order milestones unlock higher
                tenders for{" "}
                <strong className="text-[#0F172A]">
                  {companyProfile.companyName}
                </strong>
                .
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Simulating {analyzedTenders.length} fully analyzed tender(s) (run AI Deep Analysis on live tenders to include them here).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <Switch checked={simUdyam} onCheckedChange={setSimUdyam} />
              <span className="text-[#334155]">+ Add Udyam Micro (NIC Match)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Switch checked={simIso27001} onCheckedChange={setSimIso27001} />
              <span className="text-[#334155]">+ Add ISO 27001</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Switch checked={simCertIn} onCheckedChange={setSimCertIn} />
              <span className="text-[#334155]">+ Add CERT-In Empanelled</span>
            </label>
          </div>
        </div>
      </Card>

      {/* 4 Scenario Benchmark Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {scenarioMatrix.map((col, idx) => {
          const deltaLakhs = col.totalValue - baseValue;
          return (
            <Card
              key={col.scenario.id}
              className={cn(
                "p-4 space-y-2",
                idx === 3 && "border-[#99F6E4] bg-[#F0FDFA]/25"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-[#0F766E]">
                    {col.scenario.label}
                  </span>
                  {col.scenario.id === currentScenarioId && (
                    <span className="rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#0F766E]/30 px-2 py-0.5 text-[10px] font-semibold">
                      Current
                    </span>
                  )}
                </div>
                {idx > 0 && deltaLakhs > 0 && (
                  <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#065F46]">
                    +{formatINRFromLakhs(deltaLakhs)}
                  </span>
                )}
              </div>
              <div className="text-sm font-semibold text-[#0F172A]">
                {col.scenario.subtitle}
              </div>
              <div className="pt-2 border-t border-[#F1F5F9] flex items-baseline justify-between">
                <div>
                  <div className="text-[11px] text-[#64748B]">Eligible Bids</div>
                  <div className="text-xl font-semibold text-[#0F172A] tabular-nums">
                    {col.eligibleCount} / {analyzedTenders.length}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#64748B]">Pipeline Value</div>
                  <div className="text-base font-semibold text-[#0F766E] tabular-nums">
                    {formatINRFromLakhs(col.totalValue)}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#64748B]">
                Direct S1 (No Waivers Needed):{" "}
                <strong className="text-[#0F172A] tabular-nums">
                  {col.s1Direct}
                </strong>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Scenario A -> D Pipeline Value Bar Chart */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Pipeline Value Unlock (Scenario A → D)
            </h3>
            <p className="text-xs text-[#64748B]">
              Proportional addressable tender value across turnover &amp; work-order milestones.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#64748B]">
            {analyzedTenders.length} analyzed tenders
          </span>
        </div>

        <div className="space-y-2.5">
          {(() => {
            const maxPipelineValue = Math.max(
              ...scenarioMatrix.map((c) => c.totalValue),
              1
            );
            return scenarioMatrix.map((col) => {
              const isCurrent = col.scenario.id === currentScenarioId;
              const pct =
                col.totalValue > 0
                  ? Math.max(2, Math.round((col.totalValue / maxPipelineValue) * 100))
                  : 0;
              return (
                <div
                  key={`bar-${col.scenario.id}`}
                  className="grid grid-cols-[96px_1fr_92px] sm:grid-cols-[120px_1fr_110px] items-center gap-3 text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        "font-mono font-semibold",
                        isCurrent ? "text-[#0F766E]" : "text-[#334155]"
                      )}
                    >
                      {col.scenario.id}
                    </span>
                    <span className="text-[11px] text-[#64748B] tabular-nums">
                      ({col.eligibleCount}/{analyzedTenders.length})
                    </span>
                    {isCurrent && (
                      <span className="hidden sm:inline-block rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#0F766E]/30 px-1.5 py-0 text-[9px] font-semibold">
                        Current
                      </span>
                    )}
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        isCurrent
                          ? "bg-[#0F766E] shadow-[0_0_0_1px_rgba(15,118,110,0.2)]"
                          : "bg-[#14B8A6]/75"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div
                    className={cn(
                      "text-right font-mono text-xs tabular-nums",
                      isCurrent
                        ? "font-semibold text-[#0F766E]"
                        : "font-medium text-[#0F172A]"
                    )}
                  >
                    {formatINRFromLakhs(col.totalValue)}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </Card>

      {/* Tender-by-Tender Progression Matrix */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-4 py-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Tender Classification Progression Matrix
          </h3>
          <p className="text-xs text-[#64748B]">
            Click any tender row to inspect clause evidence and compliance gaps.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Tender & Value</th>
                <th className="px-3 py-2.5 font-medium">
                  A · ₹0 / 0 WO
                </th>
                <th className="px-3 py-2.5 font-medium">
                  B · ₹1Cr / ₹50L
                </th>
                <th className="px-3 py-2.5 font-medium">
                  C · ₹5Cr / ₹2Cr
                </th>
                <th className="px-3 py-2.5 font-medium">
                  D · ₹10Cr / ₹5Cr
                </th>
                <th className="px-4 py-2.5 font-medium">Growth Insight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {analyzedTenders.map((tender, tIdx) => {
                const cA = scenarioMatrix[0].evals[tIdx].evaluation.classification;
                const cB = scenarioMatrix[1].evals[tIdx].evaluation.classification;
                const cC = scenarioMatrix[2].evals[tIdx].evaluation.classification;
                const cD = scenarioMatrix[3].evals[tIdx].evaluation.classification;

                const changed = !(cA === cB && cB === cC && cC === cD);
                return (
                  <tr
                    key={tender.id}
                    onClick={() => setSelectedTenderId(tender.id)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 max-w-[280px]">
                      <div className="font-medium text-[#0F172A] truncate">
                        {tender.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#64748B] tabular-nums">
                        <span className="font-mono">{tender.portal}</span>
                        <span>•</span>
                        <span>{formatINRFromLakhs(tender.estimatedValueLakhs)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <ClassificationBadge code={cA} compact />
                    </td>
                    <td className="px-3 py-3">
                      <ClassificationBadge code={cB} compact />
                    </td>
                    <td className="px-3 py-3">
                      <ClassificationBadge code={cC} compact />
                    </td>
                    <td className="px-3 py-3">
                      <ClassificationBadge code={cD} compact />
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#334155]">
                      {changed ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#0F766E]">
                          {cA} <ArrowRight className="h-3 w-3" /> {cD} upgrade
                        </span>
                      ) : cD === "S7" ? (
                        <span className="text-[#991B1B]">
                          Structural barrier (OEM-only / CERT-In)
                        </span>
                      ) : (
                        <span className="text-[#64748B]">
                          Consistent across all tiers
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
