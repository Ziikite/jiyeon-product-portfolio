import { after } from "next/server";
import OpenAI from "openai";
import { buildInstructions } from "@/app/lib/chat/knowledge";
import { CHAT_LIMITS, type ChatErrorCode, type ChatResponse } from "@/app/lib/chat/limits";
import { PROJECT_IDS, linksFor } from "@/app/lib/chat/projects";
import { logQuestion } from "@/app/lib/chat/questionLog";
import { checkRateLimit, visitorKey } from "@/app/lib/chat/rateLimit";
import { parseChatRequest, sanitizeAnswer } from "@/app/lib/chat/validate";

export const runtime = "nodejs";

const DEFAULT_MODEL = "gpt-6-luna";
// gpt-6-luna accepts none/low/medium/high/xhigh/max; the costly xhigh/max are left out on purpose.
const EFFORTS = ["none", "low", "medium", "high"] as const;
type Effort = (typeof EFFORTS)[number];

const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string", description: "Plain-text answer grounded only in the provided documents." },
    project_ids: {
      type: "array",
      description: "Ids of documents directly related to the answer. Empty when none is confirmed.",
      items: { type: "string", enum: PROJECT_IDS },
    },
  },
  required: ["answer", "project_ids"],
  additionalProperties: false,
};

function fail(code: ChatErrorCode, status: number, headers: Record<string, string> = {}) {
  return Response.json({ error: code }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

// Rejects calls made from other sites' pages. Requests without an Origin header (curl, server) pass;
// the rate limit still applies to them.
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function reasoningOption(): { reasoning?: { effort: Effort } } {
  const value = (process.env.OPENAI_REASONING_EFFORT || "low").trim();
  if (value === "off") return {};
  return EFFORTS.includes(value as Effort) ? { reasoning: { effort: value as Effort } } : { reasoning: { effort: "low" } };
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("forbidden", 403);

  const raw = await request.text();
  if (raw.length > CHAT_LIMITS.bodyBytes) return fail("too_long", 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("bad_request", 400);
  }
  const parsed = parseChatRequest(body);
  if (!parsed.ok) return fail(parsed.code, parsed.code === "too_long" ? 413 : 400);

  const limit = await checkRateLimit(visitorKey(request.headers));
  if (!limit.ok) return fail("rate_limited", 429, { "Retry-After": String(limit.retryAfter) });

  if (!process.env.OPENAI_API_KEY) return fail("not_configured", 503);

  const { question, history, locale } = parsed.value;
  // Anonymous question log (see questionLog.ts). Runs after the response is sent; never blocks or fails it.
  const record = (ok: boolean, ids: string[] = []) =>
    after(() => logQuestion({ question, locale, ok, ids }).catch(() => {}));
  const client = new OpenAI({ timeout: 30_000, maxRetries: 1 });

  try {
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
      instructions: buildInstructions(),
      input: [
        ...history.map((t) => ({ role: t.role, content: t.content })),
        { role: "user" as const, content: question },
      ],
      text: { format: { type: "json_schema", name: "portfolio_answer", strict: true, schema: ANSWER_SCHEMA } },
      max_output_tokens: 2000,
      store: false,
      ...reasoningOption(),
    });

    if (response.status !== "completed" || !response.output_text) {
      console.error("[chat] incomplete response", response.status, response.incomplete_details?.reason ?? "");
      record(false);
      return fail("upstream", 502);
    }

    let data: { answer?: unknown; project_ids?: unknown };
    try {
      data = JSON.parse(response.output_text);
    } catch {
      console.error("[chat] response was not JSON");
      record(false);
      return fail("upstream", 502);
    }
    const answer = typeof data.answer === "string" ? sanitizeAnswer(data.answer) : "";
    if (!answer) {
      record(false);
      return fail("upstream", 502);
    }

    const payload: ChatResponse = {
      answer,
      links: linksFor(data.project_ids, locale, CHAT_LIMITS.linksPerAnswer),
    };
    record(true, payload.links.map((l) => l.id));
    return Response.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Server logs get only the error class and status, never the visitor's text.
    record(false);
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    console.error("[chat] OpenAI request failed", error instanceof Error ? error.name : "unknown", status ?? "");
    return fail("upstream", 502);
  }
}
