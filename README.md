# BurnAudit — LLM API Cost Optimizer (by Meterline)

BurnAudit is a free, no-login web app that helps engineering leads and startup founders audit their monthly LLM API spend across six providers in under 60 seconds. Visitors describe their workload in plain English (or enter lines manually), get a non-double-counted savings breakdown across model right-sizing, prompt caching, batch pricing, routing, and Meterline's 20% committed capacity, and receive a shareable public report URL with a dynamic Open Graph card.

- **Live Deployed URL:** `[DEPLOYED_URL_HERE — deploy to Vercel and paste URL before submitting]`
- **Demo Video:** `[DEMO_VIDEO_URL_HERE — record 60–90s walkthrough on deployed URL]`

## Screenshots

- `[Screenshot 1: Hero & Plain-English Intake — add captured PNG from deployed URL]`
- `[Screenshot 2: Results Dashboard & Lever Waterfall Chart — add captured PNG from deployed URL]`
- `[Screenshot 3: Public Shareable Report /r/[id] & Dynamic OG Card — add captured PNG from deployed URL]`

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local` and fill in your credentials:
- `GEMINI_API_KEY`: Google AI Studio key (server-side only, for `/api/intake`)
- `GEMINI_MODEL`: Defaults to `gemini-4-hydrogen`
- `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`: Supabase project URL and service-role key (run `supabase/schema.sql` in Supabase SQL Editor first)
- `RESEND_API_KEY` & `RESEND_FROM_EMAIL`: Resend API key and verified sender address
- `NEXT_PUBLIC_APP_URL`: Public URL of your deployment (used in emails & OG metadata)

*(Local dev works without external keys: AI intake gracefully falls back to the manual form, and reports store in memory until Supabase/Resend keys are added.)*

### 3. Run locally
```bash
npm run dev
```

### 4. Verify lint, types, tests, and build
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 5. Deploy (Vercel)
1. Import the GitHub repository into Vercel.
2. Add the environment variables from `.env.example` in Vercel Project Settings.
3. Run `supabase/schema.sql` in your Supabase SQL Editor.
4. Deploy `main`.

## Decisions (5 Key Trade-Offs)

1. **Sequential lever waterfall over independent percentages:** Computing caching, batch, and routing independently against the user's current model inflates fake savings ("double-counting"). I chose a strict sequential order (`downgrade -> caching -> batch -> routing -> Meterline 20%`) where each lever operates only on remaining spend; the trade-off is slightly lower headline numbers, but engineers trust the math.
2. **Gemini used strictly for structured intake, never for cost math:** Early prototypes let the LLM estimate prices, which produced plausible-looking wrong numbers. Restricting Gemini to JSON workload parsing (validated with Zod + `inferredFields`) keeps recommendations 100% deterministic and lets the app work identically even when AI is offline or capped.
3. **Custom CSS/SVG lever chart & system fonts over Recharts + Google Fonts:** Importing `recharts` and external web fonts hurts mobile Lighthouse FCP/bundle size and breaks offline builds. Custom semantic HTML/CSS bars and system font stacks load instantaneously and guarantee `next build` works deterministically in CI.
4. **Per-task capability matrix (`tiersByTask`) over a single global quality score:** A model like `DeepSeek-V4-Pro` (80.6% SWE-bench) is frontier-grade for code generation but mid-tier for open-ended chat, while `Ministral 3 3B` works for tagging yet breaks agentic tool calls. Per-task tiers require manual curation (`MODEL_TIERS.md`) but prevent embarrassing downgrade recommendations.
5. **Server-side audit recomputation on report save:** Accepting pre-calculated savings from the browser in `POST /api/reports` would let anyone forge a `$100k/mo` viral OG card. Re-running `evaluateWorkload()` on the server adds negligible latency (<1ms) and keeps public `/r/[id]` pages tamper-proof.
