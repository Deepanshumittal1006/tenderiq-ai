"use client";

import { useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { BookA, Search, X } from "lucide-react";
import { GlossaryCategory, TENDER_GLOSSARY } from "@/data/glossary";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const CATEGORIES: ("All" | GlossaryCategory)[] = [
  "All",
  "Deposits & Money",
  "Bid Documents",
  "Eligibility & Policy",
  "Execution & Penalties",
  "Portals & Compliance",
];

export function GlossaryModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | GlossaryCategory>("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TENDER_GLOSSARY.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.shortForm.toLowerCase().includes(q) ||
        item.fullForm.toLowerCase().includes(q) ||
        item.simpleExplanation.toLowerCase().includes(q) ||
        (item.aliases ?? []).some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/25 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[88vh] w-[calc(100vw-24px)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-[#E2E8F0] bg-white shadow-xl focus:outline-none">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]">
                <BookA className="h-4 w-4" />
              </div>
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-[#0F172A]">
                  Govt Tender Glossary & Short Forms ({TENDER_GLOSSARY.length})
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-[#64748B]">
                  Plain-English guide to Indian government tender acronyms. Hover
                  or tap any dotted-underlined term anywhere in the app for a
                  quick definition.
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close Glossary"
                className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </DialogPrimitive.Close>
          </div>

          {/* Search & Category Filter */}
          <div className="space-y-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#94A3B8]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search short forms like EMD, PBG, MAF, BOQ, QCBS, STQC..."
                className="pl-8 h-9 text-xs bg-white"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                      active
                        ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]"
                        : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                    )}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto px-5 py-4 bg-[#F8FAFC]/50">
            {filtered.length === 0 ? (
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#0F172A]">
                  No matching tender terms found
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Try another acronym or switch the category filter to All.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filtered.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge className="border-[#99F6E4] bg-[#F0FDFA] font-mono text-[11px] font-semibold text-[#0F766E]">
                        {entry.shortForm}
                      </Badge>
                      <span className="text-[10px] text-[#94A3B8]">
                        {entry.category}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#0F172A]">
                      {entry.fullForm}
                    </div>
                    <p className="text-xs leading-relaxed text-[#475569]">
                      {entry.simpleExplanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
