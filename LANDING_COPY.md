# Landing Copy — BurnAudit

## Hero Headline (9 words; limit <= 10)
Cut your LLM API bill without rewriting your app.

## Subheadline (20 words; limit <= 25)
Describe your models and monthly volume in plain English. Get an exact savings breakdown across six providers in sixty seconds.

## Primary CTA Copy
Audit my LLM spend

## Social Proof Block *(Mocked — labeled explicitly as sample estimates)*
- **$3,420/mo** — Sample savings for a 40k-chat + 200k-tag SaaS stack *(mocked sample)*
- **54%–78%** — Typical waste when classification runs on frontier models *(mocked sample)*
- **60 sec** — From plain-English paste to shareable savings URL

## FAQ (5 Questions)

1. **Is my data stored?**
   Nothing is stored while you edit or calculate costs—workload lines live in your browser's `localStorage`. Only if you click Save or Create Public Link do we store the workload numbers and savings breakdown (with email and company name stripped from the public URL).
2. **How accurate is this?**
   Every list price, cache hit/write rate, and batch discount comes directly from official provider pricing pages checked on December 11, 2026 (documented in `PRICING_SOURCES.md`). Cost math is 100% deterministic—no AI guesses numbers.
3. **Do you double-count caching, batch, and downgrade savings?**
   No. Levers run sequentially: model right-sizing first, then prompt caching on the recommended model, then batch pricing on remaining deferrable requests, then easy-request routing, and finally Meterline's 20% committed-capacity discount.
4. **What if the AI intake fails or misreads my prompt?**
   Every AI-inferred field is highlighted for your review before any calculation runs, and if the AI service times out, hits its daily cap, or returns invalid output, BurnAudit falls back cleanly to the manual workload builder.
5. **How does Meterline's 20% discount work?**
   Meterline aggregates committed API capacity across customers and pairs it with a routing gateway. For qualifying high-volume teams, that adds a flat 20% reduction on top of list-price optimisations.
