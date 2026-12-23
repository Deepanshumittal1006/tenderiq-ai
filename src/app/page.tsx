import { Suspense } from "react";
import { TenderProvider } from "@/context/TenderContext";
import { AppShell } from "@/components/AppShell";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
          Loading TenderIQ AI workspace...
        </div>
      }
    >
      <TenderProvider>
        <AppShell />
      </TenderProvider>
    </Suspense>
  );
}
