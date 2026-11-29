import { CHAT_LIMITS, type ChatTurn } from "@/app/lib/chat/limits";
import type { Locale } from "@/app/lib/i18n";

export type ChatRequest = { question: string; history: ChatTurn[]; locale: Locale };
type Result = { ok: true; value: ChatRequest } | { ok: false; code: "bad_request" | "too_long" };

// Strips control characters except newline and tab.
function clean(text: string) {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

export function parseChatRequest(body: unknown): Result {
  if (!body || typeof body !== "object") return { ok: false, code: "bad_request" };
  const { question, history = [], locale } = body as Record<string, unknown>;

  if (typeof question !== "string") return { ok: false, code: "bad_request" };
  const q = clean(question);
  if (!q) return { ok: false, code: "bad_request" };
  if (q.length > CHAT_LIMITS.questionChars) return { ok: false, code: "too_long" };

  if (!Array.isArray(history)) return { ok: false, code: "bad_request" };
  if (history.length > CHAT_LIMITS.historyMessages) return { ok: false, code: "too_long" };

  const turns: ChatTurn[] = [];
  let total = 0;
  for (const item of history) {
    if (!item || typeof item !== "object") return { ok: false, code: "bad_request" };
    const { role, content } = item as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return { ok: false, code: "bad_request" };
    }
    const text = clean(content);
    if (!text) return { ok: false, code: "bad_request" };
    const max = role === "user" ? CHAT_LIMITS.historyUserChars : CHAT_LIMITS.historyAssistantChars;
    if (text.length > max) return { ok: false, code: "too_long" };
    total += text.length;
    turns.push({ role, content: text });
  }
  if (total > CHAT_LIMITS.historyTotalChars) return { ok: false, code: "too_long" };

  return { ok: true, value: { question: q, history: turns, locale: locale === "en" ? "en" : "ko" } };
}

// Model text is shown as plain text. Tags and URLs are removed so nothing in it can act as a link.
export function sanitizeAnswer(text: string) {
  let out = text
    .replace(/<[^>]*>/g, "")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (out.length > CHAT_LIMITS.answerChars) out = `${out.slice(0, CHAT_LIMITS.answerChars - 1).trimEnd()}…`;
  return out;
}
