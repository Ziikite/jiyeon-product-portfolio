import { getContent } from "@/app/lib/content";
import { localePath, type Locale } from "@/app/lib/i18n";
import type { ChatLink } from "@/app/lib/chat/limits";

// Every knowledge document id the model may return. Ids with a `path` turn into a public link;
// ids without one (no public page yet) are accepted but produce no link.
type Entry = { path?: string; slug?: string; label?: { ko: string; en: string } };

const REGISTRY: Record<string, Entry> = {
  intro: { path: "/about", label: { ko: "About · 김지연 소개", en: "About · Jiyeon Kim" } },
  "gln-faq": { path: "/projects/gln-faq", slug: "gln-faq" },
  "clas-conversion": { path: "/projects/clas-conversion", slug: "clas-conversion" },
  "cloud-migration": { path: "/projects/cloud-migration", slug: "cloud-migration" },
  "gm-voice-ux": { path: "/projects/gm-voice-ux", slug: "gm-voice-ux" },
  "gm-ev-charging": { path: "/projects/gm-ev-charging", slug: "gm-ev-charging" },
  "gln-medipay": {
    path: "/about#career",
    label: { ko: "About · GLN 인터내셔널 경력", en: "About · GLN International career" },
  },
  "woowa-research-dashboard": {
    path: "/about#career",
    label: { ko: "About · 우아한형제들 경력", en: "About · Woowa Brothers career" },
  },
  "woowa-group-order-ut": {
    path: "/about#career",
    label: { ko: "About · 우아한형제들 경력", en: "About · Woowa Brothers career" },
  },
  "dignify-onboarding": {},
};

export const PROJECT_IDS = Object.keys(REGISTRY);

// Turns model-proposed ids into links. Unknown ids are dropped; duplicate destinations are merged.
export function linksFor(ids: unknown, locale: Locale, max: number): ChatLink[] {
  if (!Array.isArray(ids)) return [];
  const { getProject } = getContent(locale);
  const seen = new Set<string>();
  const links: ChatLink[] = [];
  for (const id of ids) {
    if (typeof id !== "string" || !Object.hasOwn(REGISTRY, id)) continue;
    const entry = REGISTRY[id];
    if (!entry.path) continue;
    const href = localePath(locale, entry.path);
    if (seen.has(href)) continue;
    const title = entry.slug
      ? getProject(entry.slug)?.title.replace(/\n/g, " ")
      : entry.label?.[locale];
    if (!title) continue;
    seen.add(href);
    links.push({ id, title, href });
    if (links.length >= max) break;
  }
  return links;
}
