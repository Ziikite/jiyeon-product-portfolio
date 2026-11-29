"use client";

import Link from "next/link";
import AIOrb from "@/app/components/AIOrb";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocale } from "@/app/lib/LocaleContext";
import { CHAT_LIMITS, type ChatErrorCode, type ChatLink, type ChatResponse, type ChatTurn } from "@/app/lib/chat/limits";

const COPY = {
  ko: {
    trigger: "지연PT에게 물어보기",
    title: "AI에게 묻기",
    notice: "공개 포트폴리오를 바탕으로 답변하는 AI입니다",
    close: "닫기",
    suggestionsLabel: "이런 걸 물어볼 수 있어요",
    suggestions: [
      "GLN에서 3,929건의 고객 문의를 분석하고 무엇을 바꿨나요?",
      "더치페이에서 사용성 테스트와 이용 데이터로 무엇을 확인했나요?",
      "Dignify에서 온보딩 18단계를 어떻게 5단계로 줄였나요?",
    ],
    placeholder: "김지연의 경험에 대해 질문해 보세요",
    inputLabel: "질문 입력",
    send: "보내기",
    sending: "보내는 중",
    loading: "답변을 정리하고 있어요",
    related: "관련 프로젝트",
    you: "질문",
    ai: "AI 답변",
    retry: "다시 시도",
    errors: {
      rate_limited: "질문이 많아 잠시 쉬어 가요. 조금 뒤에 다시 시도해 주세요.",
      too_long: "질문이나 대화가 너무 길어요. 질문을 줄이거나 창을 닫았다가 새로 시작해 주세요.",
      not_configured: "지금은 AI 답변을 준비 중이에요. 프로젝트 목록에서 내용을 확인해 주세요.",
      default: "답변을 가져오지 못했어요. 다시 시도해 주세요.",
    },
  },
  en: {
    trigger: "Ask JiyeonPT",
    title: "Ask AI",
    notice: "An AI that answers from the public portfolio",
    close: "Close",
    suggestionsLabel: "Try asking",
    suggestions: [
      "What did Jiyeon change after analyzing 3,929 customer inquiries at GLN?",
      "What did usability tests and usage data reveal about the group-order Dutch pay flow?",
      "How was Dignify's 18-step onboarding cut down to 5 steps?",
    ],
    placeholder: "Ask about Jiyeon's experience",
    inputLabel: "Your question",
    send: "Send",
    sending: "Sending",
    loading: "Putting the answer together",
    related: "Related projects",
    you: "Question",
    ai: "AI answer",
    retry: "Try again",
    errors: {
      rate_limited: "Too many questions right now. Please try again in a moment.",
      too_long: "The question or conversation is too long. Shorten it, or close the panel and start over.",
      not_configured: "AI answers aren't available yet. Please browse the project list instead.",
      default: "Couldn't get an answer. Please try again.",
    },
  },
} as const;

