"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  Activity,
  Building2,
} from "lucide-react";
import { LICENSE_TIER_META, LicenseTier } from "@/lib/supabase/config";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

interface AdminWorkspaceItem {
  userId: string;
  email: string;
  companyName: string;
  licenseTier: LicenseTier;
  emailAlertsEnabled: boolean;
  alertEmail: string | null;
  updatedAt: string;
}

interface AdminSummary {
  totalWorkspaces: number;
  tierCounts: Record<LicenseTier, number>;
  latestSync: {
    portal: string;
    status: string;
    fetchedCount: number;
    syncedAt: string | null;
  } | null;
  sentAlertsCount: number | null;
}

export function AdminConsoleClient({ adminEmail }: { adminEmail: string }) {
  const [workspaces, setWorkspaces] = useState<AdminWorkspaceItem[]>([]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | LicenseTier>("ALL");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const loadWorkspaces = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/workspaces", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load admin workspaces.");
      }
      setWorkspaces(data.workspaces ?? []);
      setSummary(data.summary ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin workspaces."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/workspaces", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to load admin workspaces.");
        }
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setWorkspaces(data.workspaces ?? []);
        setSummary(data.summary ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load admin workspaces."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTierChange = async (userId: string, nextTier: LicenseTier) => {
    setSavingId(userId);
    setError("");
    try {
      const res = await fetch("/api/admin/workspaces", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, licenseTier: nextTier }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to update license tier.");
      }
      setWorkspaces((prev) => {
        const updated = prev.map((w) =>
          w.userId === userId
            ? {
                ...w,
                licenseTier: data.licenseTier as LicenseTier,
                updatedAt: data.updatedAt ?? w.updatedAt,
              }
            : w
        );
        const nextCounts: Record<LicenseTier, number> = {
          startup: 0,
          si: 0,
          oem: 0,
          enterprise: 0,
        };
        updated.forEach((w) => {
          nextCounts[w.licenseTier] += 1;
        });
        setSummary((s) =>
          s ? { ...s, tierCounts: nextCounts, totalWorkspaces: updated.length } : s
        );
        return updated;
      });
      setSavedId(userId);
      setTimeout(() => setSavedId((curr) => (curr === userId ? null : curr)), 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update license tier."
      );
    } finally {
      setSavingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspaces.filter((w) => {
      if (tierFilter !== "ALL" && w.licenseTier !== tierFilter) return false;
      if (!q) return true;
      return (
        w.email.toLowerCase().includes(q) ||
        w.companyName.toLowerCase().includes(q) ||
        w.userId.toLowerCase().includes(q)
      );
    });
  }, [workspaces, search, tierFilter]);

  const enterpriseOemCount =
    (summary?.tierCounts.enterprise ?? 0) + (summary?.tierCounts.oem ?? 0);
  const siStartupCount =
    (summary?.tierCounts.si ?? 0) + (summary?.tierCounts.startup ?? 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2 shrink-0"
              title="Back to TenderIQ AI"
            >
              <BrandLogo size={26} />
              <span className="text-sm font-semibold text-[#0F172A]">
                TenderIQ <span className="text-[#0F766E]">AI</span>
              </span>
            </Link>
            <span className="text-[#CBD5E1]">/</span>
            <h1 className="whitespace-nowrap text-sm sm:text-base font-semibold text-[#0F172A]">
              Admin Console
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Badge className="hidden sm:inline-flex items-center gap-1.5 border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {adminEmail}
            </Badge>
            <Link href="/">
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-5 px-4 sm:px-6 py-6">
        {/* 4 Compact KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>Total Workspaces</span>
              <Users className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {summary?.totalWorkspaces ?? "—"}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              {summary?.sentAlertsCount !== null &&
              summary?.sentAlertsCount !== undefined
                ? `${summary.sentAlertsCount} alert emails logged`
                : "Multi-tenant RLS active"}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>Enterprise / OEM</span>
              <Building2 className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {summary ? enterpriseOemCount : "—"}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              Enterprise: {summary?.tierCounts.enterprise ?? 0} · OEM:{" "}
              {summary?.tierCounts.oem ?? 0}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>SI / Startup</span>
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {summary ? siStartupCount : "—"}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              SI: {summary?.tierCounts.si ?? 0} · Startup:{" "}
              {summary?.tierCounts.startup ?? 0}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>Latest Portal Sync Status</span>
              <Activity className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 text-base font-semibold text-[#0F172A] truncate">
              {summary?.latestSync
                ? `${summary.latestSync.portal} (${summary.latestSync.status})`
                : "No Sync Logs"}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">
              {summary?.latestSync?.syncedAt
                ? `${summary.latestSync.fetchedCount} fetched · ${new Date(
                    summary.latestSync.syncedAt
                  ).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}`
                : "Run Sync Now to populate"}
            </div>
          </Card>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#E2E8F0] bg-white p-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-0">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#94A3B8]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by email or company..."
                className="pl-8 h-9 text-xs bg-[#F8FAFC]"
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter by license tier"
                value={tierFilter}
                onChange={(e) =>
                  setTierFilter(e.target.value as "ALL" | LicenseTier)
                }
              >
                <option value="ALL">All License Tiers</option>
                <option value="enterprise">Enterprise</option>
                <option value="oem">OEM</option>
                <option value="si">SI</option>
                <option value="startup">Startup</option>
              </Select>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void loadWorkspaces()}
            className="h-9 text-xs"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#0F766E]" />
            )}
            Refresh
          </Button>
        </div>

        {error && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        {/* Workspaces Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">User / Email</th>
                  <th className="px-4 py-3">Company / Profile</th>
                  <th className="px-4 py-3">License Tier</th>
                  <th className="px-4 py-3">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                {loading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-xs text-[#64748B]"
                    >
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#0F766E]" />
                      Loading client workspaces...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-xs text-[#64748B]"
                    >
                      No workspaces match your current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const tierMeta = LICENSE_TIER_META[item.licenseTier];
                    const isSaving = savingId === item.userId;
                    const isSaved = savedId === item.userId;
                    return (
                      <tr key={item.userId} className="hover:bg-[#F8FAFC]/60">
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0F172A]">
                            {item.email}
                          </div>
                          <div className="font-mono text-[10px] text-[#94A3B8]">
                            {item.userId.slice(0, 8)}…
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#334155]">
                            {item.companyName}
                          </div>
                          {item.emailAlertsEnabled && (
                            <span className="text-[10px] text-[#0F766E]">
                              Alerts On ({item.alertEmail || item.email})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Select
                              aria-label={`License tier for ${item.email}`}
                              value={item.licenseTier}
                              disabled={isSaving}
                              onChange={(e) =>
                                void handleTierChange(
                                  item.userId,
                                  e.target.value as LicenseTier
                                )
                              }
                              className="h-8 w-36 text-xs"
                            >
                              <option value="startup">Startup</option>
                              <option value="si">SI</option>
                              <option value="oem">OEM</option>
                              <option value="enterprise">Enterprise</option>
                            </Select>
                            <Badge className={tierMeta.badgeClass}>
                              {tierMeta.label}
                            </Badge>
                            {isSaving && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
                            )}
                            {isSaved && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E]">
                                <Check className="h-3.5 w-3.5" />
                                Saved
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#64748B]">
                          {item.updatedAt
                            ? new Date(item.updatedAt).toLocaleString("en-IN", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })
                            : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  );
}
