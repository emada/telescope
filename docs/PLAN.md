# TeleScope: Plan

Spec: docs/SPEC.md at d0ecc7e

## Decisions

- **D1. Supabase and Vercel sign-in and projects (SPEC A2).** Before approving, the human runs `supabase login` and `vercel login`. Wave 0 then reuses a project named `telescope` in each account if one exists, and otherwise creates it (Supabase free plan, Vercel project connected to the GitHub repository). Approving this plan approves that creation. Trade-off: wave 0 runs without the human, but if a CLI is not signed in, or the Supabase free plan refuses a new project, wave 0 stops at `w0-data` and reports; nothing is created outside these two projects. Recommendation: sign in to both CLIs now, then approve.
- **D2. Live email check (SPEC A1).** Resend's free plan delivers only to the account owner's address, and that address is not known to the build. The human adds `RECOMMEND_TEST_TO=<owner address>` to `.env.local` before approving; the lane's check then sends one real email to it. Trade-off: without the variable, R11 is checked with Resend mocked only (invalid address, send failure, link in the body) and delivery stays unverified until the human sends one from the demo. Recommendation: set the variable.
- **D3. Sign-up without email confirmation (R1).** Sign-up runs in a server action that creates the user through the Supabase admin API with the email already confirmed, then signs in. Trade-off: no dashboard setting and no human step are needed, and the account is signed in immediately; the service-role key is used on the server for this one action. Recommendation: yes.
- **D4. Discovery is split into an engine lane and a screen lane, joined by a streamed contract (R3).** `POST /api/discover` answers with newline-delimited JSON events (`conversation`, `film`, `done`, `error`); Claude writes one film per line, and the server checks each line against the shortlist before sending it. Trade-off: the first film shows as soon as its line is complete (the pilot measured 7.5–9.5 s for a whole turn), and one over-long lane becomes two that fit the wave budget; the screen lane builds against a fixture until both merge. Recommendation: yes.
- **D5. The R12 acceptance run comes after wave 1.** The demo path at 375 px and 1440 px needs every lane merged, so it is the first stretch task, `s-journey-e2e`, marked critical: it is mandatory and runs before any optional work. Each lane still builds its own screens responsive. Trade-off: R12 is proven once, on the merged app, not per lane; lane checks stay fast and do not compete for a browser and a port. Recommendation: yes.
- **D6. Where a recommended film's link leads (R11).** There is no film detail page (dropped). The link in a film email opens `/recommend/film/<id>`: the film's card with the recommend form, after sign-in (R2). A collection email links to `/explore/<id>`. Trade-off: no new page, but the friend lands on a card with a form, not on a page about the film. Recommendation: yes.

## Usage rule (pre-approved)

If usage is critical when wave 1 is dispatched, non-critical wave-1 tasks move to
stretch. Applying this rule needs no re-plan.

## Tasks

