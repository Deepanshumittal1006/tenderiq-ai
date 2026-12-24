import { Tender } from "@/types/tender";
import { cn } from "@/lib/utils";

export type TenderSourceFilter = "ALL" | "LIVE" | "SAMPLE";

export function matchesSourceFilter(
  tender: Tender,
  source: TenderSourceFilter
): boolean {
  if (source === "LIVE") return Boolean(tender.isLiveSynced);
  if (source === "SAMPLE") return !tender.isLiveSynced && !tender.isUserAnalyzed;
  return true;
}

export function SourceFilterPill({
  value,
  onChange,
  liveCount,
  sampleCount,
}: {
  value: TenderSourceFilter;
  onChange: (next: TenderSourceFilter) => void;
  liveCount: number;
  sampleCount: number;
}) {
  const options: { id: TenderSourceFilter; label: string }[] = [
    { id: "ALL", label: "All Sources" },
    { id: "LIVE", label: `Live Synced (${liveCount})` },
    { id: "SAMPLE", label: `Sample Dataset (${sampleCount})` },
  ];

  return (
    <div
      role="group"
      aria-label="Filter by tender source"
      className="inline-flex w-full max-w-full flex-nowrap overflow-x-auto items-center gap-0.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 sm:w-auto"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              "shrink-0 rounded px-2.5 py-1 text-xs transition-colors cursor-pointer whitespace-nowrap",
              active
                ? "bg-white text-[#0F766E] font-medium shadow-2xs border border-[#E2E8F0]"
                : "text-[#64748B] hover:text-[#0F172A]"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
