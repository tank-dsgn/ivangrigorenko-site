"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { jumpTo } from "@/components/SmoothScroll";

/**
 * Switching the language keeps the reader where they were (2026-12-08, Ivan's
 * request): the other-language page opens on the same spot, not at the top.
 *
 * The two languages have the same sections in the same order, but the texts
 * differ in length, so the same scrollY would drift. The place is kept as the
 * section at the top of the screen and how far into it the screen is; the new
 * page scrolls to the same share of the same section.
 *
 * - desktop: the EN / RU switch in the header saves the place on click;
 * - phone and tablet: the switch sits on the separate menu screen, where the
 *   page is no longer there to measure, so the burger saves the place when it
 *   opens the menu. Returned to the same page, nothing is restored; only the
 *   other-language page uses it.
 *
 * The place is used once, and only within a few minutes.
 */
const KEY = "ig-place";
const FRESH = 5 * 60 * 1000;

type Place = { to: string; i: number; share: number; at: number };

/** the page's sections, top to bottom: those of the body, then the footer */
function sections(): HTMLElement[] {
  const main = document.querySelector("main");
  const inside = (el: HTMLElement): HTMLElement[] =>
    el.dataset.through ? [...el.querySelectorAll<HTMLElement>(":scope > div > .figma-page")] : [el]; // sections a scene has put together (VV)
  const list = main ? ([...main.children] as HTMLElement[]).flatMap(inside) : [];
  const footer = document.querySelector("footer");
  if (footer) list.push(footer);
  return list.filter((el) => el.getBoundingClientRect().height > 0);
}

/** Remember where the reader is, for the page `to` (the same page in the other language) */
export function savePlace(to: string) {
  const y = window.scrollY;
  const list = sections();
  let i = list.findIndex((el) => el.getBoundingClientRect().bottom > 0);
  if (i < 0) i = list.length - 1;
  const box = list[i]?.getBoundingClientRect();
  const share = y > 0 && box ? Math.min(1, Math.max(0, -box.top / box.height)) : -1; // -1: the very top
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ to, i, share, at: Date.now() } satisfies Place));
  } catch {}
}

export default function KeepPlace() {
  const pathname = usePathname();

  useEffect(() => {
    let saved: Place | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    } catch {}
    const place = saved;
    if (!place || place.to !== pathname) return;
    sessionStorage.removeItem(KEY);
    if (Date.now() - place.at > FRESH || place.share < 0) return;

    // after Next.js has put the page at the top
    const put = () => {
      const el = sections()[place.i];
      if (!el) return;
      const box = el.getBoundingClientRect();
      // inside a scene that stands while the page goes on (VV), a section is counted from where it moves on again
      const wrap = el.closest<HTMLElement>("[data-through]"), body = el.parentElement;
      const held = wrap && body && (place.share > 0 || el !== body.firstElementChild)
        ? wrap.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom : 0;
      const y = Math.round(box.top + held + window.scrollY + place.share * box.height);
      jumpTo(y);
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" }); // Lenis may not know the new length yet
    };
    const frame = requestAnimationFrame(put);
    // a scene that makes the page longer is built a moment later: put the page there once more,
    // unless the reader has already touched it
    const stop = () => removeEventListener("sections-moved", put);
    addEventListener("sections-moved", put, { once: true });
    addEventListener("touchstart", stop, { once: true, passive: true });
    const timer = window.setTimeout(stop, 3000);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); stop(); removeEventListener("touchstart", stop); };
  }, [pathname]);

  return null;
}
