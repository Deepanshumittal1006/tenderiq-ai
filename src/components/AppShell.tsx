"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BookA,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  Cpu,
  FileSearch,
  FileUp,
  Globe,
  Handshake,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import {
  NavSection,
  OemNavSection,
  SyncSummary,
  useTenderContext,
} from "@/context/TenderContext";
import { formatINRFromLakhs } from "@/lib/formatters";
import { LICENSE_TIER_META } from "@/lib/supabase/config";
import { AllTendersView } from "@/components/views/AllTendersView";
import { StartupOpportunitiesView } from "@/components/views/StartupOpportunitiesView";
import { CompanyProfileView } from "@/components/views/CompanyProfileView";
import { GrowthSimulatorView } from "@/components/views/GrowthSimulatorView";
import { TrackedAlertsView } from "@/components/views/TrackedAlertsView";
import { OemOpportunitiesView } from "@/components/views/OemOpportunitiesView";
import { OemCatalogView } from "@/components/views/OemCatalogView";
import { OemMafTrackerView } from "@/components/views/OemMafTrackerView";
import { TenderDetailDrawer } from "@/components/TenderDetailDrawer";
import { AnalyzeRfpModal } from "@/components/AnalyzeRfpModal";
import { GlossaryModal } from "@/components/GlossaryModal";
import { PortalSyncModal } from "@/components/PortalSyncModal";
import { Badge } from "@/components/ui/badge";
import { BrandLogo, BrandWordmark } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const BIDDER_NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "all-tenders", label: "All Tenders", icon: FileSearch },
  {
    id: "startup-opportunities",
    label: "Startup Opportunities",
    icon: Sparkles,
  },
  { id: "company-profile", label: "Company Profile", icon: Building2 },
  { id: "growth-simulator", label: "Growth Simulator", icon: TrendingUp },
  { id: "tracked-alerts", label: "Tracked & Alerts", icon: BookmarkCheck },
];

const OEM_NAV_ITEMS: {
  id: OemNavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "oem-radar", label: "OEM Opportunity Radar", icon: Cpu },
  { id: "oem-catalog", label: "Product Catalog & Website", icon: Package },
  { id: "oem-maf", label: "MAF & Partner Tracker", icon: Handshake },
];

const BIDDER_TITLES: Record<NavSection, string> = {
  "all-tenders": "All Tenders",
  "startup-opportunities": "Startup Opportunities",
  "company-profile": "Company & Startup Profile",
  "growth-simulator": "Growth Simulator",
  "tracked-alerts": "Tracked & Alerts",
};

const OEM_TITLES: Record<OemNavSection, string> = {
  "oem-radar": "OEM Opportunity Radar",
  "oem-catalog": "Product Catalog & Website",
  "oem-maf": "MAF & Partner Tracker",
};

function formatSyncSummaryLine(summary: SyncSummary): string {
  const newLabel = `+${summary.totalNew} new tender${summary.totalNew === 1 ? "" : "s"}`;
  const updLabel = `${summary.totalUpdated} update${summary.totalUpdated === 1 ? "" : "s"}`;
  const portals = summary.syncedPortals;
  const portalLabel =
    portals.length === 0
      ? "configured govt portals"
      : portals.length === 1
        ? portals[0]
        : portals.length === 2
          ? `${portals[0]} & ${portals[1]}`
          : `${portals.slice(0, -1).join(", ")} & ${portals[portals.length - 1]}`;
  return `Sync complete: ${newLabel}, ${updLabel} across ${portalLabel}`;
}

