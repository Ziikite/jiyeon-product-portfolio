"use client";

import { useEffect, useRef, useState } from "react";
import AIOrb from "@/app/components/AIOrb";
import { funCategories, funItems, type FunCategory, type FunItem } from "@/app/lib/fun";
import { useLocale } from "@/app/lib/LocaleContext";
import { localePath } from "@/app/lib/i18n";

// Masonry of side projects (CSS columns) with category chips on top.
// Clips autoplay muted on loop only while on screen; with reduced motion they stay on the poster.
// The JiyeonPT card shows the real orb, always moving: the light glides along a slow loop on its own
// (the same --px/--py the pointer drives elsewhere) and the blobs drift at the faster "thinking" pace.
// Runs only while the card is on screen; reduced motion keeps it still.
function FunOrb() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const orb = ref.current?.querySelector<HTMLElement>(".ai-orb");
    if (!orb || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      orb.style.setProperty("--px", (Math.sin(t * 0.9) * 0.9).toFixed(4));
      orb.style.setProperty("--py", (Math.sin(t * 0.7 + 1.2) * 0.8).toFixed(4));
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      frame = entry.isIntersecting ? requestAnimationFrame(tick) : 0;
    });
    observer.observe(orb);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <span ref={ref} className="fun-orb" aria-hidden="true">
      <AIOrb size={190} thinking />
    </span>
  );
}

function FunVideo({ item }: { item: FunItem }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !still.matches) v.play().catch(() => {});
      else v.pause();
    });
    observer.observe(v);
    return () => observer.disconnect();
  }, []);
  return <video ref={ref} src={item.video} poster={item.poster} muted loop playsInline preload="metadata" aria-hidden="true" />;
}

export default function FunGrid() {
  const locale = useLocale();
  const [filter, setFilter] = useState<FunCategory | "all">("all");
  const used = new Set(funItems.flatMap((i) => i.categories));
  const chips = funCategories.filter((c) => c.id === "all" || used.has(c.id));
  const items = filter === "all" ? funItems : funItems.filter((i) => i.categories.includes(filter));

  return (
    <>
      <div className="fun-filters" role="group" aria-label={locale === "ko" ? "분류" : "Category"}>
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`fun-chip${filter === c.id ? " is-on" : ""}`}
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
          >
            {c.label[locale]}
          </button>
        ))}
      </div>

      <ul className="fun-grid">
        {items.map((item) => {
          const external = item.href?.startsWith("http");
          const body = (
            <>
              <span className="fun-media">
                {item.orb ? (
                  <FunOrb />
                ) : item.video ? (
                  <FunVideo item={item} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.poster} alt="" loading="lazy" decoding="async" />
                )}
              </span>
              <span className="fun-title">{item.title[locale]}</span>
              <span className="fun-meta">{item.meta[locale]}</span>
            </>
          );
          return (
            <li key={item.id} className="fun-item">
              {item.href ? (
                <a
                  className="fun-card"
                  href={external ? item.href : localePath(locale, item.href)}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  {body}
                </a>
              ) : (
                <div className="fun-card">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
