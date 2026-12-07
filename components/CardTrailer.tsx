"use client";

import { useEffect, useRef } from "react";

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
 * The poster and the clip fill the window from the centre. A window of other
 * proportions than the clip's crops its edges; fitting the clip whole and
 * filling the room left over with its blurred edge colour was tried and
 * turned down by Ivan (2026-12-07): no fields around the clip.
 *
 * Off when the visitor asks for reduced motion: then only the poster.
 */
export default function CardTrailer({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    const card = video?.closest("a");
    if (!video || !card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const show = () => (video.dataset.on = "");
    const start = () => {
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

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      // load ahead once the card is close to the screen
      const near = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          video.preload = "auto";
          near.disconnect();
        },
        { rootMargin: "200px 0px" },
      );
      near.observe(card);
      card.addEventListener("mouseenter", start);
      card.addEventListener("mouseleave", stop);
      return () => {
        near.disconnect();
        card.removeEventListener("mouseenter", start);
        card.removeEventListener("mouseleave", stop);
        video.removeEventListener("playing", show);
      };
    }

    // A phone has no hover, so the card the reader is looking at plays: the
    // one crossing the middle of the screen (a band 10% high). Scroll on to
    // the next card and this one stops and goes back to its poster; scroll
    // back and it starts over (2026-12-07, Ivan's request).
    const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), {
      rootMargin: "-45% 0px -45% 0px",
    });
    seen.observe(card);
    return () => {
      seen.disconnect();
      video.removeEventListener("playing", show);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full max-w-none object-cover"
      />
      <video
        ref={ref}
        src={src}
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
