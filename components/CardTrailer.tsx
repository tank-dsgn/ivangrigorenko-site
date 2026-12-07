"use client";

import { useEffect, useRef } from "react";

/**
 * The trailer playing over the poster in a card window (2026-12-07).
 *
 * With a mouse: it starts from the beginning when the cursor enters the card
 * and stops the moment it leaves, back on the poster at once, with no reverse
 * motion. Cards in view load their clip ahead, so the hover starts without a
 * wait.
 *
 * On a phone or tablet there is no hover: the clip starts once the card is
 * nearly all on screen (60%) and resets to the poster when it is scrolled off.
 *
 * Off when the visitor asks for reduced motion. The poster underneath is the
 * clip's first frame, so a start or a stop shows no jump.
 */
export default function CardTrailer({ src }: { src: string }) {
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
      video.currentTime = 0;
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

    let playing = false;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio >= 0.6 && !playing) {
          playing = true;
          start();
        } else if (!e.isIntersecting && playing) {
          playing = false;
          stop();
        }
      },
      { threshold: [0, 0.6] },
    );
    seen.observe(card);
    return () => {
      seen.disconnect();
      video.removeEventListener("playing", show);
    };
  }, []);

  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 data-[on]:opacity-100"
    />
  );
}