export function AppShell() {
  const {
    edition,
    setEdition,
    activeNav,
    setActiveNav,
    oemNav,
    setOemNav,
    companyProfile,
    avgTurnoverLakhs,
    oemProfile,
    evaluatedTenders,
    evaluatedOemTenders,
    mafRequests,
    trackedIds,
    globalSearch,
    setGlobalSearch,
    liveTenders,
    isSyncing,
    syncSummary,
    dismissSyncSummary,
    syncPortals,
    authUser,
    isAdmin,
    supabaseConfigured,
    licenseTier,
    signOut,
  } = useTenderContext();

  const tierMeta = LICENSE_TIER_META[licenseTier];

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [analyzerOpen, setAnalyzerOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const eligibleCount = evaluatedTenders.filter(
    (e) => e.evaluation.eligibleToBid
  ).length;
  const strongOemCount = evaluatedOemTenders.filter(
    (e) => e.match.matchTier === "Strong Match"
  ).length;
  const totalUpdates = evaluatedTenders.reduce(
    (sum, e) => sum + e.tender.updates.length,
    0
  );

  const pageTitle =
    edition === "oem" ? OEM_TITLES[oemNav] : BIDDER_TITLES[activeNav];

  const showSearch =
    (edition === "bidder" &&
      (activeNav === "all-tenders" ||
        activeNav === "startup-opportunities")) ||
    (edition === "oem" && oemNav === "oem-radar");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (showSearch) {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSearch]);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-14 items-center border-b border-[#E2E8F0]",
          collapsed && !isMobile ? "justify-center px-2" : "justify-between px-3.5"
        )}
      >
        {collapsed && !isMobile ? (
          <button
            type="button"
            aria-label="Expand sidebar"
            title="Expand sidebar"
            onClick={() => setCollapsed(false)}
            className="group relative mx-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35 cursor-pointer transition-colors"
          >
            <span className="flex shrink-0 items-center justify-center transition-opacity duration-150 group-hover:opacity-0">
              <BrandLogo size={26} />
            </span>
            <PanelLeftOpen className="absolute h-4 w-4 text-[#0F766E] opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
          </button>
        ) : (
          <>
            <div className="flex items-center gap-2.5 overflow-hidden">
              <BrandLogo size={28} className="shrink-0" />
              <BrandWordmark
                subtitle={
                  edition === "oem"
                    ? "OEM Edition"
                    : "Procurement Intelligence"
                }
              />
            </div>

            {isMobile ? (
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="shrink-0 rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                onClick={() => setCollapsed(true)}
                className="hidden lg:inline-flex shrink-0 rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35 cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Edition Switcher: Bidder | OEM */}
      <div className="border-b border-[#E2E8F0] px-2.5 py-2.5">
        {collapsed && !isMobile ? (
          <button
            type="button"
            title={`Switch workspace (current: ${edition === "oem" ? "OEM" : "Bidder"})`}
            onClick={() => setEdition(edition === "bidder" ? "oem" : "bidder")}
            className="flex w-full items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 font-mono text-[11px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA] cursor-pointer"
          >
            {edition === "oem" ? "OEM" : "BID"}
          </button>
        ) : (
          <div
            role="group"
            aria-label="Workspace Edition Switcher"
            className="grid grid-cols-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5"
          >
            <button
              type="button"
              disabled={!tierMeta.allowBidder}
              title={
                tierMeta.allowBidder
                  ? "Bidder & Startup Workspace"
                  : "Upgrade license tier to unlock Bidder Edition"
              }
              onClick={() => setEdition("bidder")}
              className={cn(
                "rounded py-1 text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                edition === "bidder"
                  ? "bg-white text-[#0F766E] font-semibold shadow-2xs border border-[#E2E8F0]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              )}
            >
              Bidder
            </button>
            <button
              type="button"
              disabled={!tierMeta.allowOem}
              title={
                tierMeta.allowOem
                  ? "OEM Edition Workspace"
                  : "Upgrade to OEM or Enterprise tier to unlock OEM Edition"
              }
              onClick={() => setEdition("oem")}
              className={cn(
                "rounded py-1 text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                edition === "oem"
                  ? "bg-white text-[#0F766E] font-semibold shadow-2xs border border-[#E2E8F0]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              )}
            >
              OEM
            </button>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 p-2.5" aria-label="Main Navigation">
        {edition === "bidder"
          ? BIDDER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              let badgeVal: number | null = null;
              if (item.id === "startup-opportunities") badgeVal = eligibleCount;
              if (item.id === "tracked-alerts") badgeVal = trackedIds.length;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed && !isMobile ? item.label : undefined}
                  onClick={() => {
                    setActiveNav(item.id);
                    if (isMobile) setMobileOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35",
                    active
                      ? "bg-[#F0FDFA] text-[#0F766E] font-medium"
                      : "text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]",
                    collapsed && !isMobile && "justify-center px-2"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-[#0F766E]" : "text-[#64748B]"
                      )}
                    />
                    {(!collapsed || isMobile) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>

                  {(!collapsed || isMobile) && badgeVal !== null && (
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                        active
                          ? "bg-[#CCFBF1]/70 text-[#115E59]"
                          : "bg-[#F1F5F9] text-[#64748B]"
                      )}
                    >
                      {badgeVal}
                    </span>
                  )}
                </button>
              );
            })
          : OEM_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = oemNav === item.id;
              let badgeVal: number | null = null;
              if (item.id === "oem-radar") badgeVal = strongOemCount;
              if (item.id === "oem-catalog")
                badgeVal = oemProfile.products.length;
              if (item.id === "oem-maf") badgeVal = mafRequests.length;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed && !isMobile ? item.label : undefined}
                  onClick={() => {
                    setOemNav(item.id);
                    if (isMobile) setMobileOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/35",
                    active
                      ? "bg-[#F0FDFA] text-[#0F766E] font-medium"
                      : "text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]",
                    collapsed && !isMobile && "justify-center px-2"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-[#0F766E]" : "text-[#64748B]"
                      )}
                    />
                    {(!collapsed || isMobile) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>

                  {(!collapsed || isMobile) && badgeVal !== null && (
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                        active
                          ? "bg-[#CCFBF1]/70 text-[#115E59]"
                          : "bg-[#F1F5F9] text-[#64748B]"
                      )}
                    >
                      {badgeVal}
                    </span>
                  )}
                </button>
              );
            })}
      </nav>

      {/* Mobile Quick Tools inside Sidebar Drawer */}
      {isMobile && (
        <div className="border-t border-[#E2E8F0] px-2.5 py-2 space-y-1">
          <div className="px-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
            Tools
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setGlossaryOpen(true);
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <BookA className="h-4 w-4 text-[#0F766E]" />
            <span>Procurement Glossary</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setSyncModalOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-[#0F766E]" />
              <span>Live Sync Status</span>
            </span>
            {liveTenders.length > 0 && (
              <span className="rounded bg-[#F0FDFA] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E] border border-[#99F6E4]">
                {liveTenders.length}
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => {
              void syncPortals();
              setMobileOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
          >
            {isSyncing ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
            ) : (
              <RefreshCw className="h-4 w-4 text-[#0F766E]" />
            )}
            <span>{isSyncing ? "Syncing Portals..." : "Sync Live Portals"}</span>
          </button>
        </div>
      )}

      {/* Active Profile Footer Pill + License Tier / Auth */}
      <div className="border-t border-[#E2E8F0] p-2.5 space-y-2">
        {edition === "bidder" ? (
          <button
            type="button"
            onClick={() => {
              setActiveNav("company-profile");
              if (isMobile) setMobileOpen(false);
            }}
            className={cn(
              "w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-left hover:border-[#CBD5E1] transition-colors cursor-pointer",
              collapsed && !isMobile && "flex items-center justify-center p-2"
            )}
          >
            {collapsed && !isMobile ? (
              <Building2 className="h-4 w-4 text-[#0F766E]" />
            ) : (
              <>
                <div className="truncate text-xs font-semibold text-[#0F172A]">
                  {companyProfile.companyName}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                  {companyProfile.dpiitRegistered && (
                    <span className="rounded bg-[#F0FDFA] px-1.5 py-0.5 font-medium text-[#0F766E] border border-[#99F6E4]">
                      DPIIT
                    </span>
                  )}
                  {companyProfile.udyamRegistered && (
                    <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 font-medium text-[#3730A3] border border-[#C7D2FE]">
                      {companyProfile.msmeCategory}
                    </span>
                  )}
                  <span className="font-mono tabular-nums">
                    {formatINRFromLakhs(avgTurnoverLakhs)} avg
                  </span>
                </div>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOemNav("oem-catalog");
              if (isMobile) setMobileOpen(false);
            }}
            className={cn(
              "w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-left hover:border-[#CBD5E1] transition-colors cursor-pointer",
              collapsed && !isMobile && "flex items-center justify-center p-2"
            )}
          >
            {collapsed && !isMobile ? (
              <Cpu className="h-4 w-4 text-[#0F766E]" />
            ) : (
              <>
                <div className="truncate text-xs font-semibold text-[#0F172A]">
                  {oemProfile.legalName}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                  <span className="rounded bg-[#F0FDFA] px-1.5 py-0.5 font-medium text-[#0F766E] border border-[#99F6E4]">
                    {oemProfile.miiClass}
                  </span>
                  <span className="font-mono tabular-nums">
                    {oemProfile.products.length} Products
                  </span>
                </div>
              </>
            )}
          </button>
        )}

        {(!collapsed || isMobile) && (
          <div className="flex items-center justify-between gap-2 px-1 pt-0.5 text-[11px]">
            <div className="flex items-center gap-1.5">
              <Badge className={cn("text-[10px] py-0", tierMeta.badgeClass)}>
                {tierMeta.label} Tier
              </Badge>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-medium text-[#0F766E] hover:border-[#99F6E4] hover:bg-[#F0FDFA]"
                  title="Open Admin License Console"
                >
                  <ShieldCheck className="h-3 w-3" />
                  Admin
                </Link>
              )}
            </div>
            {authUser ? (
              <button
                type="button"
                onClick={() => void signOut()}
                title={`Signed in as ${authUser.email ?? "User"}`}
                className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#991B1B] cursor-pointer"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign Out</span>
              </button>
            ) : supabaseConfigured ? (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline"
              >
                <LogIn className="h-3 w-3" />
                <span>Sign In</span>
              </Link>
            ) : (
              <span className="text-[10px] text-[#94A3B8]">Local Mode</span>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block h-full shrink-0 border-r border-[#E2E8F0] transition-all duration-200",
          collapsed ? "w-16" : "w-60"
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/25"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-[#E2E8F0] bg-white">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean Top Bar */}
        <header className="shrink-0 z-30 flex h-14 items-center justify-between gap-2 sm:gap-3 border-b border-[#E2E8F0] bg-white px-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 md:flex-none">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <BrandLogo size={24} className="shrink-0 lg:hidden" />
            <h1 className="min-w-0 flex-1 truncate text-sm sm:text-base font-semibold text-[#0F172A] md:flex-none md:whitespace-nowrap">
              {pageTitle}
            </h1>
            <Badge className="hidden xl:inline-flex shrink-0 bg-[#F1F5F9] text-[#475569] border-[#E2E8F0] font-mono text-[11px]">
              {evaluatedTenders.length} Active RFPs
            </Badge>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2 md:min-w-0 md:flex-1">
            {showSearch && (
              <div className="relative hidden md:block flex-1 min-w-[160px] max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#94A3B8]" />
                <Input
                  ref={searchInputRef}
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="Search tenders, IDs, departments..."
                  className="pl-8 pr-14 h-8 text-xs bg-[#F8FAFC]"
                />
                <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden sm:inline-flex text-[11px] font-sans text-[#94A3B8] border border-[#E2E8F0] bg-white rounded px-1.5 py-0.5">
                  Ctrl K
                </kbd>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              className="hidden md:inline-flex h-8 text-xs px-2 xl:px-3 shrink-0"
              aria-label="Glossary"
              title="Glossary"
              onClick={() => setGlossaryOpen(true)}
            >
              <BookA className="h-3.5 w-3.5 text-[#0F766E]" />
              <span className="hidden xl:inline">Glossary</span>
            </Button>

            <div className="hidden md:inline-flex shrink-0 items-center rounded-md border border-[#E2E8F0] bg-white divide-x divide-[#E2E8F0]">
              <button
                type="button"
                title="View portal sync status and logs"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-l-md px-2 sm:px-2.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5 text-[#0F766E]" />
                <span className="hidden lg:inline">Live Sync</span>
                {liveTenders.length > 0 && (
                  <span className="rounded bg-[#F0FDFA] px-1.5 py-0.2 font-mono text-[10px] font-semibold text-[#0F766E] border border-[#99F6E4]">
                    {liveTenders.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                disabled={isSyncing}
                aria-label="Sync live government portals now"
                title="Sync live portals (BECIL, GeM, NeGD, STPI & NICSI)"
                onClick={() => void syncPortals()}
                className="inline-flex h-8 items-center gap-1.5 rounded-r-md px-2 sm:px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E]" />
                    <span className="hidden sm:inline">Syncing...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span className="hidden sm:inline">Sync</span>
                  </>
                )}
              </button>
            </div>

            <Button
              size="sm"
              className="h-8 text-xs px-2.5 sm:px-3 shrink-0"
              onClick={() => setAnalyzerOpen(true)}
            >
              <FileUp className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Analyze PDF</span>
              <span className="sm:hidden">Scan</span>
            </Button>

            <button
              type="button"
              aria-label="View corrigendum alerts"
              onClick={() => {
                setEdition("bidder");
                setActiveNav("tracked-alerts");
              }}
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {totalUpdates > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#0F766E]" />
              )}
            </button>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-4 sm:py-5">
          {syncSummary && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-3.5 py-2.5 text-xs text-[#115E59]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />
                <span className="font-medium">
                  {formatSyncSummaryLine(syncSummary)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSyncModalOpen(true)}
                  className="font-medium text-[#0F766E] hover:underline cursor-pointer"
                >
                  View portal logs
                </button>
                <button
                  type="button"
                  aria-label="Dismiss sync summary"
                  onClick={dismissSyncSummary}
                  className="rounded p-0.5 text-[#0F766E] hover:bg-[#CCFBF1] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {showSearch && (
            <div className="relative mb-4 md:hidden">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#94A3B8]" />
              <Input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search tenders, IDs, departments..."
                className="pl-8 h-9 text-xs bg-white"
              />
            </div>
          )}

          {edition === "bidder" ? (
            <>
              {activeNav === "startup-opportunities" && (
                <StartupOpportunitiesView />
              )}
              {activeNav === "all-tenders" && <AllTendersView />}
              {activeNav === "company-profile" && <CompanyProfileView />}
              {activeNav === "growth-simulator" && <GrowthSimulatorView />}
              {activeNav === "tracked-alerts" && <TrackedAlertsView />}
            </>
          ) : (
            <>
              {oemNav === "oem-radar" && <OemOpportunitiesView />}
              {oemNav === "oem-catalog" && <OemCatalogView />}
              {oemNav === "oem-maf" && <OemMafTrackerView />}
            </>
          )}
          </div>
        </main>
      </div>

      {/* Slide-Over Detail Drawer */}
      <TenderDetailDrawer />

      {/* Gemini AI RFP PDF Analyzer Modal */}
      <AnalyzeRfpModal open={analyzerOpen} onOpenChange={setAnalyzerOpen} />

      {/* Live Portal Sync Engine Modal */}
      <PortalSyncModal open={syncModalOpen} onOpenChange={setSyncModalOpen} />

      {/* Plain-English Tender Glossary Modal */}
      <GlossaryModal open={glossaryOpen} onOpenChange={setGlossaryOpen} />
    </div>
  );
}
