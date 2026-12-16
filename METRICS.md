# Product Metrics — BurnAudit

## North Star Metric
**Qualified High-Savings Reports Shared or Saved per Week**
*(Definition: Weekly count of completed audits identifying `>= $1,000/month` in potential savings where the user either saves the report via email or generates/copies a public `/r/[id]` share link.)*

**Why this (and not DAU):** Engineers audit their LLM bill when an invoice spikes, before a board review, or when launching a major feature—maybe 2–4 times a year. Daily Active Users measures the wrong behavior and encourages nagging notifications. Qualified high-savings reports saved or shared directly measures both **user value delivered** (they trusted the breakdown enough to keep or send to a teammate) and **Meterline pipeline created** (only `>=$1,000/mo` waste converts profitably to committed capacity).

## 3 Input Metrics That Drive the North Star
1. **Intake-to-Calculation Completion Rate (`%`):** Share of visitors starting plain-English or manual entry who actually click **Calculate exact savings** (measures friction in token estimation and AI review UX).
2. **AI Review Edit-to-Dropoff Ratio:** How often AI-parsed lines are calculated without abandonment, plus fallback recovery rate when `/api/intake` fails or times out.
3. **Result-to-Share/Save Conversion Rate (`%`):** Share of completed audits (`>=$1,000/mo` savings) that convert into an emailed report or copied `/r/[id]` URL (measures trust in the math and viral loop velocity).

## What I Would Instrument First
Before adding page-view heatmaps or scroll tracking, instrument **four server/client funnel events** tied to an anonymous session ID:
1. `intake_submitted` (`mode: "ai" | "manual"`, `fallback_triggered: boolean`)
2. `audit_calculated` (`lines_count`, `current_spend_usd`, `monthly_savings_usd`, `savings_band`)
3. `report_saved` (`with_email: boolean`, `intent: "save_report" | "meterline_call" | "price_drop_alert"`)
4. `public_report_viewed` (`report_id`, `referrer_domain`)

## What Number Would Make Me Change Direction
If **Result-to-Share/Save Conversion on `>=$1,000/mo` audits stays below 8% after 200 completed audits** (or **booked-call conversion stays under 5% of saved high-savings leads**), the bottleneck is **output trust**, not top-of-funnel traffic. I would immediately pause acquisition and ship two trust fixes: (1) CSV usage import directly from OpenAI/Anthropic billing exports (eliminating manual token guesswork), and (2) the live side-by-side prompt spot-check so engineers see the cheaper model's actual output quality before sharing the report with their CTO.
