# Pricing Sources

All per-token list prices, prompt caching rates, and batch discounts used by BurnAudit's deterministic cost engine are traced to official provider pricing documentation checked on **2026-12-11**. All rates are USD per 1M tokens unless noted otherwise.

## OpenAI
- GPT-6.2 Astra (`gpt-6.2-astra`): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- GPT-6.1 Terra (`gpt-6.1-terra`): input $1.00 / output $5.00 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- Prompt caching (GPT-6.2 Astra): write $10.00 (30m) / read $0.40 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- Prompt caching (GPT-6.2 Sol): write $2.50 (30m) / read $0.10 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- Prompt caching (GPT-6.1 Terra): write $1.25 (30m) / read $0.05 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- Prompt caching (GPT-6 Luna): write $0.0625 (30m) / read $0.005 per 1M tokens — https://openai.com/api/pricing — checked 2026-12-11
- Batch API: 50% discount on standard input, cached input, and output tokens (24h window) — https://openai.com/api/pricing — checked 2026-12-11

## Anthropic
- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-11
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-11
- Claude Haiku 5.5 (`claude-haiku-5-5`, <=100K context tier): input $0.10 / output $0.50 per 1M tokens — https://claude.com/pricing — checked 2026-12-11
- Prompt caching (Claude Opus 5.5): write $5.00 (5m TTL) / read $0.20 per 1M tokens — https://claude.com/pricing — checked 2026-12-11
- Prompt caching (Claude Sonnet 5.5): write $2.50 (5m TTL) / read $0.10 per 1M tokens — https://claude.com/pricing — checked 2026-12-11
- Prompt caching (Claude Haiku 5.5, <=100K): write $0.125 (5m TTL) / read $0.01 per 1M tokens — https://claude.com/pricing — checked 2026-12-11
- Batch API: 50% discount on standard input, output, cache writes, and cache reads — https://www.anthropic.com/pricing — checked 2026-12-11

## Google (Gemini)
- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11
- Gemini 3.1 Flash-Lite (`gemini-3.1-flash-lite`): input $0.25 / output $1.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11
- Prompt caching (Gemini 4 Carbon, implicit): write $0.00 / read $0.20 per 1M tokens (95% discount) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11
- Prompt caching (Gemini 4 Hydrogen, implicit): write $0.00 / read $0.075 per 1M tokens (95% discount) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11
- Prompt caching (Gemini 3.1 Flash-Lite, implicit): write $0.00 / read $0.025 per 1M tokens (90% discount) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11
- Batch API: 50% discount on standard input and output tokens (24h target turnaround) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-11

## Mistral
- Mistral Large 4 (`mistral-large-4`): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-11
- Mistral Small 4 (`mistral-small-4`): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-11
- Ministral 3 3B (`ministral-3-3b`): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-11
- Prompt caching (Mistral Large 4): write $0.00 / read $0.07 per 1M tokens (10% of input) — https://mistral.ai/pricing — checked 2026-12-11
- Prompt caching (Mistral Small 4): write $0.00 / read $0.015 per 1M tokens (10% of input) — https://mistral.ai/pricing — checked 2026-12-11
- Prompt caching (Ministral 3 3B): write $0.00 / read $0.01 per 1M tokens (10% of input) — https://mistral.ai/pricing — checked 2026-12-11
- Batch API: 50% discount on standard list token rates — https://mistral.ai/pricing — checked 2026-12-11

## DeepSeek
- DeepSeek-V4-Pro (`deepseek-v4-pro`, off-peak standard rate): input $0.66 / output $1.98 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- DeepSeek-V4.1-Flash (`deepseek-flash`, off-peak standard rate): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- Prompt caching (DeepSeek-V4-Pro, automatic prefix hit): write $0.00 / read $0.022 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- Prompt caching (DeepSeek-V4.1-Flash, automatic prefix hit): write $0.00 / read $0.003 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- Note on lineup & peak windows: DeepSeek retired legacy `deepseek-chat` and `deepseek-reasoner` endpoints into its two active V4 models (`deepseek-v4-pro` and `deepseek-flash`). Peak hours (01:00–04:00 and 06:00–10:00 UTC Mon–Fri) are 2x off-peak rates; DeepSeek does not publish a separate 50% Batch API discount.

## Together AI (Hosted Open-Weight)
- Qwen4-Max (`Qwen/Qwen4-Max`, flagship open-weight): input $1.425 / output $4.275 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- Llama 4 Maverick (`meta-llama/Llama-4-Maverick-17B-128E-Instruct`, mid-tier): input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- Llama 4 Scout (`meta-llama/Llama-4-Scout-17B-16E-Instruct`, smallest/fast): input $0.18 / output $0.59 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- Prompt caching (Qwen4-Max, automatic serverless): write $0.00 / read $0.07125 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- Prompt caching (Llama 4 Maverick / Scout): not guaranteed on serverless endpoints (engine assumes no cache discount, i.e., read = standard input) — https://www.together.ai/pricing — checked 2026-12-11
- Batch API: 50% discount on eligible asynchronous JSONL batch jobs (24h window) — https://www.together.ai/pricing — checked 2026-12-11

## Meterline Committed Capacity
- Flat **20% discount** off published list price (assignment specification) applied after workload-level model, caching, batch, and routing optimizations.
