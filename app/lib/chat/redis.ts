// Minimal Upstash Redis REST client shared by the rate limiter and the question log.
// Reads the Vercel Marketplace names (KV_REST_API_*) or Upstash's own (UPSTASH_REDIS_REST_*).

export function redisConfigured() {
  return Boolean(
    (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN),
  );
}

/** Runs commands in one round trip. Returns each command's result, or null when Redis is unset or unreachable. */
export async function redisPipeline(commands: string[][], timeoutMs = 2000): Promise<unknown[] | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: unknown }[];
    return data.map((d) => d?.result);
  } catch {
    return null;
  }
}
