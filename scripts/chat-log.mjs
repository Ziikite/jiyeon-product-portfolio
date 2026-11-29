// Prints the anonymous question log kept in Upstash Redis (see app/lib/chat/questionLog.ts).
// Usage: npm run chat:log            → last 7 days
//        npm run chat:log -- 30      → last 30 days (max 90, the retention period)
//        npm run chat:log -- 30 csv  → same, as CSV (save with > questions.csv)
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
if (!url || !token) {
  console.error("Redis 변수가 없어요. .env.local에 KV_REST_API_URL / KV_REST_API_TOKEN을 넣어 주세요.");
  process.exit(1);
}

const days = Math.min(90, Math.max(1, Number(process.argv[2]) || 7));
const csv = process.argv[3] === "csv";

function dayKey(offset) {
  const kst = new Date(Date.now() + 9 * 3600_000 - offset * 86_400_000);
  return `chat:log:${kst.toISOString().slice(0, 10)}`;
}

const keys = Array.from({ length: days }, (_, i) => dayKey(i));
const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify(keys.map((k) => ["LRANGE", k, "0", "-1"])),
});
if (!res.ok) {
  console.error(`Redis 요청 실패: HTTP ${res.status}`);
  process.exit(1);
}
const data = await res.json();
const rows = data
  .flatMap((d) => d.result ?? [])
  .map((s) => {
    try { return JSON.parse(s); } catch { return null; }
  })
  .filter(Boolean)
  .sort((a, b) => b.t.localeCompare(a.t));

const kst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600_000).toISOString().slice(0, 16).replace("T", " ");

if (csv) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  console.log("time_kst,locale,ok,projects,question");
  for (const r of rows) console.log([kst(r.t), r.locale, r.ok, r.ids.join(" "), r.q].map(esc).join(","));
} else {
  console.log(`최근 ${days}일 질문 ${rows.length}개 (최신순, 한국 시간)\n`);
  for (const r of rows) {
    const flag = r.ok ? "" : " [답변 실패]";
    const ids = r.ids.length ? `  → ${r.ids.join(", ")}` : "";
    console.log(`${kst(r.t)}  ${r.locale}${flag}  ${r.q}${ids}`);
  }
}
