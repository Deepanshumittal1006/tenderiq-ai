"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lookupGlossaryTerm } from "@/data/glossary";
import { cn } from "@/lib/utils";

interface TermTooltipProps {
  term: string;
  label?: string;
  className?: string;
}

export function TermTooltip({ term, label, className }: TermTooltipProps) {
  const entry = lookupGlossaryTerm(term);
  const displayLabel = label ?? term;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placeAbove: boolean;
  }>({ top: 0, left: 0, placeAbove: false });

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const cardWidth = Math.min(288, window.innerWidth - 24);
    const estHeight = 128;

    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < estHeight + 16 && rect.top > estHeight + 16;

    const rawLeft = rect.left + rect.width / 2 - cardWidth / 2;
    const left = Math.max(
      12,
      Math.min(rawLeft, window.innerWidth - cardWidth - 12)
    );
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;

    setCoords({ top, left, placeAbove });
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openPopover = () => {
    clearCloseTimer();
    updatePosition();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 120);
  };

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  if (!entry) {
    return <span className={className}>{displayLabel}</span>;
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        onMouseEnter={openPopover}
        onMouseLeave={scheduleClose}
        onFocus={openPopover}
        onBlur={scheduleClose}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            openPopover();
          }
        }}
        className={cn(
          "inline border-b border-dotted border-[#94A3B8] hover:border-[#0F766E] hover:text-[#0F766E] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0F766E] rounded-[2px] transition-colors cursor-help text-left font-inherit",
          className
        )}
      >
        {displayLabel}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: "min(288px, calc(100vw - 24px))",
              transform: coords.placeAbove ? "translateY(-100%)" : "none",
            }}
            className="z-[90] rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-lg text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded border border-[#99F6E4] bg-[#F0FDFA] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E]">
                {entry.shortForm}
              </span>
              <span className="text-[10px] text-[#94A3B8]">
                {entry.category}
              </span>
            </div>
            <div className="mt-1.5 text-xs font-semibold text-[#0F172A] leading-snug">
              {entry.fullForm}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
              {entry.simpleExplanation}
            </p>
          </div>,
          document.body
        )}
    </>
  );
}
