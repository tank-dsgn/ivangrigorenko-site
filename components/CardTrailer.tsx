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
 * Fitting: the clips are cut to 1.37 (VV to 1.75), the windows run from 1.07
 * to 1.67 across the sizes. Filling the window cut off the content at the
 * edges, so the poster and the clip fit the window whole. The room left over,
 * above and below or at the sides, is filled by a canvas under them: it
 * stretches the outermost row (or column) of the current picture out to the
 * window's edge, squeezed to 8 pixels so that it only carries colour: a white
 * screen goes on white, a dark gradient goes on as the same gradient, and the
 * edge does not show. The canvas is drawn at a
 * quarter of the window's size and slightly blurred: it only shows colour.
 *
 * Off when the visitor asks for reduced motion: then only the poster.
 */
export default function CardTrailer({
  src,
  poster,
}: {
  src: string;
  poster: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const fill = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const video = ref.current;
    const img = still.current;
    const canvas = fill.current;
    const card = video?.closest("a");
    const ctx = canvas?.getContext("2d");
    if (!video || !img || !canvas || !card || !ctx) return;

    let on = false;
    // draw the picture fitted whole, and stretch its outer rows into the room left over
    const paint = () => {
      const src = on ? video : img;
      const sw = on ? video.videoWidth : img.naturalWidth;
      const sh = on ? video.videoHeight : img.naturalHeight;
      const cw = canvas.width;
      const ch = canvas.height;
      if (!sw || !sh || !cw || !ch) return;
      const k = Math.min(cw / sw, ch / sh);
      const w = sw * k;
      const h = sh * k;
      const x = (cw - w) / 2;
      const y = (ch - h) / 2;
      ctx.drawImage(src, x, y, w, h);
      // the outer row is squeezed to 8 pixels first, so a cut-off button or
      // line of text becomes a soft run of colour instead of streaks
      const e = 2; // a couple of pixels in, past any antialiased edge
      if (y > 0.25) {
        edge(src, 0, e, sw, 1, 8, 1, x, 0, w, y + 1);
        edge(src, 0, sh - e - 1, sw, 1, 8, 1, x, y + h - 1, w, ch - y - h + 1);
      }
      if (x > 0.25) {
        edge(src, e, 0, 1, sh, 1, 8, 0, y, x + 1, h);
        edge(src, sw - e - 1, 0, 1, sh, 1, 8, x + w - 1, y, cw - x - w + 1, h);
      }
    };
    const strip = document.createElement("canvas");
    const sctx = strip.getContext("2d");
    const edge = (
      src: CanvasImageSource,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      tw: number,
      th: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
    ) => {
      if (!sctx) return;
      strip.width = tw;
      strip.height = th;
      sctx.drawImage(src, sx, sy, sw, sh, 0, 0, tw, th);
      ctx.drawImage(strip, 0, 0, tw, th, dx, dy, dw, dh);
    };

    const size = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      canvas.width = Math.max(1, Math.round(width / 4));
      canvas.height = Math.max(1, Math.round(height / 4));
      paint();
    });
    size.observe(canvas);
    if (img.complete) paint();
    img.addEventListener("load", paint);

    const cleanStill = () => {
      size.disconnect();
      img.removeEventListener("load", paint);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return cleanStill;

    let frame = 0;
    const loop = () => {
      paint();
      frame = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(loop)
        : requestAnimationFrame(loop);
    };
    const unloop = () => {
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
    };

    const show = () => {
      on = true;
      unloop();
      loop();
      video.dataset.on = img.dataset.off = "";
    };
    const start = () => {
      video.preload = "auto";
      video.currentTime = 0;
      video.play().catch(() => {});
    };
    const stop = () => {
      video.pause();
      unloop();
      on = false;
      delete video.dataset.on;
      delete img.dataset.off;
      if (video.currentTime) video.currentTime = 0; // a seek on an unloaded clip would start loading it
      paint();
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
        cleanStill();
        near.disconnect();
        unloop();
        card.removeEventListener("mouseenter", start);
        card.removeEventListener("mouseleave", stop);
        video.removeEventListener("playing", show);
      };
    }

    // A phone has no hover, so the card the reader is looking at plays: the
    // one crossing the middle of the screen (a band 10% high). Scroll on to
    // the next card and this one stops and goes back to its poster; scroll
    // back and it starts over (2026-12-07, Ivan's request).
    const seen = new IntersectionObserver(
      ([e]) => (e.isIntersecting ? start() : stop()),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    seen.observe(card);
    return () => {
      cleanStill();
      seen.disconnect();
      unloop();
      video.removeEventListener("playing", show);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <canvas
        ref={fill}
        className="absolute inset-0 h-full w-full scale-105 blur-sm"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={still}
        src={poster}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full max-w-none object-contain data-[off]:opacity-0"
      />
      <video
        ref={ref}
        src={src}
        muted
        loop
        playsInline
        preload="none"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full object-contain opacity-0 data-[on]:opacity-100"
      />
    </div>
  );
}
