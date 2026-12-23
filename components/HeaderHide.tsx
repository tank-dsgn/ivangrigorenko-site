"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Phones: the header slides up as the page is scrolled down and comes straight back on the
 * first move up, so the case gets the whole screen (Ivan, 23.12.2026).
 *
 * This only decides the state and puts `data-head-off` on <html>; the move itself, and the
 * widths it applies to, are in app/globals.css.
 *
 * Several sections stop the page (EazyChange flow, Pot scenarios, Ostral screens, VV scenes):
 * they switch the page's scroll off and put it exactly on its spot, often a little back after a
 * hard flick. Those moves are the code's, not the reader's, so while the scroll is off the
 * header listens to the finger instead: the same rule, swipe on hides, swipe back shows.
 */
const DOWN = 8;   // px of travel before it hides: a trembling finger does nothing
const UP = 4;     // px back before it shows

export default function HeaderHide() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    let off = false, last = 0, run = 0, dir = 0, was = false, reader = false;
    const set = (v: boolean) => { if (v !== off) { off = v; root.toggleAttribute("data-head-off", v); } };
    /** d > 0: moving on, d < 0: moving back */
    const move = (d: number) => {
      run = Math.sign(d) === Math.sign(run) ? run + d : d;
      if (run > DOWN) set(true); else if (run < -UP) set(false);
    };
    const held = () => root.style.overflow === "hidden";
    // the rubber band past either end of the page is not scrolling
    const at = () => Math.min(Math.max(0, scrollY), Math.max(0, root.scrollHeight - innerHeight));

    // the browser puts a page opened with Back on its old spot: until the reader touches it, the
    // header stays, or the page would open without one
    const READER = ["touchstart", "wheel", "keydown", "pointerdown"];
    const onReader = () => { reader = true; };
    READER.forEach((n) => addEventListener(n, onReader, { passive: true }));

    last = at();
    const onScroll = () => {
      const y = at(), d = y - last; last = y;
      const stop = held(), entered = stop && !was; was = stop;
      if (y < 56) { run = 0; set(false); return; }          // the top of the page always has its header
      // put there by code in one go (language switch, "back to top"), or held by a section
      if (!d || !reader || Math.abs(d) > innerHeight) return;
      // a section has just stopped the page, perhaps before the swipe added up to DOWN or UP: the
      // swipe still counts. Its way is taken from before the stop: d here may be the section's correction
      if (entered) { set((dir || d) > 0); run = 0; return; }
      if (stop) return;
      dir = Math.sign(d);
      move(d);
    };

    let x0 = 0, y0 = 0, on = false;
    const onStart = (e: TouchEvent) => {
      on = e.touches.length === 1 && !(e.target as Element | null)?.closest?.('[role="dialog"]');
      if (on) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }
      run = dir = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!on || !held() || e.touches.length !== 1) return;
      const dx = x0 - e.touches[0].clientX, dy = y0 - e.touches[0].clientY;
      // 24 px is also what the sections themselves count as a swipe
      if (Math.abs(dy) < 24 || Math.abs(dy) < Math.abs(dx)) return;
      on = false; run = 0; set(dy > 0 && at() >= 56);
    };

    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("touchstart", onStart, { passive: true });
    addEventListener("touchmove", onMove, { passive: true });
    return () => {
      READER.forEach((n) => removeEventListener(n, onReader));
      removeEventListener("scroll", onScroll);
      removeEventListener("touchstart", onStart);
      removeEventListener("touchmove", onMove);
      root.removeAttribute("data-head-off");
    };
  }, [pathname]);

  return null;
}
