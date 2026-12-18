# TeleScope: demo script (about 4 minutes)

App: https://telescope-emada1.vercel.app

## 1. Hook (≈30 s)

"Film platforms sort by genre and popularity. But when you want something like 'people who walk away from ordinary life, philosophical, not motivational', search gives you nothing. TeleScope understands that kind of request, and explains its picks."

## 2. Live journey (≈2.5 min)

1. **Sign up** (`/sign-up`): email, password, display name. *Say:* "No email confirmation: you are in at once." *Audience sees:* the Discover screen.
2. **Ask** (`/discover`): type "Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films." *Say:* "It searches by meaning, then Claude chooses and explains." *Audience sees:* films arriving one by one, each with "why it fits", the first within a few seconds.
3. **Refine** (same thread): "Something more introspective, less adventurous, and preferably European." *Audience sees:* new, mostly European films, none repeated.
4. **Collect**: tick 3 films, then "Add to collection" (`/collections/add`). Give it a title. *Say:* "The notes start from the AI's explanation; I make them mine." *Audience sees:* the collection editor with the 3 films and their notes.
5. **Publish** (`/collections/<id>`): edit a note, then Publish. *Audience sees:* the status change to published.
6. **Explore** (`/explore`): *Say:* "Other people's perspectives sit beside mine." *Audience sees:* the new collection first, above the 3 seeded ones.
7. **Recommend**: open the collection, "Recommend this collection", enter an address and send. *Say:* "On the free email plan this only reaches my own inbox." *Audience sees:* "Sent." (use the Resend account owner's address).
8. **Discoveries** (`/discoveries`): *Audience sees:* the conversation saved, ready to reopen.

## 3. Differentiator (≈20 s)

"AI that understands what you mean and explains its choices, plus people who curate and share. It favours hidden gems: the picks lean to films with few IMDb votes."

## 4. How it was built (≈40 s)

"Spec and plan first, approved by me. Then a foundation wave, and four feature lanes built in parallel by agents in separate git worktrees, each merged only after its own checks passed. Security and code reviews found two real bugs, fixed before release."

## 5. Limitations (≈15 s)

"Email reaches only my own address on the free plan. The full browser test of this journey was cut for time. There's no rate limiting on sign-up yet."

## 6. If the live demo fails

- Discovery slow or failing: press "Try again"; otherwise open `/discoveries` and reopen an earlier conversation.
- Email refused: show the "Not sent" message and move on.
- Site down: `npm run dev` locally with `.env.local`, at http://localhost:3000.

## 7. Likely questions

- **Where do the films come from?** 100 real films from Wikidata, Wikipedia plot text and IMDb vote counts, built offline by a script.
- **Can the AI invent a film?** No: every pick must be in the shortlist from our catalogue, checked before it is shown.
- **Why only 100 films?** A demo-sized catalogue; the search already uses vector matching, so a larger one needs no redesign.
- **Is my data private?** Every table has row-level security: private collections and conversations are visible only to their owner.
