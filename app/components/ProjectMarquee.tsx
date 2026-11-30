import Link from "next/link";
import type { Project } from "@/app/lib/data";
import { localePath, ui, type Locale } from "@/app/lib/i18n";

// Bottom-of-page swimlane: the other projects (starting from the next one) roll endlessly left.
// The card set is repeated so one "half" is wider than any screen; the track holds two identical halves
// and slides by -50%, so the loop has no visible seam. Hover/focus pauses it.
export default function ProjectMarquee({
  projects,
  currentSlug,
  locale,
}: {
  projects: Project[];
  currentSlug: string;
  locale: Locale;
}) {
  const t = ui[locale];
  const index = projects.findIndex((p) => p.slug === currentSlug);
  const others = [...projects.slice(index + 1), ...projects.slice(0, index)];
  const repeat = Math.max(1, Math.ceil(8 / Math.max(1, others.length)));
  const half = Array.from({ length: repeat }, () => others).flat();

  const card = (p: Project, key: string, hidden: boolean) => (
    <Link
      key={key}
      className="pm-card"
      href={localePath(locale, `/projects/${p.slug}`)}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
    >
      <span className="pm-thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.image} alt="" loading="lazy" decoding="async" />
      </span>
      <span className="pm-title">{p.title.replace("\n", " ")}</span>
    </Link>
  );

  return (
    <section className="pm" aria-label={t.moreProjects}>
      <div className="pm-head">
        <h2>{t.moreProjects}</h2>
      </div>
      <div className="pm-viewport">
        <div className="pm-track" style={{ "--pm-n": half.length } as React.CSSProperties}>
          {/* Only the first copy of each project is reachable by keyboard/screen reader. */}
          {half.map((p, i) => card(p, `a-${i}`, i >= others.length))}
          {half.map((p, i) => card(p, `b-${i}`, true))}
        </div>
      </div>
      <div className="pm-foot">
        <Link className="pm-all" href={localePath(locale, "/#work")}>
          {t.viewAllProjects}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
