-- BurnAudit Supabase Schema
-- Run this in your Supabase SQL Editor before deploying.

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  workload_lines jsonb not null,
  audit_summary jsonb not null,
  monthly_savings_usd numeric(12, 2) not null,
  annual_savings_usd numeric(12, 2) not null
);

create table if not exists public.leads (
  id bigint generated always as identity primary key,
  report_id text references public.reports(id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  intent text not null default 'save_report',
  created_at timestamptz not null default now()
);

create table if not exists public.daily_llm_spend (
  day date primary key,
  spent_usd numeric(10, 6) not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_report_id on public.leads(report_id);
create index if not exists idx_leads_email on public.leads(email);

-- Enable RLS; server routes use SUPABASE_SERVICE_ROLE_KEY only.
alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.daily_llm_spend enable row level security;
