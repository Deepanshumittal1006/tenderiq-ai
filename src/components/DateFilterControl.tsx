"use client";

import { Calendar } from "lucide-react";
import {
  DateFieldTarget,
  DateFilterState,
  DatePreset,
  resolvePresetBounds,
} from "@/lib/date-filter";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function DateFilterControl({
  value,
  onChange,
}: {
  value: DateFilterState;
  onChange: (next: DateFilterState) => void;
}) {
  const handlePresetChange = (preset: DatePreset) => {
    if (preset === "ALL") {
      onChange({ ...value, preset: "ALL", fromDate: "", toDate: "" });
      return;
    }
    if (preset === "CUSTOM") {
      onChange({ ...value, preset: "CUSTOM" });
      return;
    }
    const resolved = resolvePresetBounds(preset);
    onChange({
      field: resolved.fieldOverride ?? value.field,
      preset,
      fromDate: resolved.fromDate,
      toDate: resolved.toDate,
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 max-w-full">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
        <Calendar className="h-3.5 w-3.5 text-[#0F766E]" />
        <span>Date:</span>
      </div>

      <div className="w-full sm:w-36">
        <Select
          aria-label="Date field target"
          className="h-8 text-xs bg-white"
          value={value.field}
          onChange={(e) =>
            onChange({
              ...value,
              field: e.target.value as DateFieldTarget,
              preset:
                value.preset === "PUBLISHED_TODAY" ||
                value.preset === "LAST_7_DAYS" ||
                value.preset === "CLOSING_7_DAYS"
                  ? "CUSTOM"
                  : value.preset,
            })
          }
        >
          <option value="publishedDate">Published Date</option>
          <option value="deadlineDate">Submission Deadline</option>
        </Select>
      </div>

      <div className="w-full sm:w-44">
        <Select
          aria-label="Date quick preset"
          className="h-8 text-xs bg-white"
          value={value.preset}
          onChange={(e) => handlePresetChange(e.target.value as DatePreset)}
        >
          <option value="ALL">All Dates</option>
          <option value="PUBLISHED_TODAY">Published Today</option>
          <option value="LAST_7_DAYS">Last 7 Days</option>
          <option value="CLOSING_7_DAYS">Closing Within 7 Days</option>
          <option value="THIS_MONTH">This Month</option>
          <option value="CUSTOM">Custom Range</option>
        </Select>
      </div>

      <div className="flex w-full sm:w-auto items-center gap-1.5">
        <Input
          type="date"
          aria-label="From date"
          className="h-8 flex-1 min-w-0 sm:w-[132px] sm:flex-none text-xs bg-white tabular-nums"
          value={value.fromDate}
          onChange={(e) =>
            onChange({
              ...value,
              preset: "CUSTOM",
              fromDate: e.target.value,
            })
          }
        />
        <span className="text-xs text-[#94A3B8]">–</span>
        <Input
          type="date"
          aria-label="To date"
          className="h-8 flex-1 min-w-0 sm:w-[132px] sm:flex-none text-xs bg-white tabular-nums"
          value={value.toDate}
          onChange={(e) =>
            onChange({
              ...value,
              preset: "CUSTOM",
              toDate: e.target.value,
            })
          }
        />
      </div>
    </div>
  );
}
