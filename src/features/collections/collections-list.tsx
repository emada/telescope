// The member's own collections: private or published, most recent first (R7, R9).
import Link from "next/link";
import { FilmStrip } from "@/components/film";
import { collectionHref, discoverHref } from "@/lib/contracts";
import type { CollectionSummary } from "./repository";
import { EmptyState, StatusChip, filmCount } from "./ui";

export function CollectionsList({ collections }: { collections: readonly CollectionSummary[] }) {
  if (collections.length === 0) {
    return (
      <EmptyState action={{ href: discoverHref(), label: "Discover films" }}>
        No collections yet. Select films in a discovery and choose &ldquo;Add to collection&rdquo;.
      </EmptyState>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Your collections">
      {collections.map((collection) => (
        <li key={collection.id} className="min-w-0">
          <Link
            href={collectionHref(collection.id)}
            className="flex h-full min-w-0 flex-col gap-3 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-4 outline-none transition-colors hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
          >
            {collection.films.length > 0 ? (
              <FilmStrip films={collection.films} label={`Films in ${collection.title}`} />
            ) : null}
            <div className="flex min-w-0 items-start justify-between gap-3">
              <h2 className="min-w-0 font-serif text-[19px] leading-tight [overflow-wrap:anywhere] text-[#ecebf2]">
                {collection.title}
              </h2>
              <StatusChip isPublic={collection.isPublic} />
            </div>
            {collection.introduction ? (
              <p className="line-clamp-3 text-sm [overflow-wrap:anywhere] text-[#cfcddb]">{collection.introduction}</p>
            ) : null}
            <p className="mt-auto text-sm text-[#9b99ad]">{filmCount(collection.films.length)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
