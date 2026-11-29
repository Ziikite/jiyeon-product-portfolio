import { createHash } from "node:crypto";

// Fixed-window limits per visitor. With Upstash Redis configured (Vercel Marketplace), counts are shared
// across all serverless instances; without it, each instance counts in memory (best effort only).
// Put a Vercel WAF rate-limit rule on /api/chat as the first line of defence (see README).

type Window = { name: string; seconds: number; limit: number };

function positiveInt(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function windows(): Window[] {
  return [
    { name: "m", seconds: 60, limit: positiveInt(process.env.CHAT_RATE_LIMIT_PER_MINUTE, 6) },
    { name: "d", seconds: 86_400, limit: positiveInt(process.env.CHAT_RATE_LIMIT_PER_DAY, 60) },
  ];
}

export function visitorKey(headers: Headers) {
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "unknown";
  // Only a hash of the address is kept, never the address itself.
  return createHash("sha256").update(`chat:${ip}`).digest("hex").slice(0, 32);
}

const memory = new Map<string, { count: number; resetAt: number }>();

function hitMemory(key: string, w: Window, now: number) {
  if (memory.size > 5000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  const k = `${w.name}:${key}`;
  const entry = memory.get(k);
  if (!entry || entry.resetAt <= now) {
    memory.set(k, { count: 1, resetAt: now + w.seconds * 1000 });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

async function hitRedis(key: string, ws: Window[], now: number): Promise<number[] | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const commands = ws.flatMap((w) => {
    const k = `chat:rl:${w.name}:${key}:${Math.floor(now / 1000 / w.seconds)}`;
    return [
      ["INCR", k],
      ["EXPIRE", k, String(w.seconds)],
    ];
  });
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: unknown }[];
    return ws.map((_, i) => Number(data[i * 2]?.result));
  } catch {
    return null; // Redis unreachable: fall back to the in-memory counter.
  }
}

export async function checkRateLimit(key: string): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const now = Date.now();
  const ws = windows();
  const counts = (await hitRedis(key, ws, now)) ?? ws.map((w) => hitMemory(key, w, now));
  for (let i = 0; i < ws.length; i++) {
    if (!Number.isFinite(counts[i]) || counts[i] > ws[i].limit) {
      const windowMs = ws[i].seconds * 1000;
      return { ok: false, retryAfter: Math.ceil((windowMs - (now % windowMs)) / 1000) };
    }
  }
  return { ok: true };
}
