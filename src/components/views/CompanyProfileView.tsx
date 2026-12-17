"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileSpreadsheet, FolderCheck, Plus, Trash2, Upload, X } from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { parseCustomTemplateFile } from "@/lib/custom-template";
import {
  computeVaultDocStatus,
  VAULT_STATUS_META,
} from "@/lib/document-vault";
import { PROFILE_PRESETS } from "@/data/presets";
import {
  CertificationName,
  CompanyProfile,
  MIIClass,
  MSMECategory,
  TenderDomain,
  WorkOrder,
} from "@/types/tender";
import { formatINRFromLakhs, getCompanyAgeYears } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TermTooltip } from "@/components/ui/TermTooltip";
import { cn } from "@/lib/utils";

const ALL_CERTS: CertificationName[] = [
  "ISO 9001",
  "ISO 27001",
  "ISO 20000",
  "CMMI Level 3",
  "CMMI Level 5",
  "CERT-In Empanelled",
  "STQC Certified",
];

const ALL_OEMS = [
  "Fortinet",
  "Cisco",
  "Palo Alto",
  "Sophos",
  "CrowdStrike",
  "Hikvision",
  "CP Plus",
  "Axis",
  "Dell",
  "HPE",
];

const ALL_STATES = [
  "Pan-India",
  "Karnataka",
  "Maharashtra",
  "Delhi",
  "Telangana",
  "Gujarat",
  "Tamil Nadu",
  "Uttar Pradesh",
  "Haryana",
  "Rajasthan",
  "Madhya Pradesh",
  "West Bengal",
  "Assam",
  "Kerala",
  "Punjab",
  "Odisha",
  "Bihar",
  "Uttarakhand",
  "Jharkhand",
  "Andhra Pradesh",
  "Goa",
];

const PREFERRED_DOMAINS = [
  "Cybersecurity & SOC",
  "IT Infra & HCI",
  "Networking",
  "CCTV & Surveillance",
  "Cloud & Data Center",
  "e-Governance & Software",
  "Manpower & FMS",
];

