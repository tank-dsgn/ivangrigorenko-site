"use client";

import { useEffect } from "react";

/**
 * Parallax on the case covers. The design file gives a block a speed — 0.75
 * means it travels a quarter slower than the page; the generator writes how far
 * it lags into `data-parallax`, and the offset arrives in the `--parallax`
 * variable.
 *
 * Up to 768 px the header slides away on the way down (HeaderHide) and uncovers the 56 px it was
 * lying over, and the lagging picture has not reached the top yet: a light strip showed above it
 * (Mikulich on Ivan's iPhone, 23.12). There the picture starts to lag only once the top of the
 * cover has met the top of the screen, so there is never anything to uncover.
 */
const HEAD = 56;
export default function ScrollEffects() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const hides = window.matchMedia("(max-width: 768.98px)");   // the same width as in globals.css
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY - (hides.matches ? HEAD : 0));
      // skip the hidden copies that belong to the other breakpoints
      document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
        if (!el.offsetParent) return;
        el.style.setProperty("--parallax", `${Math.round(y * Number(el.dataset.parallax) * 100) / 100}px`);
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
