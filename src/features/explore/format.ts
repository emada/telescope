// Small display helpers shared by Explore and Recommend.

/** "12 Dec 2026"; the same on server and client (UTC). */
export function formatPublished(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function filmCountLabel(count: number): string {
  return `${count} film${count === 1 ? "" : "s"}`;
}

/** "Curated by you" for the caller's own collection, otherwise the curator's name. */
export function curatorLabel(curatorName: string, isOwn: boolean): string {
  return isOwn ? "Curated by you" : `Curated by ${curatorName}`;
}

export const primaryLinkClass =
  "inline-flex h-10 items-center justify-center rounded-lg bg-[#e9b44c] px-4 font-medium text-[#1a1306] outline-none hover:bg-[#f0c266] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0e]";

export const ghostLinkClass =
  "inline-flex h-10 items-center justify-center rounded-lg border border-[#3a3a4a] px-4 text-[#ecebf2] outline-none hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60";

export const smallGhostLinkClass =
  "inline-flex h-8 items-center justify-center rounded-lg border border-[#3a3a4a] px-3 text-sm text-[#ecebf2] outline-none hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60";
