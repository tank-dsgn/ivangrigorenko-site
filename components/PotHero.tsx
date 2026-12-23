"use client";

import { useEffect } from "react";
import { onScrollAway } from "@/lib/heroWatch";

/**
 * Pot case, desktop hero (Ivan, 12.12): the phones of the hero picture stand in
 * diagonal columns; after the page opens they start to drift, slowly and for good,
 * one column up, the next down, and so on. Not tied to the scroll.
 *
 * The first frame is the picture itself (Ivan: "these screens, at the start"). The
 * picture is one flat image, so it was cut into its phones (public/a/pot-hero/c<k>_<j>,
 * column k, row j; scratchpad build_tiles.py): every pixel of the picture sits in
 * exactly one tile, so at rest the tiles put back the picture 1:1. Where the picture
 * cuts a phone at its edge, the hidden part was completed from the same screen in
 * Figma where it exists, otherwise rebuilt from the Pot prototype; it only shows
 * once the phone has moved in. Phones that come after them are from the prototype and
 * the Figma screens of the case (pool<n>).
 *
 * Geometry is in the picture's pixels (3000 × 1131), turned upright (−30°): columns
 * 524.5 apart, rows 1028.5 apart, each column with its own offset.
 *
 * The tiles hold the devices only, so the hero's green is one background for all of them.
 * The flat picture stays until the tiles of the first frame are decoded, then they take
 * its place in the same frame (no fade: they are the same picture), so nothing shows
 * through during the card → case flight. The drift starts after the flight has landed.
 * Scrolled down: the phones stop and slide back to the first frame; back at the Hero, they drift
 * again (Ivan, 23.12; lib/heroWatch).
 * All widths (phone and tablet since 18.12): the same columns in the smaller hero of the
 * phone/tablet layouts; the drift speed and the shadows scale with the picture, so the phones
 * move as calmly as on desktop. Rebuilt when the window changes the hero's size (rotation).
 * Reduced motion or Save-Data: the flat picture, as before.
 */
const IMG_W = 3000;
const ROT_W = 3163, ROT_H = 2479;     // the picture turned upright: its bounding box
const Q = 524.5, P = 1028.5, X0 = 774.5;
const CW = 526, CH = 1029;            // a tile
const TILT = 30;
const PHASE: Record<number, number> = { [-1]: 1583, 0: 1239.5, 1: 913, 2: 1426, 3: 727.5, 4: 567, 5: 1100 };
const ORIG: Record<number, number[]> = { [-1]: [0, 1], 0: [0, 1], 1: [0, 1], 2: [-1, 0], 3: [-1, 0, 1], 4: [-1, 0, 1], 5: [0] };
const POOL = 16;
const K = 6;                          // tiles in one loop of a column
const SPEED = 30;                     // css px per second (faster, Ivan 12.12)
const HOME = 300;                     // ms to slide back to the first frame
const RAMP = 500;                     // ms to get up to speed: starts at once, no visible wait

// the tiles hold the device only; the hero's own green stays one background for all of
// them, and each phone casts the same soft shadow (Ivan: no backgrounds of their own)
// as soft and wide as in the original picture (Ivan, 15.12); k — the hero's size against desktop
const shadow = (k: number) => `drop-shadow(0 ${18 * k}px ${26 * k}px rgba(0,0,0,.5)) drop-shadow(0 0 ${34 * k}px rgba(0,0,0,.55))`;
const DESK_S = 2186 / IMG_W;          // the scale of the picture in the desktop hero
const TITLE_OUT = { clipPath: "inset(0 0 100% 0)", translate: "0 60%" };
const TITLE_IN = { clipPath: "inset(0 0 -20% 0)", translate: "0 0" };
const TITLE_MS = 900;

const mod = (a: number, n: number) => ((a % n) + n) % n;
const shown = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.getClientRects().length > 0) ?? null;

