import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 28, className }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {/* Navy T-Stem with crisp diagonal facet */}
      <path d="M6 9 H15 L24 24 V41 H15 V17 H6 Z" fill="#0F172A" />
      {/* Deep Teal folded bridge */}
      <path d="M17.5 9 H26 L31.5 14.5 L25.5 21.5 L17.5 9 Z" fill="#0F766E" />
      {/* Vibrant Mint Teal sharp upward winning checkmark wing */}
      <path d="M24.5 23.5 L29.5 18.5 L33 21.5 L43 7 L33.5 26.5 H26.5 Z" fill="#14B8A6" />
    </svg>
  );
}

export function BrandWordmark({
  subtitle,
  compact = false,
}: {
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <div className="truncate leading-tight">
      <div
        className={cn(
          "font-semibold tracking-tight",
          compact ? "text-xs sm:text-sm" : "text-sm"
        )}
      >
        <span className="text-[#0F172A]">TenderIQ </span>
        <span className="text-[#0F766E]">AI</span>
      </div>
      {subtitle && (
        <div className="text-[10px] text-[#64748B] leading-none truncate">
          {subtitle}
        </div>
      )}
    </div>
  );
}
