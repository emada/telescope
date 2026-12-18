// One published collection: curator, introduction, its films with the
// curator's notes, and "Recommend this collection" (R10, R11).
import Link from "next/link";
import { FilmCard } from "@/components/film";
import { collectionHref, exploreHref, recommendHref } from "@/lib/contracts";
import {
  curatorLabel,
  filmCountLabel,
  formatPublished,
  ghostLinkClass,
  primaryLinkClass,
  smallGhostLinkClass,
} from "./format";
import type { PublishedCollection } from "./queries";

export function CollectionDetail({
  collection,
  viewerId,
}: {
  collection: PublishedCollection;
  viewerId?: string | null;
}) {
  const isOwn = viewerId === collection.curatorId;
  const published = formatPublished(collection.publishedAt);
  const eyebrow = [
    curatorLabel(collection.curatorName, isOwn),
    published ? `published ${published}` : "",
    filmCountLabel(collection.filmCount),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="mx-auto flex w-full max-w-[860px] min-w-0 flex-col gap-7">
      <header className="flex min-w-0 flex-col gap-3">
        <Link href={exploreHref()} className="self-start text-sm text-[#9b99ad] hover:text-[#ecebf2]">
          ← Explore
        </Link>
        <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">{eyebrow}</p>
        <h1 className="font-serif text-[clamp(26px,4vw,40px)] leading-[1.15] font-normal [overflow-wrap:anywhere] text-[#ecebf2]">
          {collection.title}
        </h1>
        {collection.introduction ? (
          <p className="max-w-[680px] text-[17px] [overflow-wrap:anywhere] whitespace-pre-line text-[#9b99ad]">
            {collection.introduction}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={recommendHref("collection", collection.id)} className={primaryLinkClass}>
            Recommend this collection
          </Link>
          {isOwn ? (
            <Link href={collectionHref(collection.id)} className={ghostLinkClass}>
              Edit
            </Link>
          ) : null}
        </div>
      </header>

      {collection.films.length === 0 ? (
        <p className="text-[#9b99ad]">This collection has no films yet.</p>
      ) : (
        <ol aria-label="Films" className="flex min-w-0 flex-col gap-4">
          {collection.films.map(({ film, note }) => (
            <li key={film.id} className="min-w-0">
              <FilmCard
                film={film}
                headingLevel={2}
                explanation={note ? <span className="whitespace-pre-line">{note}</span> : undefined}
                explanationLabel={note ? "Curator's note" : undefined}
                actions={
                  <Link href={recommendHref("film", film.id)} className={smallGhostLinkClass}>
                    Recommend
                  </Link>
                }
              />
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
