# Preparation results
For docs/FOUNDATION.md and docs/SPEC.md. Planning reads this file.

| Task | Result | Evidence |
|---|---|---|
| p-bootstrap | merged at e1c3399 | `npm ci` clean; `verify.mjs fast` PASS (4.2 s); verify:full reported PASS by the preparer (17.0 s) |
| p-catalogue | merged at 11d25c4 | `node data/catalogue/acquire.mjs --check` → `films=100 text>=500chars=97 -> PASS`; 100 records counted independently |
| p-discovery-pilot | merged at 6cfb1ba | `npm ci --prefix experiments/discovery` clean; REPORT.md `Status: results` for both demo requests; no secrets in the diff |
| p-connectivity | merged at e450eb9 | REPORT.md covers supabase, vercel, gh and the three keys |

## Done: the plan must not repeat
- Next.js 16 (App Router, TypeScript, Tailwind 4, ESLint 10, Vitest 5) scaffold with `verify:fast` (`next typegen && tsc --noEmit && vitest run`), `verify:full` (`vitest run && eslint && next build`) and `smoke` (`node scripts/smoke.mjs`; exits 1 until a deployed URL is set in wave 0). Unit tests live in `src/**/*.test.ts(x)` and `tests/unit/**`.
- `.gitignore` ignores `.env*` (keeps `.env.example`), `.toolkit/` and `.claude/worktrees/`.
- The 100-film catalogue: `data/catalogue/films.json` (fields: id, title, year, directors, countries, languages, genres, text, summary, wikipedia_url, wikidata_url, imdb {id, votes}, image), produced by the re-runnable, dependency-free, credential-free `data/catalogue/acquire.mjs` from `seeds.txt` (about 1 minute). Selection is hand-set in `seeds.txt`; `rejected.json` lists 13 rejected seeds.
- Discovery feasibility (`experiments/discovery/pilot.mjs`, own package.json): embed with voyage-4-large (1024 dims) → cosine shortlist → Claude picks up to 5 with explanations, JSON in the prompt. Both demo requests gave plausible, specific picks, with no title outside the shortlist (R3, R4, R5). Refinement embedded the whole conversation and listed the films already shown.
- Credentials: ANTHROPIC_API_KEY, VOYAGE_API_KEY and RESEND_API_KEY are present in `.env.local`; `gh` is signed in.

## Still needed: the plan must include
- The Supabase project link, schema migrations, RLS and auth; shadcn/ui and Lucide; Playwright (it needs a browser download) for the R12 end-to-end tests.
- Loading `films.json` into Postgres and embedding all 100 films into pgvector (about 13k tokens per 24 films in the pilot, so roughly 55k tokens in total).
- Streaming discovery results film by film (R3's 10-second first film).
- The 3 seeded collections from 2 demo curators (R10).
- Designed title cards as the normal case: only 22 of 100 films have a free Commons image (R3, R10, R12).
- **Human, before wave 0:** run `supabase login` and `vercel login` (interactive), and confirm whether the Supabase and Vercel projects exist; creating one needs the human's approval (SPEC A2).

## Findings
- Embeddings use Voyage's own endpoint `https://api.voyageai.com/v1/embeddings`: the provided key is a Voyage AI key and the MongoDB Atlas endpoint returns 403. STACK.md was amended with the human's yes (4ea9e25).
- Latency: Claude took 7.5 s and 9.2 s per turn at low effort, with about 6.9k input tokens per turn for a 12-film shortlist. Query embedding took 0.3–1.0 s. The first film must stream to meet R3.
- A shortlist of 12–20 is the right size at 100 films. The embedding separates mainstream films well (0.05–0.11 against 0.33–0.41), but scores inside the shortlist are close together.
- Wikidata genres are coarse (88 of 100 films are "drama"): matching must rely on the plot text, not on genre filters.
- The plot text reveals endings. Explanations should not quote endings (the prompt should say so).
- Wikimedia throttles automated calls (HTTP 429 without a descriptive User-Agent; the action API is throttled). The app should not call Wikimedia APIs at runtime; the catalogue is built offline, and only Commons image URLs are loaded.
- The catalogue has no 2020s films and is weighted to the 1960s (27 films). It spans 29 countries (France 17, US 14, Japan 12). IMDb votes: median 15,654; 63 films have under 20k votes, 4 have over 500k.
- 3 films have under 500 characters of text (Marketa Lazarová, The Insect Woman, The Color of Pomegranates).

## Unverified assumptions
- Resend delivery was not tested: the key is present but no email was sent (SPEC A1).
- Supabase and Vercel access is unverified until the human signs in (SPEC A2).
- Explanation quality was judged on a 24-film sample, not on the 100-film catalogue (SPEC A3).
