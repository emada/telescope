# Connectivity check (p-connectivity)

Run 2026-12-18 ~02:50 UTC. No credential value was read into output or written here.

| Item | Probe | Result |
|---|---|---|
| supabase CLI | `supabase projects list` exit code | installed, NOT signed in |
| vercel CLI | `vercel whoami` exit code | installed, NOT signed in |
| gh CLI | `gh auth status` exit code | installed, signed in |
| ANTHROPIC_API_KEY | non-empty `KEY=` line in repo-root `.env.local` | present |
| VOYAGE_API_KEY | non-empty `KEY=` line in repo-root `.env.local` | present |
| RESEND_API_KEY | non-empty `KEY=` line in repo-root `.env.local` | present |

Keys were checked for presence only, not validity (no API call made).

To fix: `supabase login` and `vercel login` (interactive, human must run them).
