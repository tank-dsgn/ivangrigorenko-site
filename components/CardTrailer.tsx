"use client";

import { useEffect, useRef, useState } from "react";
import type { TrailerCut } from "@/lib/trailers";

/**
 * The trailer in a card window: its poster, and the clip playing over it
 * (2026-12-07).
 *
 * With a mouse: the clip starts from the beginning when the cursor enters the
 * card and stops the moment it leaves, back on the poster at once, with no
 * reverse motion. Cards in view load their clip ahead, so the hover starts
 * without a wait.
 *
 * On a phone or tablet there is no hover: the clip plays while the card
 * crosses the middle of the screen, and stops, back on the poster, once the
 * next card takes its place.
 *
 * Each clip comes in two cuts, wide and square (lib/trailers.ts). The card
 * measures its window and plays the cut whose proportions are closest, so the
 * crop at the edges stays small; the poster and the clip fill the window from
 * the centre. Fitting the clip whole and filling the room left over with its
 * blurred edge colour was tried and turned down by Ivan (2026-12-07): no
 * fields around the clip (2026-12-08).
 *
 * The clip's file is not named in the markup: the page sets it only when it is
 * about to play, so a phone fetches only the clips of the cards the reader
 * actually scrolls to (SEO/speed audit, 17.12). When the visitor asks the
 * browser to save data, only the poster.
 *
 * The first card's poster (priority) loads at once, not lazily: it is the
 * largest picture on the first screen of a phone (LCP).
 *
 * Off when the visitor asks for reduced motion: then only the poster.
 */
export const phoneOnly = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
/** The lightest file this browser says it can play smoothly: HEVC in Safari, AV1 elsewhere, else H.264.
 *  "probably" only: a browser that answers "maybe" gets H.264 (2026-12-22) */
const fileFor = (video: HTMLVideoElement, cut: TrailerCut) => {
  const can = (codec: string) => video.canPlayType(`video/mp4; codecs="${codec}"`) === "probably";
  const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iphone|ipad/i.test(navigator.userAgent);
  if (safari) return can("hvc1.1.6.L93.B0") ? cut.hevc : cut.video;
  return can("av01.0.05M.08") ? cut.av1 : cut.video;
};
export default function CardTrailer({ cuts, first, scrollPlay = false, priority = false, alt = "" }: { cuts: TrailerCut[]; first: number; scrollPlay?: boolean; priority?: boolean; alt?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(first);
  const cut = useRef(cuts[first]);
  useEffect(() => { cut.current = cuts[i]; }, [cuts, i]);

  // the cut closest to the window's proportions
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const pick = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      const off = (c: TrailerCut) => Math.abs(Math.log(width / height / c.aspect));
      setI(cuts.reduce((b, c, k) => (off(c) < off(cuts[b]) ? k : b), 0));
    };
    pick();
    const watch = new ResizeObserver(pick);
    watch.observe(el);
    return () => watch.disconnect();
  }, [cuts]);

  // the clip's file is set only once the page means to play it (arm, below); a change of
  // cut follows it if it is already set
  useEffect(() => {
    const video = ref.current;
    if (video?.getAttribute("src")) video.src = fileFor(video, cuts[i]);
  }, [cuts, i]);

  // scrollPlay (the home page cards, desktop; 2026-12-10, Ivan's request after lusion.co):
  // the card crossing the middle of the screen plays its clip once, back on the poster at
  // the end (the first frame is the last). Scroll away and back — it plays again. The
  // cursor on the card keeps it looping, as before.
  useEffect(() => {
    const video = ref.current;
    const card = video?.closest("a");
    if (!video || !card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const show = () => (video.dataset.on = "");
    const arm = () => {
      if (video.getAttribute("src")) return;
      video.src = fileFor(video, cut.current);
    };
    const start = () => {
      arm();
      video.preload = "auto";
      video.currentTime = 0;
      video.play().catch(() => {});
    };
    const stop = () => {
      video.pause();
      delete video.dataset.on;
      if (video.currentTime) video.currentTime = 0; // a seek on an unloaded clip would start loading it
    };
    video.addEventListener("playing", show);

    // saving data: the poster only, no clip (see above)
    if (phoneOnly()) return () => video.removeEventListener("playing", show);

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      let hovered = false;
      const once = () => { if (!hovered) stop(); };
      video.addEventListener("ended", once);
      const enter = () => {
        hovered = true;
        video.loop = true;
        if (video.paused) start();   // already playing from the scroll — carry on, no restart
      };
      const leave = () => { hovered = false; stop(); };
      const band = scrollPlay
        ? new IntersectionObserver(([e]) => {
            if (hovered) return;
            if (e.isIntersecting) { video.loop = false; start(); }
            else stop();
          }, { rootMargin: "-45% 0px -45% 0px" })
        : null;
      band?.observe(card);
      // load ahead once the card is close to the screen
      const near = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          arm();
          video.preload = "auto";
          near.disconnect();
        },
        { rootMargin: "200px 0px" },
      );
      near.observe(card);
      card.addEventListener("mouseenter", enter);
      card.addEventListener("mouseleave", leave);
      return () => {
        near.disconnect();
        band?.disconnect();
        card.removeEventListener("mouseenter", enter);
        card.removeEventListener("mouseleave", leave);
        video.removeEventListener("playing", show);
        video.removeEventListener("ended", once);
      };
    }

    // A tablet has no hover, so the card the reader is looking at plays: the
    // one crossing the middle of the screen (a band 10% high). Scroll on to
    // the next card and this one stops and goes back to its poster; scroll
    // back and it starts over (2026-12-07, Ivan's request).
    // Since 17.12 (Ivan) it plays once, as on a desktop, back on the poster at the end
    video.addEventListener("ended", stop);
    // the clip starts loading once its card is on the screen, so it is ready by the middle
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      arm();
      video.preload = "auto";
      near.disconnect();
    });
    near.observe(card);
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { video.loop = false; start(); }
      else stop();
    }, { rootMargin: "-45% 0px -45% 0px" });
    seen.observe(card);
    return () => {
      near.disconnect();
      seen.disconnect();
      video.removeEventListener("playing", show);
      video.removeEventListener("ended", stop);
    };
  }, [scrollPlay]);

  // the light file failed after all: the H.264 one, once
  const fall = () => {
    const video = ref.current;
    if (!video?.src || video.src.endsWith(cuts[i].video)) return;
    const on = "on" in video.dataset || !video.paused;
    video.src = cuts[i].video;
    if (on) video.play().catch(() => {});
  };

  // the poster is hidden while the clip plays over it: otherwise its dark edge showed through
  // the clip's antialiased rounded corners as a rim (Ivan, 17.12)
  return (
    <div ref={box} className="pointer-events-none absolute inset-0 [&:has(>video[data-on])>img]:invisible" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cuts[i].poster}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className="absolute inset-0 h-full w-full max-w-none object-cover"
      />
      <video
        ref={ref}
        onError={fall}
        muted
        loop
        playsInline
        preload="none"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full object-cover opacity-0 data-[on]:opacity-100"
      />
    </div>
  );
}
