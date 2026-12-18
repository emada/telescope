// Voyage AI embeddings (voyage-4-large, 1024 dimensions), called with plain fetch.
// Plain TypeScript with no imports, so Node scripts can import it directly
// (scripts/load-catalogue.mjs) and the app can import it on the server.
// Reads VOYAGE_API_KEY from the environment; never logs it.

export const EMBEDDING_URL = "https://api.voyageai.com/v1/embeddings";
export const EMBEDDING_MODEL = "voyage-4-large";
export const EMBEDDING_DIMENSIONS = 1024;
export const EMBEDDING_USER_AGENT =
  "TeleScope/0.1 (film discovery prototype; embeddings via Voyage AI)";

/** Voyage tunes vectors differently for a search query and for a stored document. */
export type EmbeddingInputType = "query" | "document";

// No parameter properties: Node's type stripping only accepts erasable syntax.
export class EmbeddingError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "EmbeddingError";
    this.status = status;
  }
}

type VoyageResponse = {
  data: { embedding: number[]; index: number }[];
  usage?: { total_tokens: number };
};

/** Embeds several texts in one request, in input order. */
export async function embedTexts(
  inputs: string[],
  inputType: EmbeddingInputType = "document",
  options: { apiKey?: string; fetchImpl?: typeof fetch } = {},
): Promise<number[][]> {
  if (inputs.length === 0) return [];
  const apiKey = options.apiKey ?? process.env.VOYAGE_API_KEY;
  if (!apiKey) throw new EmbeddingError("VOYAGE_API_KEY is not set");
  const doFetch = options.fetchImpl ?? fetch;

  const response = await doFetch(EMBEDDING_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "User-Agent": EMBEDDING_USER_AGENT,
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: inputs,
      input_type: inputType,
      output_dimension: EMBEDDING_DIMENSIONS,
    }),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new EmbeddingError(
      `Voyage embeddings failed with HTTP ${response.status}: ${detail}`,
      response.status,
    );
  }
  const json = (await response.json()) as VoyageResponse;
  const vectors = [...json.data]
    .sort((a, b) => a.index - b.index)
    .map((d) => d.embedding);
  if (
    vectors.length !== inputs.length ||
    vectors.some((v) => v.length !== EMBEDDING_DIMENSIONS)
  ) {
    throw new EmbeddingError("Voyage returned an unexpected embedding shape");
  }
  return vectors;
}

/** Embeds one search text (a discovery request or a whole conversation). */
export async function embedText(
  text: string,
  inputType: EmbeddingInputType = "query",
  options: { apiKey?: string; fetchImpl?: typeof fetch } = {},
): Promise<number[]> {
  const [vector] = await embedTexts([text], inputType, options);
  return vector;
}

/** The pgvector literal that match_films and the embedding column accept. */
export function toPgVector(vector: number[]): string {
  return `[${vector.join(",")}]`;
}

/** What is embedded for a film: title, year, countries and its plot text. */
export function filmEmbeddingText(film: {
  title: string;
  year: number | null;
  countries: string[];
  text_content: string;
}): string {
  const head = `${film.title} (${film.year ?? "year unknown"})`;
  const countries = film.countries.length
    ? `Countries: ${film.countries.join(", ")}.`
    : "";
  return [head, countries, film.text_content.slice(0, 8000)]
    .filter(Boolean)
    .join("\n");
}
