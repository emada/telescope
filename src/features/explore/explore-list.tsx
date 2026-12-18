// The Explore grid: one card per published collection, newest first (R10).
import Link from "next/link";
import { FilmStrip } from "@/components/film";
import { discoverHref, exploreHref } from "@/lib/contracts";
import { curatorLabel, filmCountLabel, formatPublished, primaryLinkClass } from "./format";
import type { PublishedCollection } from "./queries";

export function ExploreList({
  collections,
  viewerId,
}: {
  collections: readonly PublishedCollection[];
  viewerId?: string | null;
}) {
  if (collections.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[10px] border border-dashed border-[#2a2a36] px-6 py-12 text-center">
        <p className="text-[#9b99ad]">Nothing published yet.</p>
        <Link href={discoverHref()} className={primaryLinkClass}>
          Discover films
        </Link>
      </div>
    );
  }

  return (
    <ul aria-label="Published collections" className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {collections.map((collection) => (
        <li key={collection.id} className="min-w-0">
          <ExploreCard collection={collection} isOwn={viewerId === collection.curatorId} />
        </li>
      ))}
    </ul>
  );
}

function ExploreCard({ collection, isOwn }: { collection: PublishedCollection; isOwn: boolean }) {
  const published = formatPublished(collection.publishedAt);
  return (
    <Link
      href={exploreHref(collection.id)}
      data-slot="explore-card"
      data-collection-id={collection.id}
      className="group flex h-full min-w-0 flex-col gap-3 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-4 outline-none transition-colors hover:border-[#3a3a4a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
    >
      <FilmStrip films={collection.films.map((entry) => entry.film)} max={5} label={`Films in ${collection.title}`} />
      <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">
        {curatorLabel(collection.curatorName, isOwn)}
        {published ? ` · ${published}` : ""}
      </p>
      <h2 className="font-serif text-[22px] leading-tight font-normal [overflow-wrap:anywhere] text-[#ecebf2] group-hover:text-white">
        {collection.title}
      </h2>
      {collection.introduction ? (
        <p className="line-clamp-3 text-sm [overflow-wrap:anywhere] text-[#d8d6e2]">{collection.introduction}</p>
      ) : null}
      <p className="mt-auto text-sm text-[#9b99ad]">{filmCountLabel(collection.filmCount)}</p>
    </Link>
  );
}
