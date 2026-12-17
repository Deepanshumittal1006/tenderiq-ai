import { BidPipelineStatus } from "@/types/tender";

export const BID_PIPELINE_STATUSES: BidPipelineStatus[] = [
  "new",
  "shortlisted",
  "waiting_oem",
  "go",
  "submitted",
  "won",
  "lost",
  "skipped",
];

export const ACTIVE_PIPELINE_STATUSES: Exclude<BidPipelineStatus, "new">[] = [
  "shortlisted",
  "waiting_oem",
  "go",
  "submitted",
  "won",
  "lost",
  "skipped",
];

export const BID_PIPELINE_META: Record<
  BidPipelineStatus,
  {
    label: string;
    cardLabel: string;
    badgeClass: string;
  }
> = {
  new: {
    label: "New",
    cardLabel: "New",
    badgeClass: "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]",
  },
  shortlisted: {
    label: "Shortlisted",
    cardLabel: "Shortlisted",
    badgeClass: "border-[#BAE6FD] bg-[#F0F9FF] text-[#075985]",
  },
  waiting_oem: {
    label: "Waiting on OEM/MAF",
    cardLabel: "Waiting OEM/MAF",
    badgeClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  },
  go: {
    label: "Go (Bidding)",
    cardLabel: "GO · Bidding",
    badgeClass: "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]",
  },
  submitted: {
    label: "Submitted",
    cardLabel: "Submitted",
    badgeClass: "border-[#DDD6FE] bg-[#F5F3FF] text-[#5B21B6]",
  },
  won: {
    label: "Won",
    cardLabel: "Won",
    badgeClass: "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]",
  },
  lost: {
    label: "Lost",
    cardLabel: "Lost",
    badgeClass: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  },
  skipped: {
    label: "Skipped",
    cardLabel: "Skipped",
    badgeClass: "border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]",
  },
};
