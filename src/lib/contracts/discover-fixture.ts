// A fixture of the POST /api/discover stream: 4 real catalogue films
// (data/catalogue/films.json) answering the demo request, with written
// explanations. The discovery screen builds against it until the engine lands.
import {
  DISCOVER_CONTENT_TYPE,
  encodeDiscoverEvent,
  type DiscoverEvent,
  type FilmEvent,
} from "./discover";

export const FIXTURE_CONVERSATION_ID = "6f1c3a52-8d4e-4b7a-9c21-5e0d7f3b9a10";

export const FIXTURE_REQUEST =
  "Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films.";

export const FIXTURE_FILMS: FilmEvent[] = [
  {
    type: "film",
    position: 0,
    film: {
      id: "Q2298257",
      title: "Vagabond",
      year: 1985,
      directors: ["Agnès Varda"],
      countries: ["France"],
      image: null,
    },
    explanation:
      "Mona has walked away from every job, home and obligation, and Varda refuses to turn her choice into a lesson. The people she meets project their own longings and fears onto her freedom, which makes the film a cool, philosophical study of what leaving ordinary life costs and means.",
  },
  {
    type: "film",
    position: 1,
    film: {
      id: "Q1207936",
      title: "The Woman in the Dunes",
      year: 1964,
      directors: ["Hiroshi Teshigahara"],
      countries: ["Japan"],
      image: {
        file: "Eiga-Hyoron-1965-March-3.jpg",
        url: "https://commons.wikimedia.org/wiki/Special:FilePath/Eiga-Hyoron-1965-March-3.jpg",
        page: "https://commons.wikimedia.org/wiki/File:Eiga-Hyoron-1965-March-3.jpg",
      },
    },
    explanation:
      "A dissatisfied Tokyo teacher is cut off from his routine at the bottom of a sand pit, and the film asks whether a meaningful life is found or simply accepted. It is an existential parable rather than an escape fantasy, patient and strange in the way you asked for.",
  },
  {
    type: "film",
    position: 2,
    film: {
      id: "Q2018403",
      title: "Old Joy",
      year: 2006,
      directors: ["Kelly Reichardt"],
      countries: ["United States"],
      image: null,
    },
    explanation:
      "Two old friends, one settled and one still drifting, spend a night in the forest and quietly measure the lives they chose. Reichardt keeps it small and unhurried, so the question of what a conventional life gives and takes away lingers instead of being answered.",
  },
  {
    type: "film",
    position: 3,
    film: {
      id: "Q737109",
      title: "Two-Lane Blacktop",
      year: 1971,
      directors: ["Monte Hellman"],
      countries: ["United States"],
      image: {
        file: "Dennis Wilson 1971.jpg",
        url: "https://commons.wikimedia.org/wiki/Special:FilePath/Dennis_Wilson_1971.jpg",
        page: "https://commons.wikimedia.org/wiki/File:Dennis_Wilson_1971.jpg",
      },
    },
    explanation:
      "Its drifters live only on the road, and the film treats that life as an existential state, not an adventure. Sparse dialogue and an open-ended journey make it a philosophical road film that rarely shows up on popular lists.",
  },
];

/** The fixture as events: conversation, 4 films in order, done. */
export function discoverFixtureEvents(
  conversationId: string = FIXTURE_CONVERSATION_ID,
): DiscoverEvent[] {
  return [
    { type: "conversation", conversationId },
    ...FIXTURE_FILMS.map((event) => ({
      ...event,
      film: { ...event.film, directors: [...event.film.directors], countries: [...event.film.countries] },
    })),
    { type: "done" },
  ];
}

export type FixtureStreamOptions = {
  /** Wait before each film event, in ms (default 0). */
  delayMs?: number;
  conversationId?: string;
  /** End with this `error` event after `failAfterFilms` films instead of `done`. */
  errorMessage?: string;
  failAfterFilms?: number;
};

const sleep = (ms: number) =>
  ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve();

/** The fixture events one by one, with an optional delay before each film. */
export async function* discoverFixtureStream(
  options: FixtureStreamOptions = {},
): AsyncGenerator<DiscoverEvent> {
  const { delayMs = 0, conversationId, errorMessage, failAfterFilms = 0 } = options;
  let films = 0;
  for (const event of discoverFixtureEvents(conversationId)) {
    if (event.type === "film") {
      if (errorMessage !== undefined && films >= failAfterFilms) break;
      await sleep(delayMs);
      films += 1;
    }
    if (event.type === "done" && errorMessage !== undefined) break;
    yield event;
  }
  if (errorMessage !== undefined) yield { type: "error", message: errorMessage };
}

/** The fixture as an NDJSON byte stream, as POST /api/discover sends it. */
export function discoverFixtureResponseStream(
  options: FixtureStreamOptions = {},
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const events = discoverFixtureStream(options);
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(encodeDiscoverEvent(value)));
    },
    async cancel() {
      await events.return(undefined);
    },
  });
}

/** The fixture as a Response, e.g. for a mocked `fetch` in tests. */
export function discoverFixtureResponse(options: FixtureStreamOptions = {}): Response {
  return new Response(discoverFixtureResponseStream(options), {
    headers: { "content-type": DISCOVER_CONTENT_TYPE },
  });
}
