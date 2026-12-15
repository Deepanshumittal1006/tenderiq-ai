"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { BookOpen, ExternalLink, X } from "lucide-react";
import { GOI_PROCUREMENT_POLICIES } from "@/data/policies";
import { formatDateIST } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";

export function PolicyKbDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/25 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex h-full w-full sm:max-w-[680px] flex-col border-l border-[#E2E8F0] bg-white shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-[#0F172A]">
                  GoI Procurement Policy Knowledge Base
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-[#64748B]">
                  Version-controlled circulars governing Startup, MSE, EMD, and
                  Make in India eligibility.
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close Policy KB"
                className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#F8FAFC]">
            {GOI_PROCUREMENT_POLICIES.map((pol) => (
              <div
                key={pol.id}
                className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[#0F172A]">
                      {pol.title}
                    </h4>
                    <div className="mt-0.5 text-xs text-[#64748B]">
                      {pol.issuingAuthority}
                    </div>
                  </div>
                  <Badge className="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]">
                    {pol.version}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-1.5 text-[11px] text-[#334155]">
                  <span>
                    Ref:{" "}
                    <strong className="font-mono text-[#0F172A]">
                      {pol.notificationNumber}
                    </strong>
                  </span>
                  <span className="tabular-nums">
                    Issued: {formatDateIST(pol.issueDate)}
                  </span>
                  <span className="tabular-nums">
                    Effective: {formatDateIST(pol.effectiveDate)}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#065F46]">
                      Applicability:{" "}
                    </span>
                    <span className="text-[#334155]">{pol.applicability}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#9A3412]">
                      Exclusions & Edge Cases:{" "}
                    </span>
                    <span className="text-[#334155]">{pol.exclusions}</span>
                  </div>
                </div>

                <div className="pt-1">
                  <a
                    href={pol.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                  >
                    Official Portal Reference
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
