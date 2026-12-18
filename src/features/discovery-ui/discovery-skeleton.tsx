// What a stored discovery or the discoveries list shows while it loads.
import { Skeleton } from "@/components/ui/skeleton";

export function DiscoverySkeleton({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex w-full min-w-0 flex-col gap-4">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className="grid grid-cols-[92px_minmax(0,1fr)] gap-3.5 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-3.5 md:grid-cols-[132px_minmax(0,1fr)] md:gap-5 md:p-5"
        >
          <Skeleton className="aspect-[2/3] w-full bg-[#1c1c25]" />
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-5 w-3/5 bg-[#1c1c25]" />
            <Skeleton className="h-3.5 w-2/5 bg-[#1c1c25]" />
            <Skeleton className="h-3.5 w-full bg-[#1c1c25]" />
          </div>
        </div>
      ))}
    </div>
  );
}
