# Go-To-Market Plan — BurnAudit

## 1. Exact Target User
**VP of Engineering, Head of Platform, or Staff AI Engineer at a Series A–B B2B SaaS company ($2M–$20M ARR, 20–120 employees)** that shipped AI features into production over the last 6–12 months and now spends **$5,000–$40,000/month** across OpenAI or Anthropic APIs. They are technical enough to distrust generic marketing calculators, own the cloud/API budget alongside their CTO, and do not have two spare sprint weeks to benchmark 18 models manually.

## 2. The Trigger Moment
They need BurnAudit right after **finance or the CTO flags the monthly AI invoice** during a board-prep or gross-margin review—typically when an AI feature moves from beta to 100% of seats and LLM COGS jumps 3x month-over-month, compressing product gross margins below 70%. That week, they search: `"reduce OpenAI API bill without switching"`, `"Claude vs Gemini cost calculator"`, `"LLM prompt caching ROI"`, and `"cheaper model for classification than GPT-6"`.

## 3. Where They Spend Time Online
- **Newsletters & Blogs:** *The Pragmatic Engineer* (Gergely Orosz), *Latent Space* (swyx), *Simon Willison's Weblog*, and *Ben's Bites* Pro.
- **Communities & Forums:** **Hacker News** (`Show HN` threads on LLM infra/evals), **Latent Space Discord** (`#llm-ops` and `#cost-latency`), **r/LocalLLaMA**, and **MLOps Community Slack** (`#deployments-and-infra`).
- **X (Twitter) Lists:** AI infra founders, Vercel/Modal/Together AI engineering threads, and open-source eval accounts (Artificial Analysis, LMSYS).

## 4. First 100 Users in 30 Days ($0 Paid Budget)
1. **Days 1–7 — "Show HN" + Interactive Tear-Downs (Target: 40 users):** Publish a data-backed post (*"We audited 10 common SaaS LLM stacks against Dec 2026 pricing—here's why prompt caching isn't enough when you're on the wrong model"*) linking directly to BurnAudit with pre-loaded presets. Answer every comment in the thread with transparent math from `PRICING_SOURCES.md`.
2. **Days 8–16 — Community & Open-Source PR Distribution (Target: 25 users):** Share an open-source TypeScript pricing-diff snapshot in Latent Space Discord and MLOps Slack (`#llm-ops`), inviting engineers to drop their plain-English stack and verify our `MODEL_TIERS.md` placements.
3. **Days 17–24 — Niche Newsletter Sponsorship Swaps & Founder Posts (Target: 20 users):** Pitch 3–4 mid-sized AI engineering newsletters (*Latent Space*, *Ahead of AI*, *TLDR AI*) with a one-paragraph free resource blurb rather than a paid ad, paired with 5–6 LinkedIn/X teardown cards generated using BurnAudit's own `/r/[id]` OG images.
4. **Days 25–30 — Direct Warm Outbound to Public AI Builders (Target: 15 users):** Message 30 recently funded Series A engineering leads hiring for "AI Engineer" or "LLM Platform" with a custom 30-second BurnAudit link estimating their public feature's spend.

## 5. Distribution Channel Only Meterline Could Use
**Meterline's Gateway Telemetry & "Overpay Alert" Loop:** Because Meterline already operates an API routing gateway, it sees aggregate token shapes across real production workloads (e.g., *"68% of classification calls under 800 tokens are still sent to flagship models without cache headers"*). Only Meterline can publish an anonymised monthly **LLM Waste Index** backed by live gateway traffic and embed BurnAudit directly into Meterline's onboarding flow—letting prospects verify their exact savings before committing capacity, and sending automated re-audit links whenever a provider drops prices.

## 6. What Good Week-1 Numbers Look Like
- **250+** unique visitors (from HN + X + Discord)
- **80+** completed cost calculations (`>= 32%` visitor-to-calculation rate)
- **20+** saved/emailed reports or shared `/r/[id]` URLs (`>= 25%` calculation-to-share/save rate)
- **5+** high-savings (`>$1,000/mo`) leads requesting a Meterline architecture call.
