"use client";

import { useEffect } from "react";
import { setClip } from "@/lib/clip";
import { usePathname } from "next/navigation";

/** How far ahead of the screen a section's pictures start loading */
const AHEAD = "250% 0px";

/**
 * Pictures and clips load as the reader comes near them.
 *
 * Background pictures (app/globals.css, app/layout.tsx) cannot be lazy by
 * themselves: a case used to ask for all of them at once, up to 70 files and
 * 3–4 MB, before the reader had scrolled at all (22.12). Every visible section
 * below the first screen now gets `data-bg-far`, which holds its background
 * pictures; the mark goes two and a half screens ahead of it. A section hidden
 * at this width is never marked, so nothing can stay without its picture after
 * a resize.
 *
 * Clips written as `<video data-near-src>` get their file a screen ahead and
 * play only while they are on the screen.
 */
export default function BgRelease() {
  const path = usePathname();
  useEffect(() => {
    const root = document.documentElement;
    const far = [...document.querySelectorAll<HTMLElement>("main > .figma-page, [data-bg-sections] > div")].filter(
      (s) => s.offsetParent && !s.querySelector("[data-bg-sections]") && s.getBoundingClientRect().top > window.innerHeight
    );
    far.forEach((s) => s.setAttribute("data-bg-far", ""));
    // the page is alive: from here on the marks decide, not the wait set in the head
    root.removeAttribute("data-bg-wait");
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      near.unobserve(e.target);
      e.target.removeAttribute("data-bg-far");
    }), { rootMargin: AHEAD });
    far.forEach((s) => near.observe(s));

    const clips = [...document.querySelectorAll<HTMLVideoElement>("video[data-near-src]")];
    const load = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (!e.isIntersecting || v.getAttribute("src")) return;
      v.muted = true;
      v.preload = "auto";
      setClip(v, v.dataset.nearSrc!);
    }), { rootMargin: "100% 0px" });
    const play = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) { v.muted = true; v.play().catch(() => {}); } else v.pause();
    }));
    clips.forEach((v) => { load.observe(v); play.observe(v); });

    return () => { near.disconnect(); load.disconnect(); play.disconnect(); far.forEach((s) => s.removeAttribute("data-bg-far")); };
  }, [path]);
  return null;
}
