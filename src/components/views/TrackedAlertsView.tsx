"use client";

import { useMemo, useState } from "react";
import {
  BellRing,
  BookmarkCheck,
  CalendarClock,
  Loader2,
  Mail,
  Send,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import {
  formatDateIST,
  formatDeadlineCountdown,
  getDaysRemaining,
} from "@/lib/formatters";
import { AlertFrequency } from "@/types/tender";
import { TenderCard } from "@/components/TenderCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export function TrackedAlertsView() {
  const {
    evaluatedTenders,
    trackedIds,
    setSelectedTenderId,
    companyProfile,
    alertPreferences,
    updateAlertPreferences,
  } = useTenderContext();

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
                Email Alert Settings (Daily 9:00 AM IST Digest)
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
