import { Card } from "@/components/ui/card";

export function FeedLoadingSkeleton() {
  return (
    <div className="space-y-2.5" aria-label="Loading live portal tenders">
      {[0, 1].map((idx) => (
        <Card key={idx} className="p-4 animate-pulse">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-5 w-14 rounded bg-[#F1F5F9]" />
              <div className="h-4 w-32 rounded bg-[#F1F5F9]" />
            </div>
            <div className="h-5 w-28 rounded bg-[#F1F5F9]" />
          </div>
          <div className="mt-3 h-4 w-3/4 rounded bg-[#F1F5F9]" />
          <div className="mt-2 h-3 w-1/2 rounded bg-[#F1F5F9]" />
        </Card>
      ))}
    </div>
  );
}
