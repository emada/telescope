// The member's saved discoveries (R6): each conversation as a card with its
// first request, the latest refinement, counts and a strip of its films.
import Link from "next/link";
import { FilmStrip } from "@/components/film";
import { discoverHref } from "@/lib/contracts";
import type { DiscoverySummary } from "./queries";

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function DiscoveriesList({ discoveries }: { discoveries: readonly DiscoverySummary[] }) {
  if (discoveries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[10px] border border-dashed border-[#3a3a4a] px-4 py-12 text-center text-[#9b99ad]">
        <p>No discoveries yet. Your conversations appear here as soon as you ask.</p>
        <Link
          href={discoverHref()}
          className="inline-flex h-10 items-center rounded-lg bg-[#e9b44c] px-4 font-medium text-[#1a1306] no-underline outline-none hover:bg-[#f0c266] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
        >
          Start a discovery
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-label="Your discoveries">
      {discoveries.map((d) => (
        <li key={d.id} className="min-w-0">
          <Link
            href={discoverHref(d.id)}
            data-slot="discovery-card"
            className="grid min-w-0 grid-cols-1 items-center gap-4 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-4 text-inherit no-underline outline-none transition-colors hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)]"
          >
            <div className="flex min-w-0 flex-col gap-2">
              <p className="text-xs tracking-[0.1em] text-[#9b99ad] uppercase">
                {[formatDate(d.createdAt), plural(d.requestCount, "request"), plural(d.filmCount, "film")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h2 className="font-serif text-[19px] leading-tight font-normal [overflow-wrap:anywhere] text-[#ecebf2]">
                {truncate(d.title, 110)}
              </h2>
              {d.latestRequest ? (
                <p className="text-[13px] [overflow-wrap:anywhere] text-[#9b99ad]">
                  Latest: {truncate(d.latestRequest, 90)}
                </p>
              ) : null}
            </div>
            {d.films.length > 0 ? (
              <FilmStrip films={d.films} label={`Films in this discovery`} />
            ) : (
              <span className="text-[13px] text-[#6e6c80]">No films yet</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
