import { redisPipeline } from "@/app/lib/chat/redis";
import type { Locale } from "@/app/lib/i18n";

// Anonymous log of visitor questions, kept in Upstash Redis for RETENTION_DAYS.
// Stored: the question (contact details masked), time, locale, outcome and the project ids the answer linked.
// Never stored: IP address, visitor key, history, the AI answer. Read it with `npm run chat:log`.

export const RETENTION_DAYS = 90;
const KEY_PREFIX = "chat:log:"; // one list per day (KST), e.g. chat:log:2026-11-29

export type QuestionLogEntry = {
  t: string; // ISO time
  q: string; // masked question
  locale: Locale;
  ok: boolean; // false when the model call failed
  ids: string[]; // project ids that became links
};

// Masks contact details and long digit runs (phone, card, account numbers) before anything is stored.
export function maskPersonal(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[이메일]")
    .replace(/(?:\+?\d{1,3}[\s.-]?)?0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}/g, "[전화번호]")
    .replace(/\d(?:[\s-]?\d){8,}/g, "[숫자]");
}

function dayKey(date: Date) {
  const kst = new Date(date.getTime() + 9 * 3600_000);
  return `${KEY_PREFIX}${kst.toISOString().slice(0, 10)}`;
}

export async function logQuestion(entry: Omit<QuestionLogEntry, "t" | "q"> & { question: string }) {
  const now = new Date();
  const record: QuestionLogEntry = {
    t: now.toISOString(),
    q: maskPersonal(entry.question),
    locale: entry.locale,
    ok: entry.ok,
    ids: entry.ids,
  };
  const key = dayKey(now);
  await redisPipeline([
    ["RPUSH", key, JSON.stringify(record)],
    ["EXPIRE", key, String(RETENTION_DAYS * 86_400)],
  ]);
}
