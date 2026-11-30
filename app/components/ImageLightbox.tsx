"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/app/lib/LocaleContext";
import { ui } from "@/app/lib/i18n";

// Click any image inside a project's case sections to see it enlarged.
// One delegated listener on the scope element, so every custom section component gets it without changes.
// Images sitting under an overlay (e.g. AnnotatedScreen's SVG boxes) are found with elementsFromPoint.
const SCOPE = ".case-sections";
const SKIP = "a, button, input, select, textarea, summary, label, [role='button'], [role='tab'], [data-no-zoom]";
const MIN_SIZE = 120; // ignore icons/avatars

export default function ImageLightbox() {
  const t = ui[useLocale()];
  const [img, setImg] = useState<{ src: string; alt: string } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);

  const close = useCallback(() => setImg(null), []);

  useEffect(() => {
    const scope = document.querySelector<HTMLElement>(SCOPE);
    if (!scope) return;
    scope.classList.add("lb-scope");
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;
      if (target.closest(SKIP)) return;
      const hit = document
        .elementsFromPoint(e.clientX, e.clientY)
        .find((el): el is HTMLImageElement => el instanceof HTMLImageElement && scope.contains(el));
      if (!hit || !hit.currentSrc) return;
      const r = hit.getBoundingClientRect();
      if (r.width < MIN_SIZE || r.height < MIN_SIZE / 2) return;
      returnFocus.current = document.activeElement;
      setImg({ src: hit.currentSrc || hit.src, alt: hit.alt });
    };
    scope.addEventListener("click", onClick);
    return () => {
      scope.removeEventListener("click", onClick);
      scope.classList.remove("lb-scope");
    };
  }, []);

  useEffect(() => {
    if (!img) return;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      } else if (e.key === "Tab") {
        // Only one focusable control inside: keep focus on it.
        e.preventDefault();
        closeRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.documentElement.style.overflow = prevOverflow;
      (returnFocus.current as HTMLElement | null)?.focus?.();
    };
  }, [img, close]);

  if (!img) return null;
  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label={img.alt || t.enlargeImage} onClick={close}>
      <button ref={closeRef} type="button" className="lb-close" aria-label={t.closeImage} onClick={close}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="lb-img" src={img.src} alt={img.alt} onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
