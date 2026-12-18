"use client";

import { useMemo, useState } from "react";
import {
  BellRing,
  BookmarkCheck,
  CalendarClock,
  Loader2,
  Mail,
  Send,
  Kanban,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import {
  formatDateIST,
  formatDeadlineCountdown,
  getDaysRemaining,
} from "@/lib/formatters";
import { AlertFrequency, BidPipelineStatus } from "@/types/tender";
import {
  ACTIVE_PIPELINE_STATUSES,
  BID_PIPELINE_META,
} from "@/lib/pipeline";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { TenderCard } from "@/components/TenderCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

function formatDisplayTitle(title: string): string {
  return title.replace(/([^\s])(RA NO:)/gi, "$1 $2");
}

export function TrackedAlertsView() {
  const {
    evaluatedTenders,
    trackedIds,
    setSelectedTenderId,
    companyProfile,
    alertPreferences,
    updateAlertPreferences,
    pipelineEntries,
  } = useTenderContext();

  const [pipelineFilter, setPipelineFilter] = useState<
    "ALL" | Exclude<BidPipelineStatus, "new">
  >("ALL");
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [showAllDeadlines, setShowAllDeadlines] = useState(false);

  const [sendingTest, setSendingTest] = useState(false);
  const [testAlertStatus, setTestAlertStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSendTestAlert = async () => {
    setTestAlertStatus(null);
    setSendingTest(true);
    try {
      const res = await fetch("/api/alerts/send-digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "test",
          alertEmail: alertPreferences.alertEmail.trim() || undefined,
          companyProfile,
          alertPreferences,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setTestAlertStatus({
          ok: false,
          message: data.error || `Failed to send test alert (HTTP ${res.status}).`,
        });
        return;
      }
      setTestAlertStatus({
        ok: Boolean(data.ok),
        message: data.message || "Test alert processed.",
      });
    } catch (err) {
      setTestAlertStatus({
        ok: false,
        message:
          err instanceof Error ? err.message : "Could not send test alert email.",
      });
    } finally {
      setSendingTest(false);
    }
  };

  const trackedTenders = useMemo(
    () => evaluatedTenders.filter((i) => trackedIds.includes(i.tender.id)),
    [evaluatedTenders, trackedIds]
  );

  const pipelineItems = useMemo(() => {
    return evaluatedTenders
      .map((item) => ({
        ...item,
        pipeline: pipelineEntries[item.tender.id],
      }))
      .filter((item) => item.pipeline && item.pipeline.status !== "new")
      .sort((a, b) =>
        (b.pipeline?.updatedAt ?? "").localeCompare(
          a.pipeline?.updatedAt ?? ""
        )
      );
  }, [evaluatedTenders, pipelineEntries]);

  const pipelineCounts = useMemo(() => {
    const counts: Record<Exclude<BidPipelineStatus, "new">, number> = {
      shortlisted: 0,
      waiting_oem: 0,
      go: 0,
      submitted: 0,
      won: 0,
      lost: 0,
      skipped: 0,
    };
    pipelineItems.forEach((item) => {
      const st = item.pipeline?.status;
      if (st && st !== "new") counts[st] += 1;
    });
    return counts;
  }, [pipelineItems]);

  const filteredPipeline = useMemo(() => {
    if (pipelineFilter === "ALL") return pipelineItems;
    return pipelineItems.filter(
      (item) => item.pipeline?.status === pipelineFilter
    );
  }, [pipelineItems, pipelineFilter]);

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
      {/* Email Alert Settings */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Email Alert Settings
              </h3>
              <p className="text-xs text-[#64748B]">
                Get automatic email alerts for newly synced matching tenders and
                corrigendum deadline updates.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#334155]">
              {alertPreferences.emailAlertsEnabled ? "Alerts Active" : "Paused"}
            </span>
            <Switch
              checked={alertPreferences.emailAlertsEnabled}
              onCheckedChange={(checked) =>
                updateAlertPreferences({ emailAlertsEnabled: checked })
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-2 border-t border-[#F1F5F9]">
          <div className="lg:col-span-4">
            <label className="text-xs font-medium text-[#334155]">
              Alert Recipient Email
            </label>
            <Input
              type="email"
              className="mt-1"
              placeholder="founder@company.in"
              value={alertPreferences.alertEmail}
              onChange={(e) =>
                updateAlertPreferences({ alertEmail: e.target.value })
              }
            />
          </div>

          <div className="lg:col-span-3">
            <label className="text-xs font-medium text-[#334155]">
              Digest Frequency
            </label>
            <Select
              className="mt-1"
              value={alertPreferences.frequency}
              onChange={(e) =>
                updateAlertPreferences({
                  frequency: e.target.value as AlertFrequency,
                })
              }
            >
              <option value="daily">Daily (9:00 AM IST)</option>
              <option value="immediate">Immediate on Sync</option>
            </Select>
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 py-1.5 text-xs text-[#334155]">
              <label className="flex items-center gap-2 cursor-pointer">
                <Switch
                  checked={alertPreferences.minMatchOnly}
                  onCheckedChange={(checked) =>
                    updateAlertPreferences({ minMatchOnly: checked })
                  }
                />
                <span>Eligible Only (S1–S6)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Switch
                  checked={alertPreferences.includeCorrigenda}
                  onCheckedChange={(checked) =>
                    updateAlertPreferences({ includeCorrigenda: checked })
                  }
                />
                <span>Include Corrigenda</span>
              </label>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={sendingTest}
              onClick={() => void handleSendTestAlert()}
            >
              {sendingTest ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5 text-[#0F766E]" />
                  Send Test Alert Email
                </>
              )}
            </Button>
          </div>
        </div>

        {testAlertStatus && (
          <div
            className={`rounded-md border px-3 py-2 text-xs ${
              testAlertStatus.ok
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                : "border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]"
            }`}
          >
            {testAlertStatus.message}
          </div>
        )}
      </Card>

      {/* Bid Pipeline Summary & Go / No-Go Board */}
      <Card className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Kanban className="h-4 w-4 text-[#0F766E]" />
              Bid Pipeline Summary ({pipelineItems.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Track Go / No-Go decisions, bid owners, and review notes across tenders.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPipelineFilter("ALL")}
              className={`rounded-md border px-2 py-1 font-medium transition-colors cursor-pointer ${
                pipelineFilter === "ALL"
                  ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]"
              }`}
            >
              All ({pipelineItems.length})
            </button>
            {ACTIVE_PIPELINE_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() =>
                  setPipelineFilter(pipelineFilter === st ? "ALL" : st)
                }
                className={`rounded-md border px-2 py-1 font-medium transition-colors cursor-pointer ${
                  pipelineFilter === st
                    ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]"
                }`}
              >
                {BID_PIPELINE_META[st].cardLabel} ({pipelineCounts[st]})
              </button>
            ))}
          </div>
        </div>

        {filteredPipeline.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-6 text-center text-xs text-[#64748B]">
            No tenders in this pipeline stage yet. Open any tender and set its{" "}
            <strong className="text-[#0F172A]">Bid Decision / Pipeline</strong>{" "}
            status in the detail drawer.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-3 py-2">Tender</th>
                  <th className="px-3 py-2">Eligibility</th>
                  <th className="px-3 py-2">Pipeline Stage</th>
                  <th className="px-3 py-2">Owner</th>
                  <th className="px-3 py-2">Review Note</th>
                  <th className="px-3 py-2">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                {filteredPipeline.map(({ tender, evaluation, pipeline }) => {
                  const meta = BID_PIPELINE_META[pipeline.status];
                  return (
                    <tr
                      key={tender.id}
                      onClick={() => setSelectedTenderId(tender.id)}
                      className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2.5 max-w-[260px]">
                        <div className="font-medium text-[#0F172A] truncate">
                          {formatDisplayTitle(tender.title)}
                        </div>
                        <div className="font-mono text-[10px] text-[#64748B]">
                          {tender.portal} · {tender.tenderNumber}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <ClassificationBadge code={evaluation.classification} />
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge className={meta.badgeClass}>
                          {meta.cardLabel}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-[#334155]">
                        {pipeline.owner || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[#64748B] max-w-[240px] truncate">
                        {pipeline.note || "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] text-[#64748B]">
                        {pipeline.updatedAt
                          ? new Date(pipeline.updatedAt).toLocaleDateString(
                              "en-IN"
                            )
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
            {(showAllUpdates ? allUpdates : allUpdates.slice(0, 5)).map(
              ({ tender, upd }) => {
                const refText = tender.tenderNumber?.trim();
                const showRef = Boolean(
                  refText && refText.toLowerCase() !== "not mentioned"
                );
                return (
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
                        {showRef && (
                          <span className="font-mono text-xs text-[#64748B]">
                            {refText}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#64748B] tabular-nums">
                        {formatDateIST(upd.date)}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                      {formatDisplayTitle(tender.title)}
                    </div>
                    <p className="mt-1 text-xs text-[#334155]">{upd.summary}</p>
                  </div>
                );
              }
            )}
          </div>
          {allUpdates.length > 5 && (
            <div className="mt-3 pt-2 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setShowAllUpdates((prev) => !prev)}
                className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                {showAllUpdates
                  ? "Show less"
                  : `Show all (${allUpdates.length})`}
              </button>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <CalendarClock className="h-4 w-4 text-[#D97706]" />
            Closing Within 7 Days ({urgentDeadlines.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {(showAllDeadlines
              ? urgentDeadlines
              : urgentDeadlines.slice(0, 5)
            ).map(({ tender }) => (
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
                  {formatDisplayTitle(tender.title)}
                </div>
              </div>
            ))}
          </div>
          {urgentDeadlines.length > 5 && (
            <div className="mt-3 pt-2 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setShowAllDeadlines((prev) => !prev)}
                className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                {showAllDeadlines
                  ? "Show less"
                  : `Show all (${urgentDeadlines.length})`}
              </button>
            </div>
          )}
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
