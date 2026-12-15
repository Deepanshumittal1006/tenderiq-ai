import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A]",
        className
      )}
      {...props}
    />
  );
}
