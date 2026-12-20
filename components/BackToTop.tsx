"use client";

import { useEffect, useState } from "react";
import { glideTo, jumpTo } from "@/components/SmoothScroll";

// Кнопка «наверх» справа внизу — та же, что в кейсе EazyChange (components/proto/ScrollStory.tsx):
// появляется после первого экрана; с дальнего места страница на миг прикрывается занавесом
// под шапкой, переносится на полтора экрана от верха и оттуда плавно доезжает до начала.
const MUTED = "var(--color-muted, #64748b)";
const ACCENT = "var(--color-accent, #4f46e5)";

export default function BackToTop({ label = "Back to top" }: { label?: string }) {
  const [on, setOn] = useState(false);
  const [hover, setHover] = useState(false);
  const [curtain, setCurtain] = useState<"off" | "in" | "out">("off");

  useEffect(() => {
    const upd = () => setOn(scrollY > innerHeight);
    upd();
    addEventListener("scroll", upd, { passive: true });
    return () => removeEventListener("scroll", upd);
  }, []);

  const go = () => {
    const near = Math.round(innerHeight * 1.5);
    if (scrollY <= near) { glideTo(0, 0.9, true); return; }
    setCurtain("in");
    setTimeout(() => {
      jumpTo(near);
      requestAnimationFrame(() => { setCurtain("out"); glideTo(0, 1.1, true); });
    }, 190);
  };

  return (
    <>
      {/* phone and tablet (Ivan, 19.12): 44 px, 16 px from the right and bottom edges; the header there is 56 */}
      <style>{`@media (max-width: 1279.98px) { :root { --btt-size: 44px; --btt-gap: 16px; --btt-head: 56px; } }`}</style>
      <div
        aria-hidden="true"
        style={{
          position: "fixed", left: 0, right: 0, top: "var(--btt-head, 80px)", bottom: 0, background: "#fff", zIndex: 48, pointerEvents: "none",
          opacity: curtain === "in" ? 1 : 0,
          transition: curtain === "in" ? "opacity .18s ease-out" : "opacity .45s ease-out",
        }}
      />
      <button
        type="button"
        aria-label={label}
        onClick={go}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        tabIndex={on ? 0 : -1}
        style={{
          position: "fixed", right: "var(--btt-gap, 32px)", bottom: "var(--btt-gap, 32px)", zIndex: 60, width: "var(--btt-size, 48px)", height: "var(--btt-size, 48px)", borderRadius: "50%",
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          background: "#fff", color: hover ? ACCENT : MUTED, border: `2px solid ${hover ? ACCENT : MUTED}`,
          boxShadow: hover ? "0 10px 28px -6px rgba(79,70,229,.45)" : "0 8px 24px -8px rgba(13,18,46,.25)",
          opacity: on ? 1 : 0, translate: on ? "0 0" : "0 16px", pointerEvents: on ? "auto" : "none",
          transition: "opacity .3s, translate .3s, color .2s, border-color .2s, box-shadow .2s",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m5 12 7-7 7 7" />
          <path d="M12 19V5" />
        </svg>
      </button>
    </>
  );
}
