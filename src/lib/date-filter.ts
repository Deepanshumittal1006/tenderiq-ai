import { Tender } from "@/types/tender";

export type DateFieldTarget = "publishedDate" | "deadlineDate";

export type DatePreset =
  | "ALL"
  | "PUBLISHED_TODAY"
  | "LAST_7_DAYS"
  | "CLOSING_7_DAYS"
  | "THIS_MONTH"
  | "CUSTOM";

export interface DateFilterState {
  field: DateFieldTarget;
  preset: DatePreset;
  fromDate: string;
  toDate: string;
}

export const INITIAL_DATE_FILTER: DateFilterState = {
  field: "publishedDate",
  preset: "ALL",
  fromDate: "",
  toDate: "",
};

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysIso(baseIso: string, deltaDays: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function resolvePresetBounds(
  preset: DatePreset,
  todayIso?: string
): { fieldOverride?: DateFieldTarget; fromDate: string; toDate: string } {
  const anchor = todayIso ?? getLocalTodayIso();
  switch (preset) {
    case "PUBLISHED_TODAY":
      return {
        fieldOverride: "publishedDate",
        fromDate: anchor,
        toDate: anchor,
      };
    case "LAST_7_DAYS":
      return {
        fieldOverride: "publishedDate",
        fromDate: addDaysIso(anchor, -7),
        toDate: anchor,
      };
    case "CLOSING_7_DAYS":
      return {
        fieldOverride: "deadlineDate",
        fromDate: anchor,
        toDate: addDaysIso(anchor, 7),
      };
    case "THIS_MONTH": {
      const prefix = anchor.slice(0, 7); // YYYY-MM
      return {
        fromDate: `${prefix}-01`,
        toDate: `${prefix}-31`,
      };
    }
    case "ALL":
    case "CUSTOM":
    default:
      return { fromDate: "", toDate: "" };
  }
}

export function matchesDateFilter(
  tender: Tender,
  filter: DateFilterState,
  todayIso?: string
): boolean {
  if (filter.preset === "ALL" && !filter.fromDate && !filter.toDate) {
    return true;
  }

  let effectiveField = filter.field;
  let from = filter.fromDate;
  let to = filter.toDate;

  if (filter.preset !== "CUSTOM" && filter.preset !== "ALL") {
    const resolved = resolvePresetBounds(filter.preset, todayIso);
    if (resolved.fieldOverride) effectiveField = resolved.fieldOverride;
    from = resolved.fromDate;
    to = resolved.toDate;
  }

  const targetDate = tender[effectiveField];
  if (!targetDate) return false;
  if (from && targetDate < from) return false;
  if (to && targetDate > to) return false;
  return true;
}
