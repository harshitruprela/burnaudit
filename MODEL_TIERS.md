# Model Quality Tiers

BurnAudit maps every model in the catalog to one of four capability levels per task type:

- `frontier`: Suitable when the user requires **"must stay frontier"** quality.
- `balanced`: Suitable for **"good enough is fine"** (and **"cheapest that works"**).
- `economy`: Suitable only for **"cheapest that works"** on bounded tasks.
- `unsuitable`: Excluded from automatic downgrade recommendations for that task type to prevent silent quality regressions.

When recommending a model downgrade, the engine selects the **cheapest model whose tier meets or exceeds the user's selected quality requirement** for that specific task type.

## Primary Benchmark & Documentation Sources

- **Artificial Analysis Intelligence Index (v5.0+):** https://artificialanalysis.ai/leaderboards/models — composite coding, reasoning, science, and knowledge index (e.g., Claude Opus 5.5 ~59.1, Gemini 4 Carbon ~60.1, GPT-6.2 Astra ~62.2, GPT-6.2 Sol ~57, Claude Sonnet 5.5 ~55, Gemini 4 Hydrogen ~54, DeepSeek V4.1 Flash ~32).
- **LMSYS Chatbot Arena:** https://lmarena.ai — human preference Elo for conversational quality, instruction following, and tone.
- **SWE-bench Verified:** https://www.swebench.com — autonomous multi-file code resolution (e.g., DeepSeek-V4-Pro 80.6%).
- **Provider Model Documentation:**
  - OpenAI Models & Pricing: https://openai.com/api/pricing
  - Anthropic Claude 5.5 Docs: https://claude.com/pricing
  - Google Gemini 4 Docs: https://ai.google.dev/gemini-api/docs/pricing
  - Mistral AI Models: https://mistral.ai/pricing
  - DeepSeek V4 Docs: https://api-docs.deepseek.com/quick_start/pricing
  - Together AI Model Catalog (Llama 4 Maverick/Scout, Qwen4-Max): https://www.together.ai/pricing

## Quality Tier Matrix by Task Type

| Model | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-step |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| **Claude Opus 5.5** | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| **Gemini 4 Carbon** | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| **GPT-6.2 Sol** | `balanced` | `frontier` | `frontier` | `balanced` | `frontier` | `balanced` |
| **Claude Sonnet 5.5** | `balanced` | `frontier` | `frontier` | `balanced` | `frontier` | `balanced` |
| **Gemini 4 Hydrogen** | `balanced` | `frontier` | `frontier` | `balanced` | `frontier` | `balanced` |
| **GPT-6.1 Terra** | `balanced` | `frontier` | `balanced` | `balanced` | `balanced` | `balanced` |
| **DeepSeek-V4-Pro** | `balanced` | `frontier` | `frontier` | `frontier` | `balanced` | `balanced` |
| **Mistral Large 4** | `balanced` | `frontier` | `frontier` | `balanced` | `balanced` | `balanced` |
| **Qwen4-Max** | `balanced` | `frontier` | `balanced` | `balanced` | `balanced` | `balanced` |
| **Llama 4 Maverick** | `economy` | `balanced` | `balanced` | `economy` | `balanced` | `economy` |
| **DeepSeek-V4.1-Flash** | `economy` | `balanced` | `balanced` | `economy` | `balanced` | `economy` |
| **Gemini 3.1 Flash-Lite** | `economy` | `balanced` | `balanced` | `economy` | `balanced` | `economy` |
| **Mistral Small 4** | `economy` | `balanced` | `balanced` | `economy` | `economy` | `economy` |
| **Claude Haiku 5.5** | `economy` | `balanced` | `economy` | `economy` | `economy` | `economy` |
| **GPT-6 Luna** | `economy` | `balanced` | `economy` | `economy` | `economy` | `economy` |
| **Llama 4 Scout** | `economy` | `economy` | `economy` | `unsuitable` | `economy` | `unsuitable` |
| **Ministral 3 3B** | `unsuitable` | `economy` | `economy` | `unsuitable` | `unsuitable` | `unsuitable` |

## Where Engineering Judgment Was Applied

1. **Task-specific promotion for bounded tasks:** Mid-tier models (`GPT-6.2 Sol`, `Claude Sonnet 5.5`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `DeepSeek-V4-Pro`) score ~54–57+ on the Artificial Analysis Intelligence Index or >80% on SWE-bench Verified (`DeepSeek-V4-Pro`). On bounded tasks like **classification/extraction** and **summarisation**, they match flagship accuracy in practice, so we classify them as `frontier`-capable for those tasks even though `GPT-6.2 Astra` / `Claude Opus 5.5` / `Gemini 4 Carbon` remain the only `frontier` choices for open-ended **chat** and **agentic/multi-step** workflows.
2. **Minimum capability floor on complex tasks:** Even when a user selects `"cheapest that works"`, we mark `Ministral 3 3B` `unsuitable` for **chat**, **code generation**, **RAG/Q&A**, and **agentic/multi-step**, and `Llama 4 Scout` `unsuitable` for **code generation** and **agentic/multi-step**. Recommending a 3B edge model to replace a production coding or tool-calling agent would produce broken JSON/tool calls and destroy user trust.
3. **Coding exception for DeepSeek-V4-Pro:** Because DeepSeek-V4-Pro scores 80.6% on SWE-bench Verified, we rate it `frontier` for **code generation** while keeping it `balanced` for general **chat** and **agentic** tasks where its lower composite Intelligence Index (~29) reflects narrower general-world polish compared to Claude Opus 5.5 or GPT-6.2 Astra.
4. **Routing target pairing:** When modeling the **routing** lever (splitting easy traffic off a flagship/mid-tier model to a fast model), the engine pairs the primary model with the cheapest `economy`-capable model that is *not* `unsuitable` for that task type (e.g., `GPT-6 Luna` / `DeepSeek-V4.1-Flash` / `Claude Haiku 5.5`), rather than routing complex tasks to `Ministral 3 3B`.
