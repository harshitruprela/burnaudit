# Unit Economics — BurnAudit

## 1. Value of a Converted Customer to Meterline
Assume Meterline targets Series A–B SaaS teams with **$12,000/month** average pre-optimisation LLM spend. After BurnAudit recommends right-sizing and caching/batching, their optimised spend drops to **~$5,000/month** (`$60,000/year`) routed through Meterline.

- **Gross API Spend Routed via Meterline:** `$60,000 / year` (`$5,000 / month`)
- **Meterline Net Margin (after committed wholesale discounts + gateway infra):** Assume Meterline buys bulk capacity at ~32%–35% off list, passes **20% off list** to the customer, and spends ~3% of GMV on routing gateway compute/support, yielding a **12% net gross margin** on customer spend.
- **Annual Gross Profit per Customer:** `$60,000 × 12% = $7,200 / year` (`$600 / month` gross profit).
- **Customer Lifetime:** With sticky API gateway integration and multi-year committed-capacity contracts, assume a conservative **24-month average lifetime** (50% annual logo/net retention beyond year 1, or ~4.1% monthly churn).
- **Customer Lifetime Value (LTV):** `$7,200 × 2 years = $14,400` gross profit per converted customer (`$120,000` cumulative GMV).

## 2. Customer Acquisition Cost (CAC) by GTM Channel
For a self-serve lead-gen calculator plus founder-led sales follow-up:
- **Hacker News / Organic Community Posts:** ~$0 ad spend; ~10 hours founder/eng time (`~$100/hr` loaded = `$1,000`) producing ~80 audits and ~2 paying customers → **~$500 CAC**.
- **Public `/r/[id]` OG Viral Sharing Loop:** Marginal cost is Vercel + Supabase + Resend free/pro tiers (`<$0.05` per report) and Gemini intake (`~$0.004` per AI parse, capped at `$4.50/day`) → **~$30–$80 CAC**.
- **Targeted Founder Outbound (30 Series A Eng Leads/mo):** ~8 hours research + 15-min review calls (`$800` time) converting 1–2 customers → **~$600–$800 CAC**.
- **Sales-Assisted Onboarding Cost (AE/SE time on discovery calls):** At 4 discovery calls (`30 min` each = `2 hrs` at `$120/hr` = `$240`) per closed customer, blended **fully-loaded CAC is ~$850–$1,100**, giving an **LTV:CAC ratio of ~13:1 to 17:1** and **CAC payback in < 2 months**.

## 3. Required Funnel Conversion Rates
Every visitor who completes a high-savings (`>$1,000/mo`) audit enters the Meterline funnel:
- **Target Funnel:**
  - `1,000` monthly visitors
  - `35%` calculate a report → `350` completed audits
  - `25%` of completed audits identify `>=$1,000/mo` savings and save/email → `88` high-savings leads
  - `20%` of high-savings leads book a Meterline call → `17.5` calls booked (`5%` of all completed audits)
  - `25%` of booked calls convert to paying Meterline customers → **`4.4` new customers/month**
- **Profitability Floor:** Even at a much worse **10% report→lead × 10% lead→call × 15% call→close** (`0.15%` overall audit-to-customer), acquiring 1 customer from `667` audits costs `~$2.70` in Gemini API fees + `~$300` in sales call time = **`~$303` marginal CAC** against `$14,400` LTV—staying overwhelmingly profitable as long as average customer spend exceeds `$1,500/mo`.

## 4. Path to $1M ARR in 18 Months
Meterline recognizes **$7,200/year gross profit** (or **$60,000/year gross revenue / ARR** if booked on gross routed spend; using **net revenue / ARR = $7,200/customer/year** is the stricter, honest test!):
- **Target:** `$1,000,000` net ARR ÷ `$7,200` net ARR per customer = **~139 active paying customers** by Month 18 (or **~17 customers** if measured on gross routed spend—we plan for the harder **139-customer net ARR** bar).
- **What must be true:**
  1. **Traffic & Viral Loop:** Scale from `1,000` to `4,000` monthly BurnAudit sessions by Month 6 via `k >= 0.25` public `/r/[id]` link sharing + monthly *LLM Waste Index* PR releases (~`55,000` cumulative audits over 18 months).
  2. **Funnel Conversion:** Sustain `>= 22%` audit→saved lead, `>= 15%` high-savings lead→call booked, and `>= 20%` call→paid close (`~8–10` net new customers/month by Month 9).
  3. **Retention:** Keep annual net dollar retention `>= 105%` as customers grow token volume so early cohorts don't churn faster than new leads close.
