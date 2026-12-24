"use client";

import {
  Bookmark,
  Building2,
  CalendarClock,
  IndianRupee,
  BellRing,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { EvaluatedTender, useTenderContext } from "@/context/TenderContext";
import {
  formatDateIST,
  formatDeadlineCountdown,
  formatINRFromLakhs,
  getDaysRemaining,
} from "@/lib/formatters";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { BID_PIPELINE_META } from "@/lib/pipeline";
import { TermTooltip } from "@/components/ui/TermTooltip";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function TenderCard({ item }: { item: EvaluatedTender }) {
  const { tender, evaluation } = item;
  const {
    trackedIds,
    toggleTrackTender,
    setSelectedTenderId,
    openTenderTab,
    selectedTenderId,
    deleteCustomTender,
    pipelineEntries,
  } = useTenderContext();

  const pipelineEntry = pipelineEntries[tender.id];
  const pipelineMeta =
    pipelineEntry && pipelineEntry.status !== "new"
      ? BID_PIPELINE_META[pipelineEntry.status]
      : null;

  const hasActionableGap =
    evaluation.classification === "S5" ||
    evaluation.classification === "S6" ||
    evaluation.classification === "S7" ||
    evaluation.eligibilityGaps.some(
      (g) => g.severity === "hard_blocker" || g.severity === "fixable_gap"
    );
  const hasHardBlocker =
    evaluation.classification === "S7" ||
    evaluation.eligibilityGaps.some((g) => g.severity === "hard_blocker");
  const extraGapCount = Math.max(0, evaluation.eligibilityGaps.length - 2);

  const isTracked = trackedIds.includes(tender.id);
  const isSelected = selectedTenderId === tender.id;
  const daysLeft = getDaysRemaining(tender.deadlineDate);
  const isClosed = daysLeft !== null && daysLeft < 0;
  const isClosingSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 5;
  const emdDisplay =
    tender.requirements.emdAmountLakhs === null
      ? "Not Mentioned"
      : tender.requirements.emdAmountLakhs === 0
        ? "₹0 / Exempt"
        : formatINRFromLakhs(tender.requirements.emdAmountLakhs);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setSelectedTenderId(tender.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSelectedTenderId(tender.id);
        }
      }}
      className={cn(
        "group rounded-lg border bg-white p-3.5 sm:p-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]",
        isSelected
          ? "border-[#0F766E] bg-[#F0FDFA]/30"
          : "border-[#E2E8F0] hover:border-[#CBD5E1]"
      )}
    >
      {/* Row 1: Portal, Tender ID, Corrigendum | Classification Badge + Readiness */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]">
            {tender.portal}
          </Badge>
          {tender.isLiveSynced && (
            <Badge className="bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]">
              Live Portal
            </Badge>
          )}
          {tender.isUserAnalyzed && (
            <Badge className="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]">
              AI Analyzed
            </Badge>
          )}
          {pipelineMeta && (
            <Badge className={pipelineMeta.badgeClass}>
              {pipelineMeta.cardLabel}
            </Badge>
          )}
          <span className="font-mono text-xs text-[#64748B]">
            {tender.tenderNumber}
          </span>
          <span className="text-xs text-[#94A3B8]">•</span>
          <span className="text-xs text-[#64748B]">{tender.domain}</span>
          {tender.updates.length > 0 && (
            <Badge className="bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]">
              <BellRing className="h-3 w-3" />
              {tender.updates.length} Update{tender.updates.length > 1 ? "s" : ""}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <ClassificationBadge code={evaluation.classification} />
          <div
            className={cn(
              "flex items-center gap-2 rounded-md border px-2.5 py-1",
              isClosed
                ? "border-[#E2E8F0] bg-[#F1F5F9]/70 opacity-75"
                : "border-[#E2E8F0] bg-[#F8FAFC]"
            )}
          >
            <span className="text-[11px] font-medium text-[#64748B]">
              {isClosed ? "Closed" : "Readiness"}
            </span>
            <span
              className={cn(
                "font-mono text-xs font-semibold tabular-nums",
                isClosed ? "text-[#64748B]" : "text-[#0F172A]"
              )}
            >
              {evaluation.readinessScore}/100
            </span>
            <Progress
              value={evaluation.readinessScore}
              className="w-12 h-1.5 hidden sm:block"
              indicatorClassName={
                isClosed
                  ? "bg-[#94A3B8]"
                  : evaluation.readinessScore >= 75
                    ? "bg-[#0F766E]"
                    : evaluation.readinessScore >= 50
                      ? "bg-[#D97706]"
                      : "bg-[#DC2626]"
              }
            />
          </div>
        </div>
      </div>

      {/* Row 2: Title, Brief Synopsis & Department */}
      <div className="mt-2.5">
        <h3 className="text-sm sm:text-[15px] font-semibold text-[#0F172A] leading-snug group-hover:text-[#0F766E] transition-colors">
          {tender.title}
        </h3>
        {tender.briefSynopsis && (
          <p className="mt-1 text-xs text-[#64748B] leading-relaxed line-clamp-2">
            {tender.briefSynopsis}
          </p>
        )}
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B]">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
          <span className="truncate">
            {tender.department} · {tender.location}
          </span>
        </div>

        {hasActionableGap && evaluation.topGapLine && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openTenderTab(tender.id, "eligibility");
            }}
            className={cn(
              "mt-2 flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1 text-left text-[11px] transition-colors cursor-pointer",
              hasHardBlocker
                ? "border-[#FECACA] bg-[#FEF2F2]/70 text-[#991B1B] hover:bg-[#FEF2F2]"
                : "border-[#FDE68A] bg-[#FFFBEB]/70 text-[#92400E] hover:bg-[#FFFBEB]"
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="font-semibold shrink-0">
                {hasHardBlocker
                  ? "Why not eligible:"
                  : evaluation.classification === "S5" ||
                      evaluation.classification === "S6"
                    ? "Action needed:"
                    : "Gap check:"}
              </span>
              <span className="truncate">{evaluation.topGapLine}</span>
            </span>
            {extraGapCount > 0 && (
              <span className="shrink-0 font-mono text-[10px] font-semibold opacity-80">
                +{extraGapCount} more
              </span>
            )}
          </button>
        )}
      </div>

      {/* Row 3: Value, EMD, Deadline | Exemption Pills & Bookmark */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#F1F5F9]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155] tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
            <IndianRupee className="h-3.5 w-3.5 text-[#64748B]" />
            Est. Value: {formatINRFromLakhs(tender.estimatedValueLakhs)}
          </span>
          <span className="text-[#64748B]">
            <TermTooltip term="EMD" />:{" "}
            <span className="font-medium text-[#334155]">{emdDisplay}</span>
          </span>
          <span className="text-[#64748B]">
            Pub:{" "}
            <span className="text-[#334155]">
              {formatDateIST(tender.publishedDate)}
            </span>
          </span>
          {tender.deadlineDate === null ? (
            <span className="inline-flex items-center gap-1 text-[#64748B]">
              <CalendarClock className="h-3.5 w-3.5" />
              Deadline: Not Mentioned
            </span>
          ) : isClosed ? (
            <span className="inline-flex items-center gap-1.5 text-[#64748B]">
              <CalendarClock className="h-3.5 w-3.5" />
              {formatDateIST(tender.deadlineDate)}
              <Badge className="bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] text-[10px] py-0">
                Closed
              </Badge>
            </span>
          ) : (
            <span
              suppressHydrationWarning
              className={cn(
                "inline-flex items-center gap-1",
                isClosingSoon ? "font-medium text-[#92400E]" : "text-[#64748B]"
              )}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              {formatDateIST(tender.deadlineDate)} (
              {formatDeadlineCountdown(tender.deadlineDate)})
            </span>
          )}
        </div>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <div className="flex flex-wrap items-center gap-1.5">
            {evaluation.exemptionTags.slice(0, 2).map((tag) => (
              <Badge
                key={tag}
                className="bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] text-[11px]"
              >
                {tag}
              </Badge>
            ))}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:ml-1">
            {tender.isUserAnalyzed && (
              <button
                type="button"
                aria-label="Delete analyzed tender"
                title="Delete analyzed tender"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteCustomTender(tender.id);
                }}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B] transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label={isTracked ? "Remove from tracked" : "Track tender"}
              onClick={(e) => {
                e.stopPropagation();
                toggleTrackTender(tender.id);
              }}
              className={cn(
                "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
                isTracked
                  ? "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]"
                  : "border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              )}
            >
              <Bookmark
                className={cn("h-3.5 w-3.5", isTracked && "fill-current")}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
