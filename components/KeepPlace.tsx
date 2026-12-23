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

/** The section's box where it belongs on the page. A sticky section stays on the screen, under the next ones,
 *  long after the reader has passed it (EazyChange, the first section on desktop), so its box on the screen says nothing. */
function placeOf(el: HTMLElement): DOMRect {
  if (getComputedStyle(el).position !== "sticky") return el.getBoundingClientRect();
  const was = el.style.position;
  el.style.position = "static";
  const box = el.getBoundingClientRect();
  el.style.position = was;
  return box;
}

/** Remember where the reader is, for the page `to` (the same page in the other language) */
export function savePlace(to: string) {
  const y = window.scrollY;
  const list = sections();
  const boxes = list.map(placeOf);
  let i = boxes.findIndex((b) => b.bottom > 0);
  if (i < 0) i = list.length - 1;
  const box = boxes[i];
  const share = y > 0 && box ? Math.min(1, Math.max(0, -box.top / box.height)) : -1; // -1: the very top
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ to, i, share, at: Date.now() } satisfies Place));
  } catch {}
}

/** The saved place, wherever it was meant for, now belongs to the page `to`: the same page, either language */
export function placeFor(to: string) {
  try {
    const place = JSON.parse(sessionStorage.getItem(KEY) || "null") as Place | null;
    if (place) sessionStorage.setItem(KEY, JSON.stringify({ ...place, to }));
  } catch {}
}

/**
 * Back from the menu to the page (the cross or the browser's Back): the browser puts the page on its spot at once,
 * but the scenes make the page longer a moment later, and a spot far down is lost (EazyChange, Mikulich).
 * The burger remembers the exact spot; here the page is held on it until it has its full length again.
 */
type Spot = { path: string; y: number; h: number };
let spot: Spot | null = null;
let poppedAt = -1e9;
if (typeof window !== "undefined") window.addEventListener("popstate", () => { poppedAt = performance.now(); }, true);
export function saveSpot() {
  spot = { path: location.pathname, y: window.scrollY, h: document.documentElement.scrollHeight };
}

/** Calls back when the reader takes the page over. A wheel that has been running since before the page
 *  opened is the glide of the old gesture, not a new one: it counts only after a pause. */
let wheelAt = -1e9, openedAt = 0;
if (typeof window !== "undefined") window.addEventListener("wheel", (e) => {
  const now = performance.now(), fresh = now - wheelAt > 120 && now - openedAt > 700;
  wheelAt = now;
  if (fresh && e.isTrusted) window.dispatchEvent(new Event("wheel-start"));
}, { passive: true, capture: true });
function onTouch(cb: () => void) {
  openedAt = performance.now();
  const events = ["touchstart", "wheel-start", "keydown", "pointerdown"];
  events.forEach((n) => window.addEventListener(n, cb, { passive: true }));
  return () => events.forEach((n) => window.removeEventListener(n, cb));
}

export default function KeepPlace() {
  const pathname = usePathname();

  useEffect(() => {
    const s = spot;
    if (!s || s.path !== pathname) return;
    spot = null;
    if (performance.now() - poppedAt > 2000) return; // opened anew by a link: from the top
    const html = document.documentElement, t0 = performance.now();
    let raf = 0, calm = 0;
    const off = onTouch(() => stop());
    const stop = () => {
      cancelAnimationFrame(raf);
      html.style.overflowAnchor = "";
      off();
    };
    const hold = () => {
      html.style.overflowAnchor = "none";
      const full = Math.abs(html.scrollHeight - s.h) < 2;
      if (Math.abs(window.scrollY - s.y) > 1 && html.scrollHeight - innerHeight >= s.y - 1) {
        jumpTo(s.y);
        if (Math.abs(window.scrollY - s.y) > 1) window.scrollTo({ top: s.y, behavior: "instant" }); // Lenis may not know the new length yet
        calm = 0;
      } else if (full) calm++;
      if (calm > 12 || performance.now() - t0 > 2500) return stop();
      raf = requestAnimationFrame(hold);
    };
    hold();
    return stop;
  }, [pathname]);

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
      const box = placeOf(el);
      // inside a scene that stands while the page goes on (VV), a section is counted from where it moves on again
      const wrap = el.closest<HTMLElement>("[data-through]"), body = el.parentElement;
      const held = wrap && body && (place.share > 0 || el !== body.firstElementChild)
        ? wrap.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom : 0;
      const y = Math.round(box.top + held + window.scrollY + place.share * box.height);
      jumpTo(y);
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" }); // Lenis may not know the new length yet
    };
    // scenes make the page longer a moment later: put it there again each time its length changes,
    // unless the reader has already touched it
    const html = document.documentElement, t0 = performance.now();
    let raf = 0, h = -1;
    const off = onTouch(() => stop());
    const stop = () => { cancelAnimationFrame(raf); off(); };
    const follow = () => {
      if (html.scrollHeight !== h) { h = html.scrollHeight; put(); }
      if (performance.now() - t0 > 2500) return stop();
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    return stop;
  }, [pathname]);

  return null;
}