```json
[
  {
    "id": "w0-deps",
    "title": "Install every library and the test configurations",
    "wave": 0,
    "depends_on": [],
    "owns": ["package.json", "package-lock.json", "components.json", "src/components/ui", "src/lib/utils.ts", "src/app/globals.css", "vitest.config.mts", "vitest.int.config.mts", "playwright.config.ts", ".env.example", ".gitignore"],
    "provides": ["libs", "ui-kit", "test-config"],
    "consumes": [],
    "check": "npm run verify:fast && npx playwright --version",
    "risk": "low",
    "estimate": 6,
    "critical": true
  },
  {
    "id": "w0-data",
    "title": "Link Supabase, migrate the schema with RLS, load and embed the catalogue, seed 3 collections",
    "wave": 0,
    "depends_on": [],
    "owns": ["supabase", "src/lib/db", "src/lib/embeddings.ts", "scripts/load-catalogue.mjs", "scripts/seed-collections.mjs", "data/seed", "tests/integration/data.int.test.ts"],
    "provides": ["db-client", "schema", "rpc:match_films", "type:Film", "embed-text", "seed:collections"],
    "consumes": ["libs", "test-config"],
    "check": "npx vitest run --config vitest.int.config.mts tests/integration/data.int.test.ts",
    "risk": "high",
    "estimate": 14,
    "critical": true
  },
  {
    "id": "w0-auth",
    "title": "Sign-up, sign-in, sign-out and the sign-in wall on every page",
    "wave": 0,
    "depends_on": [],
    "owns": ["src/proxy.ts", "src/features/auth", "src/app/sign-in", "src/app/sign-up", "src/app/sign-out", "src/lib/testing", "e2e/auth.spec.ts"],
    "provides": ["auth:session", "test-users"],
    "consumes": ["libs", "ui-kit", "test-config", "db-client", "schema"],
    "check": "npx vitest run src/features/auth && npx playwright test e2e/auth.spec.ts",
    "risk": "high",
    "estimate": 10,
    "critical": true
  },
  {
    "id": "w0-shell",
    "title": "Shared contracts, the film card with designed title cards, and the cinematic app shell",
    "wave": 0,
    "depends_on": [],
    "owns": ["src/lib/contracts", "src/components/film", "src/components/shell", "src/app/layout.tsx", "src/app/page.tsx", "src/app/not-found.tsx", "src/lib/smoke.test.ts", "e2e/helpers.ts", "public"],
    "provides": ["type:DiscoverEvent", "fixture:discover-stream", "component:FilmCard", "routes", "app-shell", "e2e-helpers"],
    "consumes": ["ui-kit", "type:Film", "auth:session"],
    "check": "npx vitest run src/lib/contracts src/components/film src/components/shell",
    "risk": "medium",
    "estimate": 10,
    "critical": true
  },
  {
    "id": "w1-discovery-engine",
    "title": "Streamed discovery API: shortlist, Claude picks with explanations, refinement, saved conversation",
    "wave": 1,
    "depends_on": ["w0-deps", "w0-data", "w0-auth", "w0-shell"],
    "owns": ["src/app/api/discover", "src/features/discovery-engine"],
    "provides": ["api:/api/discover"],
    "consumes": ["libs", "db-client", "schema", "rpc:match_films", "embed-text", "type:Film", "type:DiscoverEvent", "auth:session", "test-users"],
    "check": "npx vitest run src/features/discovery-engine && npx vitest run --config vitest.int.config.mts src/features/discovery-engine",
    "risk": "high",
    "estimate": 13,
    "critical": true
  },
  {
    "id": "w1-discovery-ui",
    "title": "Discover screen with films arriving one by one, and the saved discoveries list",
    "wave": 1,
    "depends_on": ["w0-deps", "w0-data", "w0-auth", "w0-shell"],
    "owns": ["src/app/discover", "src/app/discoveries", "src/features/discovery-ui"],
    "provides": ["page:/discover", "page:/discoveries"],
    "consumes": ["ui-kit", "db-client", "schema", "type:Film", "type:DiscoverEvent", "fixture:discover-stream", "component:FilmCard", "routes", "app-shell", "auth:session", "test-users"],
    "check": "npx vitest run src/features/discovery-ui && npx vitest run --config vitest.int.config.mts src/features/discovery-ui",
    "risk": "medium",
    "estimate": 13,
    "critical": true
  },
  {
    "id": "w1-collections",
    "title": "Collections: add selected films, edit notes, publish and unpublish, owner only",
    "wave": 1,
    "depends_on": ["w0-deps", "w0-data", "w0-auth", "w0-shell"],
    "owns": ["src/app/collections", "src/features/collections"],
    "provides": ["page:/collections"],
    "consumes": ["ui-kit", "db-client", "schema", "type:Film", "component:FilmCard", "routes", "app-shell", "auth:session", "test-users"],
    "check": "npx vitest run src/features/collections && npx vitest run --config vitest.int.config.mts src/features/collections",
    "risk": "high",
    "estimate": 13,
    "critical": true
  },
  {
    "id": "w1-explore-recommend",
    "title": "Explore published collections and recommend a film or a collection by email",
    "wave": 1,
    "depends_on": ["w0-deps", "w0-data", "w0-auth", "w0-shell"],
    "owns": ["src/app/explore", "src/app/recommend", "src/features/explore", "src/features/recommend"],
    "provides": ["page:/explore", "page:/recommend"],
    "consumes": ["libs", "ui-kit", "db-client", "schema", "seed:collections", "type:Film", "component:FilmCard", "routes", "app-shell", "auth:session", "test-users"],
    "check": "npx vitest run src/features/explore src/features/recommend && npx vitest run --config vitest.int.config.mts src/features/explore src/features/recommend",
    "risk": "medium",
    "estimate": 13,
    "critical": true
  },
  {
    "id": "s-journey-e2e",
    "title": "Run the whole demo path in a browser at 375 px and 1440 px",
    "wave": "stretch",
    "depends_on": ["w1-discovery-engine", "w1-discovery-ui", "w1-collections", "w1-explore-recommend"],
    "owns": ["e2e/journey.spec.ts"],
    "provides": [],
    "consumes": ["e2e-helpers", "test-config", "page:/discover", "page:/collections", "page:/explore", "page:/recommend"],
    "check": "npx playwright test e2e/journey.spec.ts",
    "risk": "high",
    "estimate": 10,
    "critical": true
  },
  {
    "id": "s-discovery-eval",
    "title": "Record picks, explanations and timings of both demo requests on the full catalogue",
    "wave": "stretch",
    "depends_on": ["w1-discovery-engine"],
    "owns": ["experiments/discovery/eval.mjs", "experiments/discovery/EVAL.md"],
    "provides": [],
    "consumes": ["api:/api/discover"],
    "check": "node experiments/discovery/eval.mjs --check",
    "risk": "low",
    "estimate": 6,
    "critical": false
  },
  {
    "id": "s-loading-states",
    "title": "Add skeleton cards, empty states and gentle motion to the four screens",
    "wave": "stretch",
    "depends_on": ["w1-discovery-ui", "w1-collections", "w1-explore-recommend"],
    "owns": ["src/components/states", "src/app/discover", "src/app/discoveries", "src/app/collections", "src/app/explore"],
    "provides": [],
    "consumes": ["ui-kit", "component:FilmCard"],
    "check": "npx vitest run src/components/states",
    "risk": "low",
    "estimate": 8,
    "critical": false
  }
]
```

