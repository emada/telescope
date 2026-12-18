// Every page path in the app. Lanes link to each other only through these,
// never by importing each other's code.

const seg = (value: string) => encodeURIComponent(value);

export const DISCOVER_PATH = "/discover";
export const DISCOVERIES_PATH = "/discoveries";
export const COLLECTIONS_PATH = "/collections";
export const EXPLORE_PATH = "/explore";
export const DISCOVER_API_PATH = "/api/discover";

/** The discovery screen: a new conversation, or a stored one. */
export function discoverHref(conversationId?: string): string {
  return conversationId ? `${DISCOVER_PATH}/${seg(conversationId)}` : DISCOVER_PATH;
}

/** The member's saved discoveries (conversations), newest first. */
export function discoveriesHref(): string {
  return DISCOVERIES_PATH;
}

/** The member's own collections. */
export function collectionsHref(): string {
  return COLLECTIONS_PATH;
}

/** Add films picked in a conversation to a new or existing collection. */
export function addToCollectionHref(filmIds: readonly string[], conversationId: string): string {
  const params = new URLSearchParams();
  params.set("films", filmIds.join(","));
  params.set("conversation", conversationId);
  return `${COLLECTIONS_PATH}/add?${params.toString()}`;
}

/** Reads the query of addToCollectionHref back (accepts Next.js searchParams or URLSearchParams). */
export function parseAddToCollectionParams(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): { filmIds: string[]; conversationId: string | null } {
  const get = (key: string): string | undefined => {
    if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const filmIds = [
    ...new Set(
      (get("films") ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];
  const conversationId = get("conversation")?.trim() || null;
  return { filmIds, conversationId };
}

/** One collection (the owner's editor, or "not found" for anyone else). */
export function collectionHref(id: string): string {
  return `${COLLECTIONS_PATH}/${seg(id)}`;
}

/** Published collections, or one of them. */
export function exploreHref(id?: string): string {
  return id ? `${EXPLORE_PATH}/${seg(id)}` : EXPLORE_PATH;
}

export type RecommendKind = "film" | "collection";

/** Recommend a film or a public collection by email (also the link in a film email, D6). */
export function recommendHref(kind: RecommendKind, id: string): string {
  return `/recommend/${kind}/${seg(id)}`;
}
