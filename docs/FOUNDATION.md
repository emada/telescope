# TeleScope: Foundation
Approving this authorises only the preparation below; not the spec, the plan or any feature.

## Vision and users
TeleScope is a conversational film discovery app: people describe a film experience in their own words and get a few films that fit, each with an explanation. It is about discovery, not accumulation, and favours hidden gems over popularity. Users are the curious viewer and the curator; "The same person can be both." [you said]

## Capabilities (high level)
- Describe a film experience in natural language; get a small selection, each film with why it fits. [you said]
- Refine the request conversationally. [you said]
- Turn found films into a collection, private or published to the community. [you said]
- Explore collections published by others. [you said]
- Recommend a film or a public collection to a friend by email. [you said]

## Scope and constraints
- Out: viewing history, ratings and personalisation over time, watchlists, streaming availability, social networking features. [you said]
- The AI only recommends films from TeleScope's own catalogue, never invented titles; every pick links to a real record (year, director, source). [known pattern]
- Catalogue size: **100 films**, mostly lesser-known, varied in country and decade, with a few well-known titles for contrast. [you said: "make it 100"]

## Infrastructure, integrations and data
- Hosting: Vercel, deployed from `main`; data in a Supabase project. No other provider. [known pattern]
- Catalogue sources, built offline by a script and loaded into Supabase: [suggestion]
  - Wikidata: title, year, director, country, language, genre (CC0).
  - Wikipedia: plot / summary text, attributed (CC BY-SA); the text the AI reasons over.
  - IMDb non-commercial datasets: vote counts only, as the obscurity ("hidden gem") signal.
- Discovery: the request is embedded (Voyage) and matched in pgvector to a shortlist; Claude picks about 5, favouring less-known films, and explains each; refinement sends the conversation and films already shown. Matching stays even at 100 films so a larger catalogue needs no redesign. [suggestion]
- Images: Wikimedia Commons posters or stills where free to use, otherwise a designed title card; no TMDB. [suggestion]

## Authentication (high level)
Email sign-in. Published collections are viewable without an account (so a friend's link works); saving and publishing need an account. [suggestion]

## Risks
- Catalogue quality: Wikipedia text depth varies; with 100 films, the selection decides whether results surprise. Tested by p-catalogue and p-discovery-pilot.
- Email: Resend free plan delivers only to the account owner's address, so the recommendation email can be demonstrated only to the owner's inbox. [you said: "i'm using free version of resend and it only accepts emails to myself"]
- Latency: a full Claude answer may take 5–10 s; results should appear progressively.
- Licence: IMDb datasets are non-commercial only; fine for this demo, not for a commercial launch.

## Credentials and external dependencies (names only)
- `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, `RESEND_API_KEY`: in `.env.local` (git-ignored) locally [you said: "credentials in .env.local"]; Vercel environment variables when deployed.
- A Supabase project and a Vercel project linked to the GitHub repository; `supabase`, `vercel` and `gh` CLIs signed in.

## Preparation
Never print a credential value; tasks read keys from `.env.local` only to call the APIs. Nothing is provisioned and nothing incurs cost beyond API calls for at most 100 films.

```json
[
  {
    "id": "p-bootstrap",
    "title": "Scaffold the stack, with the three project scripts",
    "owns": ["*"],
    "output": "the bootstrap of bootstrap.md, verify:fast and verify:full passing; .gitignore keeps ignoring .env*",
    "check": "npm run verify:fast",
    "invalidated_if": "the stack changes",
    "budget_min": 10
  },
  {
    "id": "p-catalogue",
    "title": "Acquire the 100-film catalogue from Wikidata, Wikipedia and IMDb",
    "owns": ["data/catalogue"],
    "output": "a re-runnable acquisition script and data/catalogue/films.json with 100 films (title, year, director, country, language, genres, Wikipedia plot or summary text with source URL, IMDb id and vote count, Commons image URL where free), plus REPORT.md on coverage, text quality and the obscurity spread",
    "check": "films.json has exactly 100 films and at least 90 have plot or summary text of 500+ characters",
    "invalidated_if": "the catalogue sources or size change",
    "budget_min": 25
  },
  {
    "id": "p-discovery-pilot",
    "title": "Feasibility of embedding match plus Claude selection and explanation",
    "owns": ["experiments/discovery"],
    "output": "a script that embeds a small sample of real films with voyage-4-large, matches the two example requests from the brief (initial and refined), and asks Claude to pick and explain; REPORT.md with picks, explanations and timings, or 'blocked' with the reason if a key is missing",
    "check": "experiments/discovery/REPORT.md exists and holds results or a blocked reason for both requests",
    "invalidated_if": "the discovery approach changes",
    "budget_min": 20
  },
  {
    "id": "p-connectivity",
    "title": "Check CLI sign-ins and credential presence",
    "owns": ["experiments/connectivity"],
    "output": "REPORT.md stating for supabase, vercel and gh whether each is signed in, and for each of ANTHROPIC_API_KEY, VOYAGE_API_KEY, RESEND_API_KEY whether it is present in .env.local, never printing a value",
    "check": "experiments/connectivity/REPORT.md exists and covers all six items",
    "invalidated_if": "the stack or the credential list changes",
    "budget_min": 5
  }
]
```