export default function PotHero() {
  useEffect(() => {
    if (!document.querySelector("[data-pot-hero]")) return;
    const titles = [...document.querySelectorAll<HTMLElement>("[data-hero-title]")];
    const flat = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (flat) {
      titles.forEach((t) => Object.assign(t.style, { animation: "none", clipPath: "none" }));
      document.querySelectorAll<HTMLElement>("[data-pot-hero]").forEach((h) => h.style.setProperty("background-image", "url(/a/4ca6e7e6e19b69b8a354d5cc6ccd927909b14dd3.webp)", "important"));
      return;
    }
    // the title waits under its mask until the flight has landed, then rises out of it
    // (the same move as the headings of EazyChange); once per page
    let titleAnim: Animation | null = null;
    // the script came later than 4 s and the title has already shown up by itself: it stays, it
    // doesn't hide to rise again (22.12)
    const late = titles.some((t) => t.getClientRects().length > 0 && getComputedStyle(t).clipPath === "none");
    let titleDone = late;
    titles.forEach((t) => { t.style.animation = "none"; Object.assign(t.style, late ? { clipPath: "none" } : TITLE_OUT); });

    // scrolled away before the title has risen: it stands in its place at once
    let titleStood = false;
    const unwatchTitle = onScrollAway(() => {
      titleStood = titleDone = true;
      titleAnim?.cancel();
      titles.forEach((t) => Object.assign(t.style, { clipPath: "none", translate: "" }));
    });

    // wait for the card → case flight to land (the html carries .card-dive meanwhile)
    const landed = () => new Promise<void>((res) => {
      const root = document.documentElement;
      if (!root.classList.contains("card-dive")) return res();
      const mo = new MutationObserver(() => { if (!root.classList.contains("card-dive")) { mo.disconnect(); res(); } });
      mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    });

    let gone = false;
    const build = (host: HTMLElement) => {
    let dead = false;
    const s = host.offsetWidth / IMG_W;
    const k = s / DESK_S;                                  // 1 on desktop, ~0.4 on a phone
    const speed = SPEED * Math.max(0.45, Math.min(1, k));
    const SHADOW = shadow(Math.max(0.4, Math.min(1, k)));
    const L = K * P * s;                                   // one loop, css px
    const stage = document.createElement("div");
    stage.setAttribute("aria-hidden", "true");
    Object.assign(stage.style, {
      position: "absolute", width: `${ROT_W * s}px`, height: `${ROT_H * s}px`,
      left: `${(host.offsetWidth - ROT_W * s) / 2}px`, top: `${(host.offsetHeight - ROT_H * s) / 2}px`,
      transform: `rotate(${TILT}deg)`, pointerEvents: "none", visibility: "hidden",
    });

    const first: HTMLImageElement[] = [];
    const cols: { el: HTMLElement; dir: number }[] = [];
    for (const key of Object.keys(PHASE)) {
      const k = +key;
      const orig = ORIG[k];
      const j0 = orig[0];
      const dir = mod(k, 2) === 0 ? -1 : 1;               // -1: up, 1: down
      const col = document.createElement("div");
      Object.assign(col.style, { position: "absolute", left: `${(X0 + Q * k - CW / 2) * s}px`, top: "0", width: `${CW * s}px`, height: "100%", willChange: "transform" });
      // the tiles needed while the column travels one loop
      const lo = dir < 0 ? 0 : -L / s, hi = dir < 0 ? ROT_H + L / s : ROT_H;
      const jFrom = Math.floor((lo - PHASE[k] - CH / 2) / P), jTo = Math.ceil((hi - PHASE[k] + CH / 2) / P);
      for (let j = jFrom; j <= jTo; j++) {
        const slot = mod(j - j0, K);
        const name = slot < orig.length ? `c${k}_${j0 + slot}` : `pool${mod(k * 5 + slot * 3, POOL)}`;
        const img = document.createElement("img");
        img.src = `/a/pot-hero/${name}.webp`; img.alt = ""; img.decoding = "async"; img.draggable = false;
        Object.assign(img.style, {
          position: "absolute", left: "0", top: `${(PHASE[k] + P * j - CH / 2) * s}px`,
          width: `${CW * s}px`, height: `${CH * s}px`, maxWidth: "none",
          filter: SHADOW,
        });
        col.append(img);
        if (slot < orig.length && j === j0 + slot) { img.fetchPriority = "high"; first.push(img); }
      }
      stage.append(col);
      cols.push({ el: col, dir });
    }
    host.append(stage);

    let anims: Animation[] = [];
    let ready = false, on = false, unwatch = () => {};

    /** the reader scrolls away: every column slides back to the first frame, by the shorter way
     *  round its loop (a whole loop on is the same picture) */
    const stopCols = () => {
      on = false; unwatch();
      const back = anims.map((a, i) => {
        const { el, dir } = cols[i];
        const f = a.effect?.getComputedTiming().progress ?? 0;
        a.cancel();
        return el.animate([{ transform: `translateY(${dir * L * f}px)` }, { transform: `translateY(${f > 0.5 ? dir * L : 0}px)` }], { duration: HOME, easing: "cubic-bezier(.2,.7,.2,1)" });
      });
      anims = back;
    };
    const startCols = () => {
      if (on) return;
      on = true;
      anims.forEach((a) => a.cancel()); anims = [];
      unwatch = onScrollAway(stopCols);
      for (const { el, dir } of cols) {
        const a = el.animate([{ transform: "translateY(0)" }, { transform: `translateY(${dir * L}px)` }], {
          duration: (L / speed) * 1000, iterations: Infinity, easing: "linear",
        });
        a.playbackRate = 0;
        anims.push(a);
      }
      // start gently: from still to full speed
      const t0 = performance.now();
      const ramp = (now: number) => {
        if (dead || !on) return;
        const u = Math.min(1, (now - t0) / RAMP);
        const r = u * u * (3 - 2 * u);
        anims.forEach((a) => { a.playbackRate = r; });
        if (u < 1) requestAnimationFrame(ramp);
      };
      requestAnimationFrame(ramp);
    };

    // back at the Hero: the phones drift again
    let last = scrollY;
    const onScroll = () => {
      const up = scrollY < last; last = scrollY;
      if (ready && !on && up && scrollY < host.offsetHeight * 0.15) startCols();
    };
    addEventListener("scroll", onScroll, { passive: true });

    Promise.all(first.map((i) => i.decode().catch(() => {}))).then(async () => {
      if (dead) return;
      // the phones fade in over the plain green; the picture with its own shadows is never shown
      stage.style.visibility = "visible";
      stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-out" });
      // the phones move at once; only the title waits for the card flight to land
      ready = true;
      if (scrollY <= 40) startCols();
      if (titleDone) return;
      titleDone = true;
      await landed();
      if (gone || titleStood) return;
      const title = shown("[data-hero-title]");
      titles.filter((t) => t !== title).forEach((t) => Object.assign(t.style, { clipPath: "none", translate: "" }));
      if (title) {
        const a = title.animate([TITLE_OUT, TITLE_IN], { duration: TITLE_MS, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" });
        titleAnim = a;
        a.finished.then(() => { if (gone) return; Object.assign(title.style, { clipPath: "none", translate: "" }); a.cancel(); }).catch(() => {});
      } else titles.forEach((t) => Object.assign(t.style, { clipPath: "none", translate: "" }));
    });

    return () => {
      dead = true; on = false;
      unwatch(); removeEventListener("scroll", onScroll);
      anims.forEach((a) => a.cancel());
      stage.remove();
    };
    };

    // one stage in the hero that is on screen; built again when that hero changes size
    // (phone ↔ tablet ↔ desktop, rotation); the mobile address bar changes only the height
    let host = shown("[data-pot-hero]");
    let w = host?.offsetWidth ?? 0;
    let drop = host ? build(host) : () => {};
    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const h = shown("[data-pot-hero]");
        if (h === host && (h?.offsetWidth ?? 0) === w) return;
        drop(); host = h; w = h?.offsetWidth ?? 0;
        drop = h ? build(h) : () => {};
      }, 150);
    };
    addEventListener("resize", onResize);

    return () => {
      gone = true;
      unwatchTitle();
      clearTimeout(timer);
      removeEventListener("resize", onResize);
      drop();
      titleAnim?.cancel();
      if (!late) titles.forEach((t) => Object.assign(t.style, { animation: "", clipPath: "", translate: "" }));
    };
  }, []);

  // until the script takes over, the title waits hidden; if the script never
  // comes, it shows up by itself after 4 s
  return (
    <style>{`@media (prefers-reduced-motion: no-preference) {
  [data-hero-title] { clip-path: inset(0 0 100% 0); animation: pot-title-late 0s 4s forwards; }
  /* the static picture has its own, different shadows: never show it, only the live phones (Ivan, 15.12) */
  [data-pot-hero] { background-image: none !important; }
}
@keyframes pot-title-late { to { clip-path: none; } }
/* phone and tablet: the rows of screens that swipe sideways stop on a screen, gently */
@media (max-width: 1279.98px) {
  [data-pot-row] { scroll-snap-type: x proximity; scroll-padding-inline: 20px; }
  [data-pot-row] > * { scroll-snap-align: start; }
}`}</style>
  );
}