type Message = { id: number; role: "user" | "assistant"; content: string; links?: ChatLink[] };
type Failure = { question: string; code: ChatErrorCode | "network" };

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function AskAI() {
  const locale = useLocale();
  const t = COPY[locale];
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  // Focus the input on open, lock page scroll while open.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Escape closes the panel even when focus has left it (e.g. a suggestion button that was removed).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, pending, failure]);

  function onPanelKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function ask(question: string, prior: Message[]) {
    const q = question.trim().slice(0, CHAT_LIMITS.questionChars);
    if (!q || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setFailure(null);

    // Send only the most recent turns, each within the server's limits.
    const history: ChatTurn[] = prior
      .slice(-CHAT_LIMITS.historyMessages)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, m.role === "user" ? CHAT_LIMITS.historyUserChars : CHAT_LIMITS.historyAssistantChars),
      }));

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, history, locale }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as (ChatResponse & { error?: ChatErrorCode }) | null;
      if (!res.ok || !data || typeof data.answer !== "string") {
        setFailure({ question: q, code: data?.error ?? "upstream" });
        return;
      }
      setMessages((list) => [
        ...list,
        { id: nextId.current++, role: "assistant", content: data.answer, links: Array.isArray(data.links) ? data.links : [] },
      ]);
    } catch (error) {
      if ((error as Error).name !== "AbortError") setFailure({ question: q, code: "network" });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  function submit(question: string) {
    const q = question.trim();
    if (!q || inFlight.current) return;
    const prior = messages;
    setMessages((list) => [...list, { id: nextId.current++, role: "user", content: q }]);
    setDraft("");
    // Suggestion buttons disappear after the first question; keep focus inside the panel.
    inputRef.current?.focus();
    ask(q, prior);
  }

  function retry() {
    if (!failure) return;
    // The failed question is already in the log; resend it with the turns before it.
    const prior = messages.slice(0, -1);
    ask(failure.question, prior);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    submit(draft);
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit(draft);
    }
  }

  const errorText = failure
    ? failure.code === "rate_limited" || failure.code === "too_long" || failure.code === "not_configured"
      ? t.errors[failure.code]
      : t.errors.default
    : "";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`ask-fab${open ? " is-open" : ""}`}
        aria-label={t.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <AIOrb size={84} track thinking={pending} className="ask-fab-orb" />
        <span className="ask-fab-tip" aria-hidden="true">
          {t.trigger}
        </span>
      </button>

      {open && (
        <div className="ask-layer">
          <div className="ask-backdrop" aria-hidden="true" onClick={close} />
          <div
            ref={panelRef}
            className="ask-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onKeyDown={onPanelKeyDown}
          >
            <header className="ask-head">
              <AIOrb size={44} thinking={pending} className="ask-head-orb" />
              <div className="ask-head-text">
                <h2 id={titleId}>{t.title}</h2>
                <p className="ask-notice">{t.notice}</p>
              </div>
              <button type="button" className="ask-close" onClick={close} aria-label={t.close}>
                <span aria-hidden="true">×</span>
              </button>
            </header>

            <div className="ask-log" ref={logRef} aria-live="polite" aria-busy={pending}>
              {messages.length === 0 && (
                <div className="ask-suggestions">
                  <p>{t.suggestionsLabel}</p>
                  <ul>
                    {t.suggestions.map((s) => (
                      <li key={s}>
                        <button type="button" onClick={() => submit(s)} disabled={pending}>
                          {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="ask-msg ask-msg-user">
                    <span className="sr-only">{t.you}: </span>
                    {m.content}
                  </div>
                ) : (
                  <div key={m.id} className="ask-msg ask-msg-ai">
                    <span className="sr-only">{t.ai}: </span>
                    {m.content.split(/\n{2,}/).map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                    {m.links && m.links.length > 0 && (
                      <div className="ask-links">
                        <p>{t.related}</p>
                        <ul>
                          {m.links.map((l) => (
                            <li key={l.href}>
                              <Link href={l.href} onClick={() => setOpen(false)}>
                                {l.title}
                                <span aria-hidden="true"> →</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ),
              )}

              {pending && (
                <div className="ask-msg ask-msg-ai ask-loading" role="status">
                  <span className="ask-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  {t.loading}
                </div>
              )}

              {failure && !pending && (
                <div className="ask-error" role="alert">
                  <p>{errorText}</p>
                  {failure.code !== "not_configured" && failure.code !== "too_long" && (
                    <button type="button" onClick={retry}>
                      {t.retry}
                    </button>
                  )}
                </div>
              )}
            </div>

            <form className="ask-form" onSubmit={onSubmit}>
              <label className="sr-only" htmlFor={`${titleId}-input`}>
                {t.inputLabel}
              </label>
              <textarea
                id={`${titleId}-input`}
                ref={inputRef}
                rows={2}
                value={draft}
                maxLength={CHAT_LIMITS.questionChars}
                placeholder={t.placeholder}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onInputKeyDown}
              />
              <button type="submit" disabled={pending || !draft.trim()}>
                {pending ? t.sending : t.send}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
