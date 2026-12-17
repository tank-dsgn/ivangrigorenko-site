"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { jumpTo } from "@/components/SmoothScroll";
import { cardWindow, closeToCard, homeY, isCase, isHome, motionOk, openFromCard } from "@/lib/caseMotion";

/**
 * Browser Back and Forward between the home page and a case play the card
 * transition too (2026-12-10, Ivan's request): Back folds the case into its card,
 * Forward opens it out of the card again (lib/caseMotion).
 *
 * How: our popstate listener holds the event back from Next.js, starts the View
 * Transition, and hands Next.js the same event inside it, so the page is swapped
 * while the browser holds the picture of the old one.
 *
 * The listener is added when this module loads, not in an effect: it has to be on
 * the window before Next.js's own, which swaps the page synchronously (React runs
 * a popstate update at once) — an effect would come too late and be unmounted by
 * that very swap.
 */
let current = typeof window !== "undefined" ? location.pathname : "";
let replaying = false;

function onPop(e: PopStateEvent) {
  if (replaying) return;
  const from = current, to = location.pathname;
  const back = isCase(from) && isHome(to);
  const fwd = isHome(from) && isCase(to);
  if ((!back && !fwd) || !motionOk(true)) return;
  const card = fwd ? cardWindow(to) : null;
  if (fwd && !card) return;
  e.stopImmediatePropagation();
  const state = e.state;

  // hand the event to Next.js and wait for the other page to be in place
  const update = () =>
    new Promise<void>((res) => {
      replaying = true;
      try { window.dispatchEvent(new PopStateEvent("popstate", { state })); } finally { replaying = false; }
      const t0 = performance.now();
      const ready = () => (back ? !!cardWindow(from) : !cardWindow(to));
      const check = () => {
        if (!ready() && performance.now() - t0 < 3000) return void setTimeout(check, 4);
        if (!back) { jumpTo(0); return res(); }
        const y = homeY(); if (y !== null) jumpTo(y);   // the home page where it was left
        // the card's poster is drawn before the case folds into it, or it would come in pale
        // under the fold. It is a lazy image, and lazy images do not start while the browser
        // holds the old picture, so it is told to load now (at most 250 ms).
        const imgs = [...(cardWindow(from)?.querySelectorAll("img") ?? [])];
        imgs.forEach((i) => (i.loading = "eager"));
        Promise.race([
          Promise.all(imgs.map((i) => i.decode().catch(() => {}))),
          new Promise((ok) => setTimeout(ok, 250)),
        ]).then(() => res());
      };
      check();
    });

  if (back) closeToCard(from, update);
  else openFromCard(card!, update);
}

if (typeof window !== "undefined") window.addEventListener("popstate", onPop, true);

export default function CaseHistoryMotion() {
  const pathname = usePathname();
  useEffect(() => { current = pathname; }, [pathname]);
  return null;
}
