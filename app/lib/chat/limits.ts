// Shared by the chat API and the chat panel. No secrets here: this file is bundled for the browser too.
export const CHAT_LIMITS = {
  questionChars: 500,
  historyMessages: 10,
  historyUserChars: 500,
  historyAssistantChars: 1500,
  historyTotalChars: 8000,
  answerChars: 1500,
  linksPerAnswer: 3,
  bodyBytes: 32_000,
} as const;

export type ChatRole = "user" | "assistant";
export type ChatTurn = { role: ChatRole; content: string };
export type ChatLink = { id: string; title: string; href: string };
export type ChatResponse = { answer: string; links: ChatLink[] };
export type ChatErrorCode =
  | "bad_request"
  | "too_long"
  | "forbidden"
  | "rate_limited"
  | "not_configured"
  | "upstream";
