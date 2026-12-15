"use client";

import { useMemo } from "react";
import { BellRing, BookmarkCheck, CalendarClock } from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import {
  formatDateIST,
  formatDeadlineCountdown,
  getDaysRemaining,
} from "@/lib/formatters";
import { TenderCard } from "@/components/TenderCard";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function TrackedAlertsView() {
  const { evaluatedTenders, trackedIds, setSelectedTenderId } =
    useTenderContext();

  const trackedTenders = useMemo(
    () => evaluatedTenders.filter((i) => trackedIds.includes(i.tender.id)),
    [evaluatedTenders, trackedIds]
  );

  const allUpdates = useMemo(() => {
    return evaluatedTenders
      .flatMap((item) =>
        item.tender.updates.map((upd) => ({
          tender: item.tender,
          evaluation: item.evaluation,
          upd,
        }))
      )
      .sort((a, b) => b.upd.date.localeCompare(a.upd.date));
  }, [evaluatedTenders]);

  const urgentDeadlines = useMemo(() => {
    return evaluatedTenders.filter((i) => {
      const d = getDaysRemaining(i.tender.deadlineDate);
      return (
        d !== null &&
        d >= 0 &&
        d <= 7 &&
        i.evaluation.classification !== "S7"
      );
    });
  }, [evaluatedTenders]);

  return (
    <div className="space-y-6">
      {/* Corrigenda & Date Extensions Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <BellRing className="h-4 w-4 text-[#0F766E]" />
              Tender Updates &amp; Date Extensions (Corrigendum) (
              {allUpdates.length})
            </h3>
          </div>
          <div className="mt-3 space-y-2.5">
            {allUpdates.map(({ tender, upd }) => (
              <div
                key={upd.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedTenderId(tender.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedTenderId(tender.id);
                  }
                }}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/60 p-3 hover:border-[#CBD5E1] cursor-pointer transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]">
                      {upd.type}
                    </Badge>
                    <span className="font-mono text-xs text-[#64748B]">
                      {tender.tenderNumber}
                    </span>
                  </div>
                  <span className="text-xs text-[#64748B] tabular-nums">
                    {formatDateIST(upd.date)}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                  {tender.title}
                </div>
                <p className="mt-1 text-xs text-[#334155]">{upd.summary}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <CalendarClock className="h-4 w-4 text-[#D97706]" />
            Closing Within 7 Days ({urgentDeadlines.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {urgentDeadlines.map(({ tender }) => (
              <div
                key={tender.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedTenderId(tender.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedTenderId(tender.id);
                  }
                }}
                className="rounded-lg border border-[#E2E8F0] bg-white p-3 hover:border-[#CBD5E1] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#64748B]">
                    {tender.portal}
                  </span>
                  <span className="font-medium text-[#92400E] tabular-nums">
                    {formatDeadlineCountdown(tender.deadlineDate)}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-[#0F172A] line-clamp-2">
                  {tender.title}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bookmarked / Tracked Tenders */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <BookmarkCheck className="h-4 w-4 text-[#0F766E]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Tracked & Bookmarked Tenders ({trackedTenders.length})
          </h3>
        </div>
        {trackedTenders.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              No tenders bookmarked yet
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Click the bookmark icon on any tender card or inside the detail
              drawer to track deadlines and corrigenda.
            </p>
          </Card>
        ) : (
          trackedTenders.map((item) => (
            <TenderCard key={item.tender.id} item={item} />
          ))
        )}
      </div>
    </div>
  );
}
