# TeleScope: Spec
*Film experience beyond the obvious.* Builds on docs/FOUNDATION.md (approved); where they differ, this spec governs.

## Problem / user need
Film platforms are organised around genres, popularity and ratings. People often look for something harder to name: an atmosphere, a philosophical theme, an emotional experience, a way of telling a story. Conventional search does not understand those requests, and good finds are lost between one search and the next. [you said: "Conventional search does not understand those requests"]

## Users and roles
- One role, **Member**: the curious viewer and the curator are the same account. Every page requires sign-in, including links shared by email; a signed-out visitor is sent to sign-in, then on to the requested page. This replaces the foundation's public viewing of published collections. [you said: "Members only"]
- A member edits, publishes, unpublishes and deletes only their own collections; a private collection is never visible to anyone else. [known pattern]

## Key user journey (demo path)
1. Sign up.
2. Ask: "Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films."
3. See about 5 films, each with why it fits.
4. Refine: "Something more introspective, less adventurous, and preferably European."
5. Save chosen films into a new collection, with notes.
6. Publish it.
7. Find it in Explore beside the seeded collections.
8. Recommend it by email to yourself.

[you said: "Full journey (Recommended)"]

## Scope
**In:** user accounts; conversational discovery over a catalogue of 100 real films (Wikidata, Wikipedia, IMDb); saved discoveries; private and public collections; community exploration; recommendation to a friend by email; a cinematic experience on desktop and mobile. [you said]
**Out:** viewing history, ratings and personalisation over time; watchlists; streaming availability; social networking features (also moderation, comments, likes, follows); a separate film detail page; a per-film "saved" list. [you said]

## Requirements
- **R1.** Sign-up with email, password and a display name (shown as curator on published collections); no email confirmation step, because the email plan cannot reach other people. *Acceptance:* a new account is signed in immediately after sign-up. [suggestion: the email-only alternatives cannot reach new users on the free Resend plan]
- **R2.** Every page requires sign-in. *Acceptance:* a signed-out request to any page, including a collection link, redirects to sign-in and, after sign-in, to the requested page. [you said: "Members only"]
- **R3.** Discovery: a free-text request returns 3–5 catalogue films, each with title, year, director, country, an image or designed title card, and a 2–3 sentence explanation tied to the request; selection favours less-known films unless the request asks otherwise. *Acceptance:* the demo request returns 3–5 films, each matching a catalogue record and with a non-empty explanation; the first film appears within 10 s. [known pattern]
- **R4.** Only catalogue films are ever shown; the AI never invents a title. *Acceptance:* every film in every discovery response matches a record in the catalogue (tested with the AI response mocked to include an unknown title, which is discarded). [known pattern]
- **R5.** Refinement: a follow-up message refines the request; new picks respect the added constraints and do not repeat films already shown in the conversation unless asked. *Acceptance:* after the demo refinement, most picks are European films and none repeats an earlier pick. [you said: "Something more introspective, less adventurous, and preferably European."]
- **R6.** Discoveries: every conversation is saved automatically and listed newest first; reopening one shows its requests and films with explanations, and the conversation can continue. *Acceptance:* after sign-out and sign-in, the conversation is listed, reopens intact and accepts a new message. [you said: "Conversations are discoveries (Recommended)"]
- **R7.** Collections: from a discovery, select films and add them to a new or existing collection; a collection has a title, an introduction, and per film a curator note prefilled with the AI explanation and editable. *Acceptance:* a collection created from 3 selected films shows those 3 films with their notes, and an edited note persists. [suggestion: the prefilled note makes curating fast]
- **R8.** Ownership: only the owner can change or see a private collection. *Acceptance:* a second member requesting another member's private collection gets "not found", and cannot change any collection that is not theirs. [known pattern]
- **R9.** Visibility: collections are private by default and can be published or unpublished. *Acceptance:* publishing makes the collection appear in Explore; unpublishing removes it. [you said: "Keep the collection private or publish it to the community."]
- **R10.** Explore: published collections from all members, newest first, each with curator display name, title, introduction, film count and an image strip; opening one shows its films and notes. Seeded with 3 collections from 2 demo curators. *Acceptance:* a fresh install shows the 3 seeded collections; a newly published one appears first. [suggestion: an empty community kills the demo]
- **R11.** Recommend a film or a public collection: enter a friend's email and an optional message; an email is sent with the message and a link. A failed send shows a clear error. *Acceptance:* an email to the account owner's address arrives with the link; an invalid address is rejected before sending; a send failure shows an error, not a success. [you said: "it only accepts emails to myself"]
- **R12.** Cinematic experience: dark, image-led, responsive. *Acceptance:* the demo path completes at 375 px and 1440 px widths with no horizontal scrolling. [you said: "A cinematic experience on desktop and mobile."]

## Differentiator
TeleScope joins AI that understands what you mean and explains its choices with people who curate and share their own perspectives. It favours hidden gems over popularity. [you said: "It favours hidden gems over popularity."]

## Open questions and assumptions
- **A1.** Email delivery: on the free Resend plan, recommendations reach only the account owner's address; recommending to a real friend needs a verified sending domain later. Affects R11. [you said: "i'm using free version of resend and it only accepts emails to myself"]
- **A2.** The `supabase` and `vercel` CLIs are not signed in, and whether the Supabase and Vercel projects exist is unconfirmed. The human runs `supabase login` and `vercel login`; creating any missing project needs the human's approval during planning. Affects deployment and all stored data. [finding: p-connectivity: both CLIs failed their sign-in checks; gh is signed in; all three keys are present in .env.local]
- **A3.** The catalogue is 100 films, mostly lesser-known, chosen by the acquisition script; whether results surprise depends on that selection, still being checked by p-catalogue and p-discovery-pilot. Affects R3 and R5. [you said: "make it 100"]
