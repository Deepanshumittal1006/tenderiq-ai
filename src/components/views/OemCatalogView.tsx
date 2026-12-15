"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Globe,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { useTenderContext } from "@/context/TenderContext";
import { OEM_PRESETS } from "@/data/oem-presets";
import {
  OemCategory,
  OemCertification,
  OemProduct,
  OemProfile,
} from "@/types/oem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TermTooltip } from "@/components/ui/TermTooltip";
import { cn } from "@/lib/utils";

const OEM_CATEGORIES: OemCategory[] = [
  "Cybersecurity/NGFW",
  "CCTV & Surveillance",
  "Networking Switches",
  "Servers & Storage",
  "IT Infra & Endpoints",
  "Cloud/SIEM",
];

const OEM_CERTS: OemCertification[] = [
  "STQC",
  "ISO 9001",
  "ISO 27001",
  "TEC/MTCTE",
];

export function OemCatalogView() {
  const { oemProfile, updateOemProfile, mergeImportedOemData } =
    useTenderContext();

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [websiteInput, setWebsiteInput] = useState(oemProfile.websiteUrl);
  const [importingWeb, setImportingWeb] = useState(false);
  const [importingPdf, setImportingPdf] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  const [importError, setImportError] = useState("");

  // Manual add product state
  const [newModel, setNewModel] = useState("");
  const [newCategory, setNewCategory] = useState<OemCategory>(
    "CCTV & Surveillance"
  );
  const [newSpecs, setNewSpecs] = useState("");
  const [newMiiPct, setNewMiiPct] = useState("60");
  const [newWarranty, setNewWarranty] = useState("3");

  const patchProfile = (partial: Partial<OemProfile>) => {
    updateOemProfile({ ...oemProfile, ...partial });
  };

  const toggleCert = (cert: OemCertification) => {
    const exists = oemProfile.certifications.includes(cert);
    patchProfile({
      certifications: exists
        ? oemProfile.certifications.filter((c) => c !== cert)
        : [...oemProfile.certifications, cert],
    });
  };

  const handleImportWebsite = async () => {
    const url = websiteInput.trim();
    if (!url) return;
    setImportError("");
    setImportStatus("");
    setImportingWeb(true);

    try {
      const res = await fetch("/api/oem/import-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json()) as {
        legalName?: string | null;
        headquarters?: string | null;
        certifications?: OemCertification[];
        products?: OemProduct[];
        sourceUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.products) {
        throw new Error(data.error || `Website import failed (${res.status}).`);
      }

      mergeImportedOemData({
        legalName: data.legalName,
        headquarters: data.headquarters,
        websiteUrl: data.sourceUrl || url,
        certifications: data.certifications,
        products: data.products,
      });
      setImportStatus(
        `Imported ${data.products.length} product(s) from ${data.sourceUrl || url}.`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to import OEM website."
      );
    } finally {
      setImportingWeb(false);
    }
  };

  const handleImportDatasheet = async (file: File | undefined | null) => {
    if (!file) return;
    setImportError("");
    setImportStatus("");
    setImportingPdf(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/oem/import-datasheet", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        fileName?: string;
        certifications?: OemCertification[];
        products?: OemProduct[];
        error?: string;
      };
      if (!res.ok || !data.products) {
        throw new Error(
          data.error || `Datasheet import failed (${res.status}).`
        );
      }
      mergeImportedOemData({
        certifications: data.certifications,
        products: data.products,
      });
      setImportStatus(
        `Extracted ${data.products.length} product(s) from datasheet "${data.fileName || file.name}".`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to parse datasheet PDF."
      );
    } finally {
      setImportingPdf(false);
    }
  };

  const handleAddProduct = () => {
    if (!newModel.trim()) return;
    const prod: OemProduct = {
      id: `prod-man-${Date.now()}`,
      modelName: newModel.trim(),
      category: newCategory,
      keySpecs: newSpecs
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      miiLocalContentPct: Math.max(
        0,
        Math.min(100, Number(newMiiPct) || 0)
      ),
      warrantyYears: Math.max(1, Math.min(10, Number(newWarranty) || 3)),
      source: "preset",
    };
    patchProfile({ products: [prod, ...oemProfile.products] });
    setNewModel("");
    setNewSpecs("");
  };

  const removeProduct = (id: string) => {
    patchProfile({
      products: oemProfile.products.filter((p) => p.id !== id),
    });
  };

  return (
    <div className="space-y-5">
      {/* Preset Switcher */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
              OEM Catalog & Spec-Matcher Synced (Saved in localStorage)
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Switch between 3 OEM demo presets or link your live OEM website &
              product datasheets below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {OEM_PRESETS.map((preset) => (
              <Button
                key={preset.key}
                variant={
                  oemProfile.id === preset.profile.id ? "default" : "outline"
                }
                size="sm"
                onClick={() => {
                  updateOemProfile(preset.profile);
                  setWebsiteInput(preset.profile.websiteUrl);
                }}
                title={preset.description}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Website & Datasheet Importers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#0F766E]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Link OEM Website (AI Product Scraper)
            </h3>
          </div>
          <p className="text-xs text-[#64748B]">
            Enter a public HTTPS product page URL. Protected by strict SSRF
            domain/IP checks, 2 MB limit, and Gemini structured extraction.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="https://your-oem-website.in/products"
              value={websiteInput}
              onChange={(e) => setWebsiteInput(e.target.value)}
            />
            <Button
              disabled={importingWeb || !websiteInput.trim()}
              onClick={handleImportWebsite}
              className="shrink-0"
            >
              {importingWeb ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Importing...
                </>
              ) : (
                "Import Products"
              )}
            </Button>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileUp className="h-4 w-4 text-[#0F766E]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Upload Product Datasheet PDF
            </h3>
          </div>
          <p className="text-xs text-[#64748B]">
            Upload any hardware/cybersecurity datasheet PDF (up to 15 MB,{" "}
            <code className="font-mono">%PDF-</code> verified) to extract models,
            specs & certifications into your catalog.
          </p>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                void handleImportDatasheet(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
            <Button
              variant="outline"
              disabled={importingPdf}
              onClick={() => fileRef.current?.click()}
            >
              {importingPdf ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Parsing Datasheet...
                </>
              ) : (
                <>
                  <FileUp className="h-3.5 w-3.5 text-[#0F766E]" />
                  Choose Datasheet PDF
                </>
              )}
            </Button>
          </div>
        </Card>
      </div>

      {importStatus && (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs text-[#065F46]">
          {importStatus}
        </div>
      )}
      {importError && (
        <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{importError}</span>
        </div>
      )}

      {/* OEM Legal Profile */}
      <Card className="p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F172A]">
          <TermTooltip term="OEM" /> Corporate &amp; Compliance Profile
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-medium text-[#334155]">
              OEM Legal Name
            </label>
            <Input
              className="mt-1"
              value={oemProfile.legalName}
              onChange={(e) => patchProfile({ legalName: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#334155]">
              Website URL
            </label>
            <Input
              className="mt-1"
              value={oemProfile.websiteUrl}
              onChange={(e) => patchProfile({ websiteUrl: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#334155]">
              Headquarters
            </label>
            <Input
              className="mt-1"
              value={oemProfile.headquarters}
              onChange={(e) => patchProfile({ headquarters: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#334155]">
              <TermTooltip term="MII" /> Supplier Class
            </label>
            <Select
              className="mt-1"
              value={oemProfile.miiClass}
              onChange={(e) =>
                patchProfile({
                  miiClass: e.target.value as OemProfile["miiClass"],
                })
              }
            >
              <option value="Class-I">Class-I (≥50% Local)</option>
              <option value="Class-II">Class-II (20–50%)</option>
              <option value="Non-Local">Non-Local (&lt;20%)</option>
            </Select>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#334155]">
            <TermTooltip term="OEM" /> Product &amp; Quality Certifications (
            <TermTooltip term="STQC" />, <TermTooltip term="TEC/MTCTE" />)
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {OEM_CERTS.map((cert) => {
              const active = oemProfile.certifications.includes(cert);
              return (
                <button
                  key={cert}
                  type="button"
                  onClick={() => toggleCert(cert)}
                  className={cn(
                    "rounded-md border px-3 py-1 text-xs transition-colors cursor-pointer",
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
        </div>
      </Card>

      {/* Product Catalog */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              OEM Product Catalog ({oemProfile.products.length} Models)
            </h3>
            <p className="text-xs text-[#64748B]">
              Every <TermTooltip term="BOQ" /> line across Govt tenders is
              matched against these models and technical specs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {oemProfile.products.map((prod) => (
            <div
              key={prod.id}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/60 p-3.5 flex flex-col justify-between space-y-2.5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#0F172A]">
                      {prod.modelName}
                    </div>
                    <Badge className="mt-1 bg-white text-[#334155] border-[#E2E8F0] text-[10px]">
                      {prod.category}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${prod.modelName}`}
                    onClick={() => removeProduct(prod.id)}
                    className="rounded p-1 text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {prod.keySpecs.map((sp, i) => (
                    <span
                      key={i}
                      className="rounded bg-white border border-[#E2E8F0] px-1.5 py-0.5 text-[11px] text-[#334155]"
                    >
                      {sp}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-[11px] text-[#64748B] tabular-nums">
                <span>MII: {prod.miiLocalContentPct}%</span>
                <span>Warranty: {prod.warrantyYears} Yrs</span>
              </div>
            </div>
          ))}
        </div>

        {/* Manual Add Product Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-3 border-t border-[#F1F5F9]">
          <div className="sm:col-span-2 lg:col-span-2">
            <Input
              placeholder="Model Name (e.g. VV-NVR-64CH)"
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
            />
          </div>
          <div>
            <Select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as OemCategory)}
            >
              {OEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Input
              placeholder="Key specs (comma-separated)"
              value={newSpecs}
              onChange={(e) => setNewSpecs(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min={0}
              max={100}
              title="MII Local Content %"
              placeholder="MII%"
              value={newMiiPct}
              onChange={(e) => setNewMiiPct(e.target.value)}
            />
            <Input
              type="number"
              min={1}
              max={10}
              title="Warranty Years"
              placeholder="Yrs"
              value={newWarranty}
              onChange={(e) => setNewWarranty(e.target.value)}
            />
          </div>
          <div>
            <Button
              type="button"
              className="w-full"
              disabled={!newModel.trim()}
              onClick={handleAddProduct}
            >
              <Plus className="h-4 w-4" />
              <span className="lg:hidden">Add Product</span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
