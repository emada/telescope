// Credits as one line of text: "Agnès Varda", "A, B and C".

export function joinNames(names: readonly string[], max = 3): string {
  const list = names.filter(Boolean);
  if (list.length === 0) return "";
  const shown = list.slice(0, max);
  const rest = list.length - shown.length;
  if (rest > 0) return `${shown.join(", ")} and ${rest} more`;
  if (shown.length === 1) return shown[0];
  return `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

/** A Wikimedia Commons Special:FilePath URL scaled to `width` px, not the full original. */
export function commonsThumbUrl(url: string, width: number): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.endsWith("wikimedia.org") && parsed.pathname.includes("Special:FilePath")) {
      parsed.searchParams.set("width", String(width));
      return parsed.toString();
    }
  } catch {
    // not a URL we can scale; use it as is
  }
  return url;
}
