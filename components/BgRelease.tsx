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

    const clips = new Set<HTMLVideoElement>();
    const seen = new Set<HTMLVideoElement>();
    // Giving a clip its file stops a play() asked for before it. After a jump (a language switch, Back, a link)
    // both observers fire together, in either order, and the clip stood still: so it is asked again
    // each time something could have stopped it (no. 65).
    const run = (v: HTMLVideoElement) => {
      if (!seen.has(v) || document.hidden || !v.paused || !v.getAttribute("src")) return;
      v.muted = true;
      v.play().catch(() => {});
    };
    const give = (v: HTMLVideoElement) => {
      if (v.getAttribute("src")) return;
      v.muted = true;
      v.preload = "auto";
      setClip(v, v.dataset.nearSrc!);
    };
    const load = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) { give(v); run(v); }
    }), { rootMargin: "100% 0px" });
    // several entries for one clip can come at once: the last one is how things stand
    const play = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) { seen.add(v); give(v); run(v); } else { seen.delete(v); v.pause(); }
    }));
    const ready = (e: Event) => run(e.currentTarget as HTMLVideoElement);
    // also the ones a component puts on the page later (PotTouch, on "clips-added")
    const add = () => document.querySelectorAll<HTMLVideoElement>("video[data-near-src]").forEach((v) => {
      if (clips.has(v)) return;
      clips.add(v); load.observe(v); play.observe(v); v.addEventListener("canplay", ready);
    });
    add();
    window.addEventListener("clips-added", add);
    // back to the tab, Back from the browser's memory; the first touch starts it where the phone forbids autoplay (Low Power Mode)
    const all = () => clips.forEach(run);
    const wakes: [EventTarget, string][] = [[document, "visibilitychange"], [window, "pageshow"], [window, "focus"], [window, "touchend"], [window, "click"]];
    wakes.forEach(([t, n]) => t.addEventListener(n, all, { passive: true }));

    return () => { near.disconnect(); load.disconnect(); play.disconnect(); window.removeEventListener("clips-added", add); clips.forEach((v) => v.removeEventListener("canplay", ready)); wakes.forEach(([t, n]) => t.removeEventListener(n, all)); far.forEach((s) => s.removeAttribute("data-bg-far")); };
  }, [path]);
  return null;
}
