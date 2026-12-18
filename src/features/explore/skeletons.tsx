// Placeholders while Explore loads (the session and the query run per request).
import { Skeleton } from "@/components/ui/skeleton";

export function ExploreListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading collections" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-4">
          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((j) => (
              <Skeleton key={j} className="aspect-[2/3] w-full bg-[#1c1c25]" />
            ))}
          </div>
          <Skeleton className="h-3 w-1/2 bg-[#1c1c25]" />
          <Skeleton className="h-6 w-3/4 bg-[#1c1c25]" />
          <Skeleton className="h-12 w-full bg-[#1c1c25]" />
        </div>
      ))}
    </div>
  );
}

export function CollectionDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the collection" className="mx-auto flex w-full max-w-[860px] flex-col gap-4">
      <Skeleton className="h-3 w-1/3 bg-[#1c1c25]" />
      <Skeleton className="h-10 w-2/3 bg-[#1c1c25]" />
      <Skeleton className="h-16 w-full bg-[#1c1c25]" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-40 w-full rounded-[10px] bg-[#14141b]" />
      ))}
    </div>
  );
}
