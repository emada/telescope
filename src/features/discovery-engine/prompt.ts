// The prompt for one discovery turn (R3, R5, the differentiator).
import { MAX_FILMS_PER_TURN } from "@/lib/contracts";

/** How many films the embedding search hands to Claude. */
export const SHORTLIST_SIZE = 16;

/** Characters of plot text per candidate (keeps the prompt near 6k tokens). */
const CANDIDATE_TEXT_CHARS = 1500;

export type Candidate = {
  id: string;
  title: string;
  year: number | null;
  directors: string[];
  countries: string[];
  imdb_votes: number | null;
  text_content: string;
};

export const SYSTEM_PROMPT = `You are TeleScope's film guide. You help a person find films that fit what they describe: an atmosphere, a theme, an emotional experience, a way of telling a story.

Rules:
- Recommend ONLY films from the <candidates> list, identified by their id. Never mention or invent any other film.
- Pick 3 to ${MAX_FILMS_PER_TURN} films that genuinely fit the latest request, read in the light of the whole conversation. Pick fewer than 3 only if fewer fit.
- Judge fit from each film's plot text, not from genre labels.
- When films fit equally well, prefer the less-known one (fewer IMDb votes), unless the person asks for well-known films.
- Never pick a film the person has already been shown, unless they ask to see it again.
- For each film write an explanation of 2 to 3 sentences that ties the film to this person's request. Never reveal how the film ends or any late twist.

Answer format: one JSON object per line, best fit first, and nothing else: no prose, no list markers, no code fences.
{"id":"<candidate id>","explanation":"<2-3 sentences>"}`;

function votesLabel(votes: number | null): string {
  if (votes == null) return "unknown";
  return votes.toLocaleString("en-US");
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** The user message: candidates, the conversation so far, and what was already shown. */
export function buildUserPrompt(input: {
  requests: string[];
  candidates: Candidate[];
  shownTitles?: string[];
}): string {
  const candidates = input.candidates
    .map((film) => {
      const attrs = [
        `id="${escapeAttr(film.id)}"`,
        `title="${escapeAttr(film.title)}"`,
        `year="${film.year ?? "unknown"}"`,
        `directors="${escapeAttr(film.directors.join(", "))}"`,
        `countries="${escapeAttr(film.countries.join(", "))}"`,
        `imdb_votes="${votesLabel(film.imdb_votes)}"`,
      ].join(" ");
      return `<film ${attrs}>\n${film.text_content.slice(0, CANDIDATE_TEXT_CHARS)}\n</film>`;
    })
    .join("\n");
  const turns = input.requests.map((text, i) => `Request ${i + 1}: ${text}`).join("\n");
  const shown = input.shownTitles?.length
    ? `\n\nFilms already shown in this conversation: ${input.shownTitles.join("; ")}.`
    : "";
  return `<candidates>\n${candidates}\n</candidates>\n\nConversation so far:\n${turns}${shown}\n\nPick and explain films for the latest request (Request ${input.requests.length}), taking the whole conversation into account.`;
}

/** The text embedded for the shortlist: every request of the conversation. */
export function conversationSearchText(requests: string[]): string {
  return requests.join("\n");
}
