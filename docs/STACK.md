# Stack
For docs/FOUNDATION.md and docs/SPEC.md. Defaults from the human's preferences; changes give their reason.

| Field | Choice | Source |
|---|---|---|
| language | TypeScript | preference |
| framework | Next.js (App Router) | preference |
| generator | npx --yes create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --use-npm --import-alias "@/*" --disable-git --yes | preference |
| package manager | npm | preference |
| test runner | Vitest for unit and integration tests; Playwright for end-to-end tests | preference |
| lint | ESLint | preference |
| styling | Tailwind CSS, shadcn/ui, Lucide React | preference |
| host | Vercel, automatic deployment from main via GitHub integration; readiness via vercel inspect <deployment-url> --wait | preference |
| database | Supabase (PostgreSQL) | preference |
| orm / migrations | Supabase JS SDK, SQL migrations via Supabase CLI, no ORM | preference |
| auth | Supabase Auth (email sign-in), PostgreSQL Row Level Security | preference |
| email | Resend (free plan: delivers only to the account owner's address) | preference · human |
| llm provider | Anthropic (Claude API) | preference |
| embeddings | Voyage AI via MongoDB Atlas Model API | preference |
| embeddings endpoint | https://ai.mongodb.com/v1/embeddings | preference |
| embedding model | voyage-4-large | preference |
| vector storage | Supabase pgvector | preference |
| cli | vercel, supabase | preference |
| mcp servers | Vercel, Supabase, Resend | preference |
| credentials | local: .env.local (git-ignored); deployed: Vercel environment variables | preference · human |
