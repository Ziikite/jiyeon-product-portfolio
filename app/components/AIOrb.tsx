"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";

// Soft Siri-like AI orb drawn with CSS only (radial-gradient blobs + radial mask, no image).
// Layers: .ai-orb (size, CSS vars) → .ai-orb-follow (whole-silhouette shift, 0–2px; 0 by default so the mask stays put)
//   → .ai-orb-mask (one radial mask on the composited colour) → .ai-orb-layer (per-blob pointer shift, 8–12px)
//   → .ai-orb-blob (idle drift keyframes). Pointer and idle transforms live on different elements.
// Colours, blur and travel distances are set in globals.css under "AI orb".

type Props = {
  /** Rendered box in px. The visible circle is about 80% of it (--orb-r); the rest is room so nothing is clipped. */
  size: number;
  /** Follow the pointer (fine-pointer devices only, never with reduced motion). */
  track?: boolean;
  /** Element whose bounds define the tracking area. Defaults to the whole viewport. */
  areaRef?: RefObject<HTMLElement | null>;
  /** Faster drift while an answer is pending. */
  thinking?: boolean;
  className?: string;
};

const EASE = 0.08; // Share of the remaining distance covered per frame: lower = more inertia.

export default function AIOrb({ size, track = false, areaRef, thinking = false, className = "" }: Props) {
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !track) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduced.matches) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;

    const tick = () => {
      current.x += (target.x - current.x) * EASE;
      current.y += (target.y - current.y) * EASE;
      root.style.setProperty("--px", current.x.toFixed(4));
      root.style.setProperty("--py", current.y.toFixed(4));
      const settled = Math.abs(target.x - current.x) < 0.001 && Math.abs(target.y - current.y) < 0.001;
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const bounds = () => {
      const el = areaRef?.current;
      if (el) return el.getBoundingClientRect();
      return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } as DOMRect;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = bounds();
      const inside = e.clientX >= r.left && e.clientX <= r.left + r.width && e.clientY >= r.top && e.clientY <= r.top + r.height;
      if (!inside) {
        target.x = 0;
        target.y = 0;
      } else {
        // -1..1 from the area centre; right/down positive, so light moves the same way as the pointer.
        target.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        target.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      }
      kick();
    };
    const reset = () => {
      target.x = 0;
      target.y = 0;
      kick();
    };
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) reset(); // pointer left the window
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseout", onOut);
    window.addEventListener("blur", reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("blur", reset);
      root.style.removeProperty("--px");
      root.style.removeProperty("--py");
    };
  }, [track, areaRef]);

  return (
    <span
      ref={rootRef}
      className={`ai-orb${thinking ? " is-thinking" : ""}${className ? ` ${className}` : ""}`}
      // Travel distances in CSS are written for a 200px orb; --orb-scale shrinks them for smaller sizes.
      style={{ "--orb-size": `${size}px`, "--orb-scale": size / 200 } as CSSProperties}
      aria-hidden="true"
    >
      <span className="ai-orb-follow">
        <span className="ai-orb-mask">
          {["base", "indigo", "blue", "cyan", "pink", "core"].map((name) => (
            <span key={name} className={`ai-orb-layer ai-orb-layer-${name}`}>
              <span className="ai-orb-blob" />
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
