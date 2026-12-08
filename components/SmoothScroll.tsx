"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * Smooth wheel scrolling, the way seed.bytedance.com does it (2026-11-13, at
 * Ivan's request: the native wheel felt "hard"). The same library and version
 * as there, Lenis 1.3.25, with its defaults: each frame the page covers a tenth
 * of the distance left (lerp 0.1), so a wheel step glides and settles instead
 * of jumping.
 *
 * Only the mouse wheel and trackpad are smoothed; touch scrolling on phones and
 * tablets stays native. Off when the visitor asks for reduced motion.
 *
 * - `anchors`: a link to `#contacts` glides with the same motion; Lenis honours
 *   the header offset set as `scroll-margin-top` on the footer.
 * - `allowNestedScroll`: the horizontal strips in the Pot case keep scrolling
 *   sideways on a trackpad.
 */
let instance: Lenis | null = null;

/** Scroll to the top with the page's own motion (the logo and "Work" on the page they lead to) */
export function scrollToTop() {
  if (instance) instance.scrollTo(0);
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

/** Jump to a spot at once, telling Lenis too, so the next wheel step starts from there (KeepPlace) */
export function jumpTo(y: number) {
  if (instance) instance.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: "instant" });
}

export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // A trackpad flick goes on sending wheel events for a second or so after the
    // fingers lift. Click a case card during that glide and the case opened
    // part-way down instead of at the top (2026-12-01): Next.js put the new page
    // at the top, and a few milliseconds later this page's Lenis, still alive
    // and still fed by the glide, scrolled it back to where it was.
    // - leaving: once a link to another page is clicked, this page takes no
    //   more scrolling, so nothing undoes the jump to the top;
    // - tail: on a fresh page, a wheel stream that is already running is the
    //   old gesture; it is swallowed until the events pause.
    const GAP = 120;
    let last = performance.now();
    let tail = true;
    let leaving = false;
    const swallow = (event: Event) => {
      if (event.cancelable) event.preventDefault();
      return false;
    };
    const virtualScroll = ({ event }: { event: WheelEvent | TouchEvent }) => {
      if (event.type !== "wheel") return true;
      if (leaving) return swallow(event);
      if (!tail) return true;
      const now = performance.now();
      const gap = now - last;
      last = now;
      if (gap <= GAP) return swallow(event);
      tail = false;
      return true;
    };

    const lenis = new Lenis({ autoRaf: true, anchors: true, allowNestedScroll: true, virtualScroll });

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      leaving = true;
      lenis.scrollTo(window.scrollY, { immediate: true, force: true }); // stop the glide already under way
      // should the page somehow stay, give the wheel back
      setTimeout(() => (leaving = false), 2000);
    };
    // capture: runs before next/link handles the click and starts the navigation
    document.addEventListener("click", onClick, true);

    instance = lenis;
    return () => {
      document.removeEventListener("click", onClick, true);
      lenis.destroy();
      if (instance === lenis) instance = null;
    };
  }, []);

  return null;
}
