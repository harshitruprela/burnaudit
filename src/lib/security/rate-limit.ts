import { createClient } from "@supabase/supabase-js";

interface Bucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Sliding-window per-IP rate limiter (in-memory per runtime instance).
 * Paired with the shared Supabase daily spend ledger for LLM cost safety.
 */
export function checkIpRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const bucket = ipBuckets.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    ipBuckets.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  ipBuckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

// Hard daily spend ceiling strictly under $5.00/day ($0.50 safety buffer)
export const DAILY_LLM_SPEND_CAP_USD = 4.5;

const memorySpendByDay = new Map<string, number>();

function getUtcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function getServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function getDailyLlmSpendUsd(dayKey = getUtcDayKey()): Promise<number> {
  const mem = memorySpendByDay.get(dayKey) ?? 0;
  const supabase = getServiceSupabase();
  if (!supabase) return mem;

  try {
    const { data, error } = await supabase
      .from("daily_llm_spend")
      .select("spent_usd")
      .eq("day", dayKey)
      .maybeSingle();

    if (error || !data) return mem;
    const dbVal = Number(data.spent_usd ?? 0);
    const maxVal = Math.max(mem, Number.isFinite(dbVal) ? dbVal : 0);
    memorySpendByDay.set(dayKey, maxVal);
    return maxVal;
  } catch {
    return mem;
  }
}

export async function recordLlmSpendUsd(
  deltaUsd: number,
  dayKey = getUtcDayKey(),
): Promise<number> {
  if (!Number.isFinite(deltaUsd) || deltaUsd <= 0) {
    return getDailyLlmSpendUsd(dayKey);
  }
  const current = await getDailyLlmSpendUsd(dayKey);
  const next = current + deltaUsd;
  memorySpendByDay.set(dayKey, next);

  const supabase = getServiceSupabase();
  if (supabase) {
    try {
      await supabase.from("daily_llm_spend").upsert(
        {
          day: dayKey,
          spent_usd: next,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "day" },
      );
    } catch {
      // In-memory ledger still enforces the cap within this instance
    }
  }
  return next;
}

export function resetSpendLedgerForTests(): void {
  memorySpendByDay.clear();
  ipBuckets.clear();
}
