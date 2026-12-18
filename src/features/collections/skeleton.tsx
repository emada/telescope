// Placeholders while a collection screen loads.
export function CollectionsSkeleton({ variant = "grid" }: { variant?: "grid" | "editor" }) {
  if (variant === "editor") {
    return (
      <div aria-hidden className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <div className="h-10 w-2/3 animate-pulse rounded-lg bg-[#1c1c25]" />
          <div className="h-44 animate-pulse rounded-[10px] bg-[#14141b]" />
          <div className="h-44 animate-pulse rounded-[10px] bg-[#14141b]" />
        </div>
        <div className="h-64 animate-pulse rounded-[10px] bg-[#14141b]" />
      </div>
    );
  }
  return (
    <div aria-hidden className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-64 animate-pulse rounded-[10px] bg-[#14141b]" />
      ))}
    </div>
  );
}