## Notes

**Before wave 0 (human, see D1 and D2).** `supabase login`, `vercel login`, and optionally `RECOMMEND_TEST_TO` in `.env.local`. After approval no task step needs the human. Every CLI call in wave 0 is non-interactive (`--yes`, `--project-ref`, `--password`, JSON output). No credential value is ever printed or committed.

**Why each wave-0 task is in wave 0.**
- `w0-deps`: touches the manifest and lockfile. Installs `@supabase/supabase-js`, `@supabase/ssr`, `@anthropic-ai/sdk`, `resend`, `zod`, shadcn/ui (init plus button, input, textarea, dialog, checkbox, card, skeleton, sonner), `lucide-react`, `@playwright/test` with the Chromium download, `@testing-library/react` and `jsdom`. Adds `vitest.int.config.mts` (includes `src/**/*.int.test.ts` and `tests/integration/**`, loads `.env.local`), excludes `**/*.int.test.*` from the default Vitest run so `verify:fast` stays offline, and sets `playwright.config.ts` (`testDir: e2e`, projects at 375 px and 1440 px, `webServer: npm run dev`). `.env.example` lists names only.
- `w0-data`: owns the schema and migrations; every lane reads it. Supabase: find or create the `telescope` project (D1), write `NEXT_PUBLIC_SUPABASE_URL`, the anon key, `SUPABASE_SERVICE_ROLE_KEY` and a generated `SUPABASE_DB_PASSWORD` into `.env.local`, `supabase link`, `supabase db push`. One additive migration: `vector` extension; `profiles` (display name); `films` (the `films.json` fields, `embedding vector(1024)`); `conversations`, `messages`, `picks` (film, explanation, position); `collections` (title, introduction, `is_public` default false, `published_at`); `collection_films` (note, position); RLS on every table (films readable by any signed-in member; conversations, messages and picks by their owner only; collections and their films readable by the owner or when public, writable by the owner only; profiles readable by members); `match_films(query_embedding, match_count, exclude_ids)`. `scripts/load-catalogue.mjs` upserts the 100 films and embeds title, year, countries and plot text with voyage-4-large at `https://api.voyageai.com/v1/embeddings` in batches of 25 (about 55k tokens, with a descriptive User-Agent), skipping films already embedded. `scripts/seed-collections.mjs` creates 2 demo curators and 3 published collections from `data/seed/collections.json`; both scripts are safe to run again. `src/lib/db` holds the server, browser and admin clients and the row types; `src/lib/embeddings.ts` holds `embedText`. The check asserts 100 films with embeddings, `match_films` returning rows for the demo request, 3 public collections from 2 curators, and an anonymous client reading nothing.
- `w0-auth`: auth and permissions, consumed by every lane (R1, R2, D3). `src/proxy.ts` (Next.js 16's name for middleware) refreshes the session and sends a signed-out request to `/sign-in?next=<path>`; sign-in and sign-up return to `next`, accepting only same-site paths. `src/lib/testing` gives integration tests `createTestUser()` and a signed-in client, and removes its users afterwards. The check covers: sign-up signs in at once; a signed-out request to a collection link lands on sign-in and then on that link.
- `w0-shell`: contracts shared by two or more lanes, and the existing layout and home page. `src/lib/contracts`: `DiscoverEvent`, a fixture stream of 4 films, and `routes` (`discoverHref`, `addToCollectionHref(filmIds, conversationId)`, `collectionHref`, `exploreHref`, `recommendHref(kind, id)`), so lanes link to each other's pages without importing each other's code. `src/components/film`: `FilmCard` and `FilmStrip`, complete, not stubs: the Commons image when the film has one, otherwise the designed title card (typographic, a palette derived from the film id, with year, director and country), which is the normal case for 78 of 100 films. `src/components/shell`: dark, image-led layout and navigation (Discover, Discoveries, Collections, Explore, sign out), a bottom bar at 375 px. `/` redirects to `/discover`. `e2e/helpers.ts`: sign up a fresh member, and `expectNoHorizontalScroll`.

**Delivery at the end of wave 0 (orchestrator).** `vercel link --yes`, connect the GitHub repository, add the variables of `.env.example` to Vercel (the three API keys, the three Supabase values, `NEXT_PUBLIC_SITE_URL`), push `main`, `vercel inspect <url> --wait`, then `npm run smoke` against the deployed URL: signed out, it follows the redirect to the sign-in page, which answers 200.

**Lanes.** Each lane adds only new files under its `owns`, tests included (`*.test.ts(x)` offline, `*.int.test.ts` against the Supabase project with users from `src/lib/testing`). Lanes add no dependency and no migration. Every screen is built for 375 px and 1440 px with no horizontal scrolling.
- `w1-discovery-engine` (R3, R4, R5, the saving half of R6, the differentiator). Reuse `experiments/discovery/pilot.mjs`: embed the whole conversation, `match_films` for a shortlist of 16 that excludes films already shown, then Claude streaming at low effort. The prompt asks for 3–5 films, one JSON object per line (`id`, `explanation` of 2–3 sentences tied to the request), favours films with fewer IMDb votes unless the request asks otherwise, relies on plot text and not on genre, and never reveals an ending. Each completed line is checked: an id outside the shortlist, a repeat or a film already shown is discarded; at most 5 are sent. The user message and the picks are stored as they stream, so every conversation is saved. Tests: the line parser and filter with the AI mocked to include an unknown title (R4) and an already-shown film (R5); live: the demo request gives 3–5 catalogue films with non-empty explanations and the first film within 10 s; the demo refinement repeats none and most picks are from European countries. No numeric hidden-gem threshold is tested.
- `w1-discovery-ui` (R3's display, R6, R12). `/discover` and `/discover/<id>`: the request box, films appearing one by one as `FilmCard`s with their explanation, follow-up messages in the same thread, a checkbox on each film with "Add to collection" (`addToCollectionHref`) and "Recommend" (`recommendHref`). `/discoveries`: the member's conversations, newest first. Built against the fixture stream. Tests: the stream reader renders films in arrival order and shows an `error` event; live: a stored conversation is listed and reopens with its requests, films and explanations.
- `w1-collections` (R7, R8, R9). `/collections` (mine), `/collections/add` (new or existing collection; each note prefilled from the stored pick's explanation), `/collections/<id>` (owner editor: title, introduction, notes, remove a film, publish, unpublish, delete). A non-owner gets "not found". Tests, live with two members: 3 selected films appear with their notes and an edited note persists; the second member cannot read a private collection and cannot change or delete any collection of the first; publishing makes it readable to the second member and unpublishing hides it again.
- `w1-explore-recommend` (R10, R11). `/explore`: published collections, newest first, with curator name, title, introduction, film count and a `FilmStrip`; `/explore/<id>`: films and notes, with "Recommend". `/recommend/film/<id>` and `/recommend/collection/<id>` (public collections only): friend's email and an optional message, validated with zod before any send, sent through Resend from `onboarding@resend.dev` with the link of D6; a failed send shows an error. Tests: Resend mocked for the invalid address, the failure and the link; live: the 3 seeded collections are listed and a newly published one comes first; one real send when `RECOMMEND_TEST_TO` is set (D2).

**Stretch, in rank order.** `s-journey-e2e` is mandatory (D5): sign up, the demo request, the refinement, a collection from 3 films with a note edited, publish, find it first in Explore, recommend it, all at both widths with `expectNoHorizontalScroll` on every screen; the email step uses `RECOMMEND_TEST_TO` when set and otherwise asserts the validation error path only. `s-discovery-eval` answers SPEC A3 on the full catalogue. `s-loading-states` is polish.

**Not planned (rejected).** A numeric hidden-gem test, a film detail page, signed-out viewing, a per-film saved list, email confirmation, the MongoDB Atlas embeddings endpoint, TMDB, and any runtime call to a Wikimedia API (only Commons image URLs are loaded).