export function CompanyProfileView() {
  const {
    companyProfile,
    updateProfile,
    avgTurnoverLakhs,
    evaluatedTenders,
    preparedBy,
    setPreparedBy,
    customTemplates,
    addCustomTemplate,
    removeCustomTemplate,
    vaultDocuments,
    updateVaultDocument,
  } = useTenderContext();

  const templateFileRef = useRef<HTMLInputElement | null>(null);
  const [templateMsg, setTemplateMsg] = useState("");

  const [newWoTitle, setNewWoTitle] = useState("");
  const [newWoClient, setNewWoClient] = useState("");
  const [newWoValue, setNewWoValue] = useState("50");
  const [newWoDomain, setNewWoDomain] = useState<TenderDomain>(
    "Cybersecurity & SOC"
  );
  const [newWoYear, setNewWoYear] = useState("2025");
  const [customStateInput, setCustomStateInput] = useState("");
  const [customOemInput, setCustomOemInput] = useState("");

  const eligibleCount = evaluatedTenders.filter(
    (e) => e.evaluation.eligibleToBid
  ).length;
  const s6Count = evaluatedTenders.filter(
    (e) => e.evaluation.classification === "S6"
  ).length;
  const s7Count = evaluatedTenders.filter(
    (e) => e.evaluation.classification === "S7"
  ).length;

  const patch = (partial: Partial<CompanyProfile>) => {
    updateProfile({ ...companyProfile, ...partial });
  };

  const toggleCert = (cert: CertificationName) => {
    const exists = companyProfile.certifications.includes(cert);
    patch({
      certifications: exists
        ? companyProfile.certifications.filter((c) => c !== cert)
        : [...companyProfile.certifications, cert],
    });
  };

  const toggleOem = (oem: string) => {
    const exists = companyProfile.oemPartnerships.includes(oem);
    patch({
      oemPartnerships: exists
        ? companyProfile.oemPartnerships.filter((o) => o !== oem)
        : [...companyProfile.oemPartnerships, oem],
    });
  };

  const toggleState = (st: string) => {
    const exists = companyProfile.statePresence.includes(st);
    patch({
      statePresence: exists
        ? companyProfile.statePresence.filter((s) => s !== st)
        : [...companyProfile.statePresence, st],
    });
  };

  const addCustomState = () => {
    const trimmed = customStateInput.trim().replace(/\s+/g, " ");
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    const matchedPreset = ALL_STATES.find((s) => s.toLowerCase() === lower);
    const valueToAdd = matchedPreset ?? trimmed;
    const alreadySelected = companyProfile.statePresence.some(
      (s) => s.toLowerCase() === valueToAdd.toLowerCase()
    );
    if (!alreadySelected) {
      patch({
        statePresence: [...companyProfile.statePresence, valueToAdd],
      });
    }
    setCustomStateInput("");
  };

  const addCustomOem = () => {
    const trimmed = customOemInput.trim().replace(/\s+/g, " ");
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    const matchedPreset = ALL_OEMS.find((o) => o.toLowerCase() === lower);
    const valueToAdd = matchedPreset ?? trimmed;
    const alreadySelected = companyProfile.oemPartnerships.some(
      (o) => o.toLowerCase() === valueToAdd.toLowerCase()
    );
    if (!alreadySelected) {
      patch({
        oemPartnerships: [...companyProfile.oemPartnerships, valueToAdd],
      });
    }
    setCustomOemInput("");
  };

  const togglePreferredDomain = (domain: string) => {
    const current = companyProfile.preferredDomains ?? [];
    const exists = current.includes(domain);
    patch({
      preferredDomains: exists
        ? current.filter((d) => d !== domain)
        : [...current, domain],
    });
  };

  const addWorkOrder = () => {
    if (!newWoTitle.trim()) return;
    const wo: WorkOrder = {
      id: `wo-${Date.now()}`,
      title: newWoTitle.trim(),
      client: newWoClient.trim() || "State Govt Department",
      valueLakhs: Math.max(0, Number(newWoValue) || 0),
      domain: newWoDomain,
      completionYear: Number(newWoYear) || 2025,
    };
    patch({ workOrders: [...companyProfile.workOrders, wo] });
    setNewWoTitle("");
    setNewWoClient("");
  };

  const removeWorkOrder = (id: string) => {
    patch({
      workOrders: companyProfile.workOrders.filter((w) => w.id !== id),
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Recalculation Status & Presets */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
              Live Eligibility Engine Synced (Saved in localStorage)
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Any change below immediately recalculates all{" "}
              {evaluatedTenders.length} tenders:{" "}
              <strong className="text-[#0F766E]">
                {eligibleCount} Eligible (S1–S5)
              </strong>{" "}
              ·{" "}
              <strong className="text-[#9A3412]">
                {s6Count} Clarification (S6)
              </strong>{" "}
              ·{" "}
              <strong className="text-[#991B1B]">
                {s7Count} Not Eligible (S7)
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#64748B]">Load Preset:</span>
            {PROFILE_PRESETS.map((preset) => (
              <Button
                key={preset.key}
                variant={
                  companyProfile.id === preset.profile.id
                    ? "default"
                    : "outline"
                }
                size="sm"
                onClick={() => updateProfile(preset.profile)}
                title={preset.description}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Grid Section 1: Legal & Registrations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Entity &amp; <TermTooltip term="DPIIT" /> /{" "}
              <TermTooltip term="MSE" label="MSME" /> Registration
            </h3>
            <p className="text-xs text-[#64748B]">
              Governs 10-year <TermTooltip term="DPIIT" /> Startup cap and{" "}
              <TermTooltip term="MSE" />-only vs. Startup eligibility.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-[#334155]">
                Company Legal Name
              </label>
              <Input
                className="mt-1"
                value={companyProfile.companyName}
                onChange={(e) => patch({ companyName: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#334155]">
                Entity Type
              </label>
              <Select
                className="mt-1"
                value={companyProfile.entityType}
                onChange={(e) =>
                  patch({
                    entityType: e.target.value as CompanyProfile["entityType"],
                  })
                }
              >
                <option value="Pvt Ltd">Pvt Ltd</option>
                <option value="LLP">LLP</option>
                <option value="Partnership">Partnership</option>
                <option value="Proprietorship">Proprietorship</option>
              </Select>
            </div>

            <div>
              <label className="text-xs font-medium text-[#334155]">
                Incorporation Date (
                {getCompanyAgeYears(companyProfile.incorporationDate)} yrs)
              </label>
              <Input
                type="date"
                className="mt-1 tabular-nums"
                value={companyProfile.incorporationDate}
                onChange={(e) => patch({ incorporationDate: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-[#F1F5F9] pt-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-[#0F172A]">
                  <TermTooltip term="DPIIT" /> Recognized Startup
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Unlocks DoE OM 20.09.2016 turnover &amp; experience exemptions
                </div>
              </div>
              <Switch
                checked={companyProfile.dpiitRegistered}
                onCheckedChange={(checked) =>
                  patch({ dpiitRegistered: checked })
                }
              />
            </div>

            {companyProfile.dpiitRegistered && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#334155]">
                    DPIIT Certificate #
                  </label>
                  <Input
                    className="mt-1 font-mono"
                    value={companyProfile.dpiitNumber}
                    onChange={(e) => patch({ dpiitNumber: e.target.value })}
                    placeholder="DIPP184920"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#334155]">
                    DPIIT Sector
                  </label>
                  <Input
                    className="mt-1"
                    value={companyProfile.dpiitSector}
                    onChange={(e) => patch({ dpiitSector: e.target.value })}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-[#F1F5F9] pt-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-[#0F172A]">
                  <TermTooltip term="Udyam" /> /{" "}
                  <TermTooltip term="MSE" label="MSME" /> Registration
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Required for <TermTooltip term="MSE" />-only tenders (Public
                  Procurement Policy 2012)
                </div>
              </div>
              <Switch
                checked={companyProfile.udyamRegistered}
                onCheckedChange={(checked) =>
                  patch({
                    udyamRegistered: checked,
                    msmeCategory:
                      checked && companyProfile.msmeCategory === "None"
                        ? "Micro"
                        : checked
                          ? companyProfile.msmeCategory
                          : "None",
                  })
                }
              />
            </div>

            {companyProfile.udyamRegistered && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#334155]">
                    MSME Category
                  </label>
                  <Select
                    className="mt-1"
                    value={companyProfile.msmeCategory}
                    onChange={(e) =>
                      patch({ msmeCategory: e.target.value as MSMECategory })
                    }
                  >
                    <option value="Micro">Micro</option>
                    <option value="Small">Small</option>
                    <option value="Medium">Medium (No MSE Waiver)</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#334155]">
                    Udyam Number
                  </label>
                  <Input
                    className="mt-1 font-mono"
                    value={companyProfile.udyamNumber}
                    onChange={(e) => patch({ udyamNumber: e.target.value })}
                    placeholder="UDYAM-KA-01-0012345"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                  <span className="text-xs text-[#334155]">
                    Udyam NIC Code matches IT / Security / Electronics scope
                  </span>
                  <Switch
                    checked={companyProfile.udyamNicMatch}
                    onCheckedChange={(checked) =>
                      patch({ udyamNicMatch: checked })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Financial & Technical Profile */}
        <Card className="p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              3-Year Turnover, Solvency & Local Content
            </h3>
            <p className="text-xs text-[#64748B]">
              Enter amounts in ₹ Lakhs (e.g., 100 = ₹1 Cr). 3-Yr Average:{" "}
              <strong className="text-[#0F172A] tabular-nums">
                {formatINRFromLakhs(avgTurnoverLakhs)}
              </strong>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-[#334155]">
                FY 23–24 (₹ L)
              </label>
              <Input
                type="number"
                min={0}
                className="mt-1 tabular-nums"
                value={companyProfile.turnoverFy2324Lakhs}
                onChange={(e) =>
                  patch({
                    turnoverFy2324Lakhs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                FY 24–25 (₹ L)
              </label>
              <Input
                type="number"
                min={0}
                className="mt-1 tabular-nums"
                value={companyProfile.turnoverFy2425Lakhs}
                onChange={(e) =>
                  patch({
                    turnoverFy2425Lakhs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                FY 25–26 (₹ L)
              </label>
              <Input
                type="number"
                min={0}
                className="mt-1 tabular-nums"
                value={companyProfile.turnoverFy2526Lakhs}
                onChange={(e) =>
                  patch({
                    turnoverFy2526Lakhs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Make in India (<TermTooltip term="MII" />) Local Content Share
              </label>
              <Select
                className="mt-1"
                value={companyProfile.miiClass}
                onChange={(e) =>
                  patch({ miiClass: e.target.value as MIIClass })
                }
              >
                <option value="Class-I">Class-I (≥50%)</option>
                <option value="Class-II">Class-II (20–50%)</option>
                <option value="Non-Local">Non-Local (&lt;20%)</option>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Bank Solvency — Bank Balance / Credit Certificate (₹ L)
              </label>
              <Input
                type="number"
                min={0}
                className="mt-1 tabular-nums"
                value={companyProfile.bankSolvencyLakhs}
                onChange={(e) =>
                  patch({
                    bankSolvencyLakhs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Founder Exp (Yrs)
              </label>
              <Input
                type="number"
                min={0}
                className="mt-1 tabular-nums"
                value={companyProfile.founderExperienceYears}
                onChange={(e) =>
                  patch({
                    founderExperienceYears: Math.max(
                      0,
                      Number(e.target.value) || 0
                    ),
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Net Worth (₹ L)
              </label>
              <Input
                type="number"
                placeholder="e.g. 120"
                className="mt-1 tabular-nums"
                value={companyProfile.netWorthLakhs ?? ""}
                onChange={(e) =>
                  patch({
                    netWorthLakhs:
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Profitable FYs (0–3)
              </label>
              <Select
                className="mt-1"
                value={String(companyProfile.profitableYearsCount ?? 3)}
                onChange={(e) =>
                  patch({
                    profitableYearsCount: Number(e.target.value) as
                      | 0
                      | 1
                      | 2
                      | 3,
                  })
                }
              >
                <option value="3">3 of last 3 FYs</option>
                <option value="2">2 of last 3 FYs</option>
                <option value="1">1 of last 3 FYs</option>
                <option value="0">0 (Startup / Loss)</option>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            <span className="text-xs text-[#334155]">
              Profitable / Positive Net Worth (Latest CA Balance Sheet)
            </span>
            <Switch
              checked={companyProfile.positiveNetWorth}
              onCheckedChange={(checked) => patch({ positiveNetWorth: checked })}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            <span className="text-xs text-[#334155]">
              Direct Original Equipment Manufacturer (<TermTooltip term="OEM" />)
              entity
            </span>
            <Switch
              checked={companyProfile.isOemManufacturer}
              onCheckedChange={(checked) =>
                patch({ isOemManufacturer: checked })
              }
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[#334155]">
              State Presence / Local Support Offices
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALL_STATES.map((st) => {
                const active = companyProfile.statePresence.includes(st);
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => toggleState(st)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer",
                      active
                        ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-medium"
                        : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]"
                    )}
                  >
                    {st}
                  </button>
                );
              })}
              {companyProfile.statePresence
                .filter((st) => !ALL_STATES.includes(st))
                .map((st) => (
                  <span
                    key={st}
                    className="inline-flex items-center gap-1 rounded-md border border-[#0F766E] bg-[#F0FDFA] px-2.5 py-1 text-xs font-medium text-[#0F766E]"
                  >
                    {st}
                    <button
                      type="button"
                      aria-label={`Remove ${st}`}
                      onClick={() => toggleState(st)}
                      className="rounded-sm hover:bg-[#CCFBF1] p-0.5 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Input
                value={customStateInput}
                onChange={(e) => setCustomStateInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomState();
                  }
                }}
                placeholder="Add state or city (e.g. Chandigarh)"
                className="h-8 text-xs bg-[#F8FAFC]"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 text-xs"
                onClick={addCustomState}
              >
                <Plus className="h-3.5 w-3.5 text-[#0F766E]" />
                Add
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Team Strength, Portal Registrations & Preferred Domains */}
      <div className="grid grid-cols-1 lg:grid-cols-2 items-start gap-5">
        <Card className="p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Team Strength &amp; Technical Manpower
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Used by FMS, SOC, and Manpower PQ evaluations.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Total Employees on Payroll
              </label>
              <Input
                type="number"
                min={0}
                placeholder="e.g. 25"
                className="mt-1 tabular-nums"
                value={companyProfile.totalEmployees ?? ""}
                onChange={(e) =>
                  patch({
                    totalEmployees:
                      e.target.value === ""
                        ? undefined
                        : Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Certified Engineers (CEH / CISSP / CCNP)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="e.g. 8"
                className="mt-1 tabular-nums"
                value={companyProfile.certifiedEngineers ?? ""}
                onChange={(e) =>
                  patch({
                    certifiedEngineers:
                      e.target.value === ""
                        ? undefined
                        : Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          </div>

          <div className="pt-1">
            <label className="text-xs font-medium text-[#334155]">
              Preferred Tender Domains
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PREFERRED_DOMAINS.map((domain) => {
                const active = (companyProfile.preferredDomains ?? []).includes(
                  domain
                );
                return (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => togglePreferredDomain(domain)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer",
                      active
                        ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-medium"
                        : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]"
                    )}
                  >
                    {domain}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Portal &amp; Statutory Registrations
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Mandatory seller &amp; statutory compliance flags for GeM / CPPP bids.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "gemRegistered", label: "GeM Seller", defaultVal: false },
                {
                  key: "cpppRegistered",
                  label: "CPPP / eProcure",
                  defaultVal: false,
                },
                {
                  key: "epfoEsicRegistered",
                  label: "EPFO / ESIC",
                  defaultVal: false,
                },
                { key: "nsicRegistered", label: "NSIC", defaultVal: false },
                {
                  key: "nonBlacklisted",
                  label: "Non-Blacklisted",
                  defaultVal: true,
                },
              ] as const
            ).map((item) => {
              const active = companyProfile[item.key] ?? item.defaultVal;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => patch({ [item.key]: !active })}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-xs transition-colors cursor-pointer",
                    active
                      ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-medium"
                      : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]"
                  )}
                >
                  {active ? "✓ " : ""}
                  {item.label}
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Certifications & OEM Ties */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Quality & Security Certifications
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Non-waivable certifications like <TermTooltip term="CERT-In" /> or
            ISO 27001 determine P4 &amp; S7 outcomes.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ALL_CERTS.map((cert) => {
              const active = companyProfile.certifications.includes(cert);
              return (
                <button
                  key={cert}
                  type="button"
                  onClick={() => toggleCert(cert)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-xs transition-colors cursor-pointer",
                    active
                      ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-medium"
                      : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]"
                  )}
                >
                  {cert}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Brand / <TermTooltip term="OEM" /> Tie-ups (
            <TermTooltip term="MAF" label="Authorization Letter" /> Ready)
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Active <TermTooltip term="OEM" /> ties unlock S5 (OEM-Backed)
            tenders even with ₹0 standalone turnover.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ALL_OEMS.map((oem) => {
              const active = companyProfile.oemPartnerships.includes(oem);
              return (
                <button
                  key={oem}
                  type="button"
                  onClick={() => toggleOem(oem)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-xs transition-colors cursor-pointer",
                    active
                      ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-medium"
                      : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1]"
                  )}
                >
                  {oem}
                </button>
              );
            })}
            {companyProfile.oemPartnerships
              .filter((oem) => !ALL_OEMS.includes(oem))
              .map((oem) => (
                <span
                  key={oem}
                  className="inline-flex items-center gap-1 rounded-md border border-[#0F766E] bg-[#F0FDFA] px-3 py-1.5 text-xs font-medium text-[#0F766E]"
                >
                  {oem}
                  <button
                    type="button"
                    aria-label={`Remove ${oem}`}
                    onClick={() => toggleOem(oem)}
                    className="rounded-sm hover:bg-[#CCFBF1] p-0.5 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <Input
              value={customOemInput}
              onChange={(e) => setCustomOemInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomOem();
                }
              }}
              placeholder="Add OEM / brand (e.g. Check Point, Lenovo)"
              className="h-8 text-xs bg-[#F8FAFC]"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 text-xs"
              onClick={addCustomOem}
            >
              <Plus className="h-3.5 w-3.5 text-[#0F766E]" />
              Add
            </Button>
          </div>
        </Card>
      </div>

      {/* Past Work Orders */}
      <Card className="p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Past Completed Work Orders ({companyProfile.workOrders.length})
          </h3>
          <p className="text-xs text-[#64748B]">
            Add or remove work orders to test shifts between S4/S2 (Exemption) and S1 (Full Eligibility).
          </p>
        </div>

        {companyProfile.workOrders.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-3 py-2 font-medium">Project Title</th>
                  <th className="px-3 py-2 font-medium">Client</th>
                  <th className="px-3 py-2 font-medium">Domain</th>
                  <th className="px-3 py-2 font-medium text-right">Value</th>
                  <th className="px-3 py-2 font-medium text-right">Year</th>
                  <th className="px-3 py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {companyProfile.workOrders.map((wo) => (
                  <tr key={wo.id}>
                    <td className="px-3 py-2 font-medium text-[#0F172A]">
                      {wo.title}
                    </td>
                    <td className="px-3 py-2 text-[#64748B]">{wo.client}</td>
                    <td className="px-3 py-2 text-[#64748B]">{wo.domain}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[#0F172A]">
                      {formatINRFromLakhs(wo.valueLakhs)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[#64748B]">
                      {wo.completionYear}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        aria-label={`Delete ${wo.title}`}
                        onClick={() => removeWorkOrder(wo.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-[#F1F5F9]">
          <div className="sm:col-span-2 lg:col-span-2">
            <Input
              placeholder="Work Order Title (e.g. District CCTV Setup)"
              value={newWoTitle}
              onChange={(e) => setNewWoTitle(e.target.value)}
            />
          </div>
          <div>
            <Input
              placeholder="Client / Dept"
              value={newWoClient}
              onChange={(e) => setNewWoClient(e.target.value)}
            />
          </div>
          <div>
            <Select
              value={newWoDomain}
              onChange={(e) => setNewWoDomain(e.target.value as TenderDomain)}
            >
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
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">
                Value (₹ L)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="Value (₹ L)"
                title="Value in ₹ Lakhs"
                value={newWoValue}
                onChange={(e) => setNewWoValue(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium text-[#64748B] mb-0.5">
                Year
              </label>
              <Input
                type="number"
                placeholder="Year"
                value={newWoYear}
                onChange={(e) => setNewWoYear(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Button
              type="button"
              className="w-full"
              onClick={addWorkOrder}
              disabled={!newWoTitle.trim()}
            >
              <Plus className="h-4 w-4" />
              <span className="lg:hidden">Add Work Order</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Bid Synopsis Defaults & Custom Templates */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Bid Synopsis Defaults & Custom Checklist Templates
            </h3>
            <p className="text-xs text-[#64748B]">
              Default &ldquo;Prepared By&rdquo; name and reusable Excel/CSV
              checklists filled dynamically inside any tender&apos;s Bid Synopsis
              tab.
            </p>
          </div>
          <div>
            <input
              ref={templateFileRef}
              type="file"
              accept=".xlsx,.csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.currentTarget.value = "";
                if (!file) return;
                setTemplateMsg("");
                try {
                  const fields = await parseCustomTemplateFile(file);
                  if (fields.length === 0) {
                    setTemplateMsg(
                      "No fields detected. Put your list of questions/fields in column A or column B."
                    );
                    return;
                  }
                  addCustomTemplate({
                    id: `tpl-${Date.now()}`,
                    name: file.name,
                    uploadedAt: new Date().toISOString().slice(0, 10),
                    fields,
                  });
                  setTemplateMsg(
                    `Saved template "${file.name}" (${fields.length} fields).`
                  );
                } catch (err) {
                  setTemplateMsg(
                    err instanceof Error
                      ? err.message
                      : "Could not parse template."
                  );
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => templateFileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5 text-[#0F766E]" />
              Upload Custom List Template (.xlsx / .csv)
            </Button>
          </div>
        </div>

        <div className="max-w-sm">
          <label className="text-xs font-medium text-[#334155]">
            Default &ldquo;Prepared By&rdquo; (Row 56 in 58-Point Synopsis)
          </label>
          <Input
            className="mt-1"
            value={preparedBy}
            onChange={(e) => setPreparedBy(e.target.value)}
            placeholder="Founder & Bid Team"
          />
        </div>

        {templateMsg && (
          <p className="text-xs text-[#0F766E]">{templateMsg}</p>
        )}

        {customTemplates.length > 0 && (
          <div className="space-y-2">
            {customTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#0F766E]" />
                  <div className="min-w-0">
                    <div className="font-medium text-[#0F172A] truncate">
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {tpl.fields.length} fields · Uploaded {tpl.uploadedAt}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${tpl.name}`}
                  onClick={() => removeCustomTemplate(tpl.id)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Compliance Document Vault & Expiry Tracker */}
      {(() => {
        const vaultWithStatus = vaultDocuments.map((doc) => ({
          doc,
          status: computeVaultDocStatus(doc),
        }));
        const readyCount = vaultWithStatus.filter(
          (i) => i.status === "ready"
        ).length;
        const expiringCount = vaultWithStatus.filter(
          (i) => i.status === "expiring_soon"
        ).length;
        const expiredCount = vaultWithStatus.filter(
          (i) => i.status === "expired"
        ).length;
        const missingCount = vaultWithStatus.filter(
          (i) => i.status === "missing"
        ).length;

        return (
          <Card id="document-vault" className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <FolderCheck className="h-4 w-4 text-[#0F766E]" />
                  Compliance Document Vault &amp; Expiry Tracker
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Track standard Indian govt tender certificates, reference numbers, and 30-day renewal alerts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <Badge className={VAULT_STATUS_META.ready.badgeClass}>
                  Ready: {readyCount}
                </Badge>
                <Badge className={VAULT_STATUS_META.expiring_soon.badgeClass}>
                  Expiring Soon (≤30d): {expiringCount}
                </Badge>
                <Badge className={VAULT_STATUS_META.expired.badgeClass}>
                  Expired: {expiredCount}
                </Badge>
                <Badge className={VAULT_STATUS_META.missing.badgeClass}>
                  Missing: {missingCount}
                </Badge>
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2">Document</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Ref / Doc No.</th>
                    <th className="px-3 py-2">Expiry Date</th>
                    <th className="px-3 py-2">Note</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {vaultWithStatus.map(({ doc, status }) => {
                    const meta = VAULT_STATUS_META[status];
                    const isMarked =
                      doc.hasFile ||
                      doc.docNumber.trim().length > 0 ||
                      doc.issueDate.trim().length > 0;

                    let profileSyncNum = "";
                    if (
                      doc.id === "vault-dpiit" &&
                      companyProfile.dpiitRegistered &&
                      companyProfile.dpiitNumber.trim()
                    ) {
                      profileSyncNum = companyProfile.dpiitNumber.trim();
                    } else if (
                      doc.id === "vault-udyam" &&
                      companyProfile.udyamRegistered &&
                      companyProfile.udyamNumber.trim()
                    ) {
                      profileSyncNum = companyProfile.udyamNumber.trim();
                    } else if (
                      doc.id === "vault-iso-9001" &&
                      companyProfile.certifications.includes("ISO 9001")
                    ) {
                      profileSyncNum = "ISO 9001 (Profile Active)";
                    } else if (
                      doc.id === "vault-iso-27001" &&
                      companyProfile.certifications.includes("ISO 27001")
                    ) {
                      profileSyncNum = "ISO 27001 (Profile Active)";
                    }

                    return (
                      <tr key={doc.id} className="align-middle">
                        <td className="px-3 py-2 font-medium text-[#0F172A]">
                          <div>{doc.name}</div>
                          {profileSyncNum && !isMarked && (
                            <button
                              type="button"
                              onClick={() =>
                                updateVaultDocument(doc.id, {
                                  hasFile: true,
                                  docNumber: profileSyncNum,
                                  issueDate: new Date()
                                    .toISOString()
                                    .slice(0, 10),
                                })
                              }
                              className="mt-0.5 text-[10px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                            >
                              Sync from Profile ({profileSyncNum})
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[#64748B]">
                          {doc.category}
                        </td>
                        <td className="px-3 py-2">
                          <Badge className={meta.badgeClass}>
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="px-2 py-1.5">
                          <Input
                            value={doc.docNumber}
                            onChange={(e) =>
                              updateVaultDocument(doc.id, {
                                docNumber: e.target.value,
                              })
                            }
                            placeholder={profileSyncNum || "Ref / Cert No."}
                            className="h-8 w-36 text-xs bg-[#F8FAFC]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <Input
                            type="date"
                            value={doc.expiryDate}
                            onChange={(e) =>
                              updateVaultDocument(doc.id, {
                                expiryDate: e.target.value,
                              })
                            }
                            className="h-8 w-36 text-xs bg-[#F8FAFC]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <Input
                            value={doc.note}
                            onChange={(e) =>
                              updateVaultDocument(doc.id, {
                                note: e.target.value,
                              })
                            }
                            placeholder="Optional note"
                            className="h-8 w-40 text-xs bg-[#F8FAFC]"
                          />
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          {isMarked ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px]"
                              onClick={() =>
                                updateVaultDocument(doc.id, {
                                  hasFile: false,
                                  docNumber: "",
                                  issueDate: "",
                                  expiryDate: "",
                                  note: "",
                                })
                              }
                            >
                              Clear
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]"
                              onClick={() =>
                                updateVaultDocument(doc.id, {
                                  hasFile: true,
                                  issueDate: new Date()
                                    .toISOString()
                                    .slice(0, 10),
                                })
                              }
                            >
                              Mark Ready
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        );
      })()}
    </div>
  );
}
