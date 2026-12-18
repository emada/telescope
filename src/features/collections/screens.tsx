// Server components behind the /collections pages. Each reads the session
// (so it renders per request, inside the page's Suspense boundary) and loads
// data as the signed-in member.
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { PageHeader } from "@/components/shell";
import { requireSessionUser } from "@/features/auth/session";
import { discoverHref, discoveriesHref, exploreHref, parseAddToCollectionParams } from "@/lib/contracts";
import { createClient } from "@/lib/db/server";
import { AddToCollectionForm } from "./add-form";
import { CollectionsList } from "./collections-list";
import { AllCollectionsLink, CollectionEditor } from "./editor";
import {
  getFilmCards,
  getOwnCollection,
  getPickExplanations,
  isPublicCollection,
  listCollectionChoices,
  listOwnCollections,
} from "./repository";
import { MAX_FILMS_PER_ADD, isCollectionId, isFilmId } from "./schemas";
import { EmptyState, filmCount, ghostButtonClass } from "./ui";

type SearchParams = Record<string, string | string[] | undefined>;

export async function OwnCollectionsScreen() {
  // The session belongs to the request: never prerender past this point.
  await connection();
  const user = await requireSessionUser();
  const db = await createClient();
  const collections = await listOwnCollections(db, user.id);
  return <CollectionsList collections={collections} />;
}

export async function AddToCollectionScreen({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // The session belongs to the request: never prerender past this point.
  await connection();
  const user = await requireSessionUser();
  const { filmIds: requested, conversationId } = parseAddToCollectionParams(await searchParams);
  const filmIds = requested.filter(isFilmId).slice(0, MAX_FILMS_PER_ADD);

  const db = await createClient();
  const [films, explanations, choices] = await Promise.all([
    getFilmCards(db, filmIds),
    getPickExplanations(db, conversationId, filmIds),
    listCollectionChoices(db, user.id),
  ]);

  if (films.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Add to collection" title="No films selected" />
        <EmptyState action={{ href: discoveriesHref(), label: "Your discoveries" }}>
          Pick films in a discovery first, then choose &ldquo;Add to collection&rdquo;.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Add to collection"
        title={`Save ${filmCount(films.length)}`}
        lead="Each note starts from TeleScope's explanation. Make it yours."
        actions={
          conversationId ? (
            <Link href={discoverHref(conversationId)} className={ghostButtonClass}>
              Back to discovery
            </Link>
          ) : null
        }
      />
      <AddToCollectionForm
        films={films.map((film) => ({ film, note: explanations[film.id] ?? "" }))}
        choices={choices}
      />
    </>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The confirmation after films were added, from the redirect's query. */
export function addedNotice(params: SearchParams): string | undefined {
  const added = Number.parseInt(first(params.added) ?? "", 10);
  if (!Number.isFinite(added) || added < 0) return undefined;
  const skipped = Number.parseInt(first(params.skipped) ?? "0", 10);
  const parts = [`Saved ${filmCount(added)} to this collection.`];
  if (Number.isFinite(skipped) && skipped > 0) parts.push(`${skipped} already there.`);
  return parts.join(" ");
}

export async function CollectionEditorScreen({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  // The session belongs to the request: never prerender past this point.
  await connection();
  const user = await requireSessionUser();
  const { id } = await params;
  if (!isCollectionId(id)) notFound();

  const db = await createClient();
  const collection = await getOwnCollection(db, user.id, id);
  if (!collection) {
    // Another member's published collection is read in Explore; a private one does not exist (R8).
    if (await isPublicCollection(db, id)) redirect(exploreHref(id));
    notFound();
  }

  return (
    <>
      <PageHeader
        eyebrow={`Your collection · ${filmCount(collection.films.length)}`}
        title={collection.title}
        actions={<AllCollectionsLink />}
      />
      <CollectionEditor collection={collection} notice={addedNotice(await searchParams)} />
    </>
  );
}
