"use client";

/*
 * Полоса прогресса под шапкой, одна на все кейсы:
 * синяя линия 2px у нижнего края шапки, растёт слева направо по мере прокрутки страницы.
 * На всех размерах (Иван, 23.12.2026). На телефоне шапка прячется, а полоса остаётся у верхнего
 * края экрана, под панелью браузера: сдвиг — в app/globals.css рядом с шапкой. Скролл не трогает: в браузерах с scroll-timeline это чистый CSS,
 * в остальных — пассивный слушатель scroll, который лишь читает позицию.
 */
import { useEffect } from "react";

const STYLE = `
@keyframes rp-progress { from { scale: 0 1; } to { scale: 1 1; } }
.rp-bar { position: fixed; left: 0; right: 0; top: 80px; height: 2px; background: #0251FA; transform-origin: 0 50%; z-index: 49; pointer-events: none; scale: 0 1; }
@supports (animation-timeline: scroll()) {
  .rp-bar { animation: rp-progress linear both; animation-timeline: scroll(root); }
}
@media (max-width: 1279.98px) { .rp-bar { top: 56px; } }
`;

export default function ReadProgress() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.appendChild(style);
    const bar = document.createElement("div");
    bar.className = "rp-bar";
    document.body.appendChild(bar);

    let off = () => {};
    if (!CSS.supports("animation-timeline: scroll()")) {
      let raf = 0;
      const paint = () => {
        raf = 0;
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.scale = `${max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0} 1`;
      };
      const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
      addEventListener("scroll", onScroll, { passive: true });
      addEventListener("resize", onScroll, { passive: true });
      paint();
      off = () => {
        removeEventListener("scroll", onScroll);
        removeEventListener("resize", onScroll);
        cancelAnimationFrame(raf);
      };
    }
    return () => { off(); bar.remove(); style.remove(); };
  }, []);
  return null;
}
