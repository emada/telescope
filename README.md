# TeleScope

*Film experience beyond the obvious.* Describe the film experience you are looking for in your own words; TeleScope finds films that fit and explains why.

Live: https://telescope-emada1.vercel.app (sign-up required)

## Problem

Film platforms are organised around genres, popularity and ratings. People often look for something harder to name: an atmosphere, a philosophical theme, an emotional experience. Conventional search does not understand those requests, and good finds are lost between one search and the next. TeleScope is for the curious viewer and the curator, often the same person.

## What it does

Demo journey: sign up → describe a film experience → about 5 films arrive one by one, each with why it fits → refine ("more introspective, preferably European") → tick films and add them to a collection with notes → publish → find it in Explore → recommend it by email.

Delivered (merged tasks):

- **R1, R2** Sign-up with email, password and display name, signed in at once; every page behind sign-in, then back to the page asked for (w0-auth).
- **R3, R4, R5** Streamed discovery over a 100-film catalogue: a Voyage embedding shortlist, then Claude picks 3–5 films with explanations; only catalogue films are ever shown; refinements never repeat a film (w1-discovery-engine, w1-discovery-ui).
- **R6** Every conversation is saved, listed under Discoveries and can be reopened and continued (w1-discovery-engine, w1-discovery-ui).
- **R7, R8, R9** Collections from selected films, notes prefilled from the explanations, owner-only editing, private by default, publish and unpublish (w1-collections).
- **R10** Explore: published collections newest first, with 3 seeded collections from 2 demo curators (w0-data, w1-explore-recommend).
- **R11** Recommend a film or a public collection by email through Resend (w1-explore-recommend).
- **R12** Dark, image-led, responsive layout with a bottom bar at 375 px (w0-shell and every lane).

## How to run

Prerequisites: Node.js 24+, npm, the Supabase CLI and the Vercel CLI, signed in.

Environment variables (in `.env.local`, git-ignored; on Vercel for production): `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, `RESEND_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_PASSWORD`, `NEXT_PUBLIC_SITE_URL`, and optionally `RECOMMEND_TEST_TO` (the Resend account owner's address, for the one live email test).

```
npm ci
npm run migrate                       # apply supabase/migrations to the linked project
node scripts/load-catalogue.mjs       # load and embed the 100 films (idempotent)
node scripts/seed-collections.mjs     # 2 demo curators, 3 published collections (idempotent)
npm run dev
npm run verify:fast                   # typecheck + unit tests (offline)
npm run verify:full                   # tests + lint + production build
npx vitest run --config vitest.int.config.mts   # live integration tests against Supabase
npx playwright test                   # browser tests at 375 px and 1440 px
npm run smoke                         # the deployed app answers with its own sign-in page
```

Deploy: push to `main`, then `vercel deploy --prod` (the Vercel project is not yet connected to the GitHub repository, see Limitations).

## Architecture

Stack (docs/STACK.md): Next.js 16 (App Router, TypeScript), Tailwind CSS and shadcn/ui on Base UI, Supabase Postgres with Row Level Security and pgvector, Supabase Auth, Claude (Anthropic API), Voyage `voyage-4-large` embeddings, Resend, Vercel; Vitest and Playwright.

- `src/app`: routes (`discover`, `discoveries`, `collections`, `explore`, `recommend`, auth pages, `api/discover`).
- `src/features`: one folder per feature (auth, discovery-engine, discovery-ui, collections, explore, recommend).
- `src/lib/contracts`: the streamed discovery contract and route helpers the features share.
- `src/lib/db`, `src/lib/embeddings.ts`: Supabase clients and types, Voyage helpers.
- `src/components`: the film card with designed title cards, and the app shell.
- `supabase/migrations`: the schema; `scripts`: catalogue load, seeds, migrate, smoke; `data`: the catalogue and seeds.

Data model: `films` (100 films from Wikidata, Wikipedia and IMDb vote counts, with a 1024-dimension embedding); `profiles`; `conversations` → `messages` → `picks` (film, explanation, position); `collections` (owner, title, introduction, public flag, published date) → `collection_films` (note, position). RLS on every table; signed-out users have no access at all.

## Decisions

- Embeddings call Voyage's own endpoint (`api.voyageai.com`), not the MongoDB Atlas one in the preferences: the provided key is a Voyage key.
- D3: sign-up creates an already-confirmed account through the Supabase admin API, because the free Resend plan cannot email other people.
- D4: discovery is a streamed API (one film per line) checked against the shortlist before each film is sent, so the first film shows within seconds (2.6 s in the live test).
- D6: there is no film page; a film email links to the film's recommend card, a collection email to the collection in Explore.
- Films already shown never repeat in a conversation, even when asked again.
- Explore and Recommend show published collections only.
- Commons images load as plain lazy images with a thumbnail width; 78 of 100 films use the designed title card.
- Sign-out is a POST, so a prefetch can never sign anyone out.
- Vercel's own login gate (Deployment Protection) is off; the app's sign-in wall protects every page.

## How it was built

With Claude Code and the agentic development toolkit: a foundation and an approved spec (docs/SPEC.md), with four preparation tasks in the background (scaffold, the 100-film catalogue, a discovery pilot, connectivity); a clickable prototype (docs/prototype.html) adopted as the visual reference; an approved plan (docs/PLAN.md). Wave 0 ran 4 tasks sequentially (dependencies, data, auth, shell). Wave 1 ran 4 lanes in parallel, each an `implementer` subagent in its own git worktree, merged one by one through `check-plan --lane`, `verify:fast` and the task's own check; one lane was merged in polish after a file rename. A security review of wave 0 and a code review of wave 1 found two critical issues (an open redirect after sign-in, and Enter removing a film in the collection editor), both fixed in polish.

## Limitations and next steps

- Not built (stretch, cut by the 10-minute time-box): `s-journey-e2e` (the whole demo path in a browser at 375 px and 1440 px, R12's acceptance run), `s-discovery-eval`, `s-loading-states`.
- Real email delivery is unverified: `RECOMMEND_TEST_TO` was not set, and the free Resend plan delivers only to the account owner's address (A1).
- Open review findings (minor): no rate limiting or bot check on sign-up and sign-in; a member can set their collection's publish date directly and pin it to the top of Explore.
- The live discovery tests depend on the model and may occasionally fail when Claude or Voyage is slow.
- "Try again" after a failed discovery may store the request twice.
- When every film has been shown, a turn returns no films.
- Creating a collection and adding its films are two inserts without a transaction (cleanup is best effort).
- The navigation streams in after first paint.
- The Vercel project is not connected to GitHub (pushes do not deploy by themselves); `.env.example` is missing; two older Supabase projects (`telescope-small`, `telescope-rehearsal`) remain in the account.
- The catalogue is 100 films, weighted to the 1960s, with none from the 2020s (A3). IMDb data is for non-commercial use.
