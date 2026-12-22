"use client";

import { useEffect } from "react";

/**
 * Autotor case, desktop hero (Ivan, 11–12.12): the diagonal wipe from the Autotor
 * card trailer crosses the laptop screen and turns the dark theme into the light
 * one, which stays.
 * - On arrival it runs right → left.
 * - Only then: no replay on the scroll (Ivan, 12.12). Opened mid-page, it shows the
 *   light screen and the title at once.
 * The AUTOTOR word behind the laptop is left as it is (Ivan, 12.12: no animation).
 *
 * The title under the laptop ("Paid features for Autotor.pl …", Ivan 12.12, as on
 * EazyChange): it rises out of a mask together with each wipe (EazyChange's ss-mask:
 * clipped from below, 60 % lower → in place); it is hidden again, unseen, with the
 * screen. It does not ride the scroll: that put it over the laptop (Ivan, 12.12).
 *
 * The wipe is the trailer's own (Animation/autotor/dive/index.html: wipeProg,
 * wipeClip, wipeLine, wipeShadow, wipeDepth), carried over number for number:
 * - 1.2 s; the edge bursts in, slows almost to a stop at the middle of the screen
 *   and speeds out (one curve, 0.88·f + 0.12·x so it never stands dead still);
 * - the edge leans: its top runs ahead by 2·170 px per 1600 px of height;
 * - a thin white line (3 px, soft dark halo) along it, a wide white feather on the
 *   light side (seen in the trailer render), and a soft shadow 110 px wide on the
 *   dark side (.28 → .12 → 0);
 * - depth: the new theme comes in 6 % larger and 70 px off to its side and settles
 *   ((1 − u)^1.4).
 * Trailer pixels are frame pixels (2192 wide, screen ≈ 2039): here they are scaled
 * to the laptop screen on the page.
 *
 * The hero is generated from Figma (generated/autotor-*\/Hero.tsx); the laptop
 * carries the mark data-hero-shot, the title data-hero-title. The light screen is public/a/autotor-hero-light.webp:
 * the trailer's light "Przyspiesz sprzedaż" screen fitted onto the laptop picture
 * pixel for pixel, transparent around the screen.
 *
 * All sizes (phone and tablet since 17.12). Waits for the card → case flight to land. Reduced motion: the
 * light screen at once.
 */
const LIGHT = "/a/autotor-hero-light.webp";
// the laptop picture is 1760×1090; its screen is x 165–1606, y 26–942 (corners 9)
const IW = 1760, IH = 1090, SX0 = 165, SX1 = 1606, SY0 = 26, SY1 = 942;
// trailer frame px → laptop picture px (screen 1280 page px × 2192/1376 in the frame)
const FR = (SX1 - SX0) / (1280 * 2192 / 1376);
const LEAN = (2 * 170) / 1600;   // horizontal run of the edge per unit of height
const WIPE_MS = 1200;
const ARRIVE_DELAY = 300;
const BACK_DELAY = 150;

/** the trailer's wipeProg: bursts in, nearly stops at the middle, speeds out */
const wipeProg = (x: number) => {
  const m = 0.5, p = 0.5;
  const f = x < m ? p * (1 - (1 - x / m) ** 3) : p + (1 - p) * ((x - m) / (1 - m)) ** 3;
  return 0.88 * f + 0.12 * x;
};
const depth = (u: number) => (1 - u) ** 1.4;
const TITLE_OUT = { clipPath: "inset(0 0 100% 0)", transform: "translateY(60%)" };
const TITLE_IN = { clipPath: "inset(0 0 -20% 0)", transform: "translateY(0)" };

type Side = "R" | "L";   // R: the light theme comes in from the right; L: from the left

// Phone and tablet (17.12): their Figma hero is one wider picture (1384 × 798) with the
// AUTOTOR word baked in; the laptop sits in it at x 114, y 27, 1150 px wide (found by
// matching the desktop laptop picture against it). The wipe runs over that laptop.
const M_W = 1384, M_H = 798, M_X = 114, M_Y = 27, M_LW = 1150;
const visible = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.offsetParent);

export default function AutotorHero() {
  useEffect(() => {
    // each size has its own hero in the page; when the window crosses 800 / 1280 the
    // hero is set up again on the one in sight, then without the wipe (end state)
    let undo: (() => void) | undefined;
    let first = true;
    const setup = () => { undo?.(); undo = init(first); first = false; };
    const mqs = ["(min-width: 800px)", "(min-width: 1280px)"].map((q) => matchMedia(q));
    mqs.forEach((m) => m.addEventListener("change", setup));
    setup();
    return () => { mqs.forEach((m) => m.removeEventListener("change", setup)); undo?.(); };
  }, []);

  // until the script takes over, the title waits hidden; if the script never comes,
  // it shows up by itself after 4 s
  return (
    <style>{`@media (prefers-reduced-motion: no-preference) {
  [data-hero-title] { clip-path: inset(0 0 100% 0); animation: autotor-title-late 0s 4s forwards; }
}
@keyframes autotor-title-late { to { clip-path: none; } }`}</style>
  );
}

function init(arrival: boolean): (() => void) | undefined {
    const shot = visible("[data-hero-shot]");
    const title = visible("[data-hero-title]") ?? null;
    const dark = shot?.querySelector("img");
    if (!shot || !dark) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // where the laptop picture lies in the hero box, in % of it
    const pct = (v: string, d: number) => (v ? parseFloat(v) : d);
    const L = pct(dark.style.left, 0), T = pct(dark.style.top, 0), PW = pct(dark.style.width, 100), PH = pct(dark.style.height, 100);
    const wide = shot.dataset.heroShot === "m";
    const box = {
      position: "absolute", pointerEvents: "none",
      ...(wide
        ? { left: `${L + (PW * M_X) / M_W}%`, top: `${T + (PH * M_Y) / M_H}%`, width: `${(PW * M_LW) / M_W}%`, height: `${(PH * M_LW * IH) / IW / M_H}%` }
        : { left: `${L}%`, top: `${T}%`, width: `${PW}%`, height: `${PH}%` }),
    };
    const light = document.createElement("img");
    light.src = LIGHT; light.alt = ""; light.setAttribute("aria-hidden", "true"); light.decoding = "async";
    Object.assign(light.style, { position: "absolute", inset: "0", width: "100%", height: "100%", maxWidth: "none" });
    const wrap = document.createElement("div");      // holds the light screen, cut along the edge
    wrap.append(light);

    if (still || !arrival) {
      Object.assign(wrap.style, box);
      shot.append(wrap);
      if (title) Object.assign(title.style, { animation: "none", clipPath: "none" });
      return () => { wrap.remove(); if (title) Object.assign(title.style, { animation: "", clipPath: "" }); };
    }

    // the title: out of sight until the wipe, then it rises out of its mask
    let titleAnim: Animation | null = null;
    // the script came later than 4 s and the title has already shown up by itself: it stays, it
    // doesn't hide to rise again (22.12, as in PotHero)
    const late = !!title && getComputedStyle(title).clipPath === "none";
    const titleOut = () => {
      if (!title) return;
      titleAnim?.cancel(); titleAnim = null;
      title.style.animation = "none";
      Object.assign(title.style, TITLE_OUT);
    };
    /** the title rises out of its mask (or, reversed, sinks back into it) with the wipe */
    const titleMove = (delay: number, back: boolean) => {
      if (!title || late) return;
      titleAnim?.cancel();
      const a = title.animate([TITLE_OUT, TITLE_IN], {
        duration: WIPE_MS, delay, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both", direction: back ? "reverse" : "normal",
      });
      titleAnim = a;
      a.finished.then(() => {
        if (titleAnim !== a) return;
        if (back) Object.assign(title.style, TITLE_OUT);
        else { title.style.clipPath = "none"; title.style.transform = ""; }
        a.cancel(); titleAnim = null;
      }).catch(() => {});
    };
    if (late) Object.assign(title!.style, { animation: "none", clipPath: "none" }); else titleOut();

    // everything of the wipe stays inside the screen
    const screen = document.createElement("div");
    Object.assign(screen.style, box, {
      overflow: "hidden",
      clipPath: `inset(${(SY0 / IH) * 100}% ${((IW - SX1) / IW) * 100}% ${((IH - SY1) / IH) * 100}% ${(SX0 / IW) * 100}% round 4.5px)`,
    });
    Object.assign(wrap.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%" });
    const shade = document.createElement("div");   // soft shadow on the dark side of the edge
    const glow = document.createElement("div");    // soft white feather on the light side
    const line = document.createElement("div");
    screen.append(shade, wrap, glow, line);
    shot.append(screen);

    const toDark = () => { wrap.style.clipPath = "inset(0 0 0 100%)"; };
    toDark();

    let cancelled = false;
    let anims: Animation[] = [];
    const stop = () => { anims.forEach((a) => a.cancel()); anims = []; };

    /** run the wipe from `side`; it ends on the light screen. `back`: the same wipe
     *  played backwards, ending on the dark screen */
    const play = (side: Side, delay: number, back = false) => {
      stop();
      const W = screen.clientWidth, H = screen.clientHeight;
      if (!W || !H) return;
      const s = W / IW;                                   // picture px → page px
      const x0 = SX0 * s, x1 = SX1 * s, yMid = ((SY0 + SY1) / 2) * s, sh = (SY1 - SY0) * s;
      const run = (LEAN * sh) / 2;                        // the edge's lean either side of the middle
      const pad = 20 * FR * s;
      const right = x1 + run + pad, left = x0 - run - pad;
      const midX = (u: number) => (side === "R" ? right + (left - right) * u : left + (right - left) * u);
      const at = (u: number, y: number) => midX(u) + LEAN * (yMid - y);
      const skew = `skewX(${(-Math.atan(LEAN) * 180) / Math.PI}deg)`;
      const lineW = Math.max(1, 3 * FR * s), halo = 30 * FR * s, shadeW = 110 * FR * s, glowW = 0.06 * (x1 - x0);
      const dir = side === "R" ? 1 : -1;                  // which way the light side lies from the edge
      const tall = { top: `${-0.1 * H}px`, height: `${1.2 * H}px`, position: "absolute" };
      const oy = `${yMid + 0.1 * H}px`;

      Object.assign(line.style, tall, {
        left: "0", width: `${lineW}px`, marginLeft: `${-lineW / 2}px`, background: "rgba(255,255,255,.9)",
        boxShadow: `0 0 ${halo}px rgba(0,0,0,.3)`, transformOrigin: `50% ${oy}`, display: "",
      });
      Object.assign(shade.style, tall, {
        left: dir > 0 ? `${-shadeW}px` : "0", width: `${shadeW}px`,
        background: `linear-gradient(to ${dir > 0 ? "left" : "right"}, rgba(0,0,0,.28), rgba(0,0,0,.12) 35%, rgba(0,0,0,0))`,
        transformOrigin: `${dir > 0 ? "100%" : "0"} ${oy}`, display: "",
      });
      Object.assign(glow.style, tall, {
        left: dir > 0 ? "0" : `${-glowW}px`, width: `${glowW}px`,
        background: `linear-gradient(to ${dir > 0 ? "right" : "left"}, rgba(255,255,255,.95), rgba(255,255,255,.55) 35%, rgba(255,255,255,0))`,
        transformOrigin: `${dir > 0 ? "0" : "100%"} ${oy}`, display: "",
      });
      light.style.transformOrigin = `${(x0 + x1) / 2}px ${yMid}px`;

      // the trailer's curve, sampled finely: it keeps time even if frames drop
      const N = 72;
      const F = Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N, u = wipeProg(t);
        return { t, u, d: depth(u), x: midX(u) };
      });
      const clip = (u: number) =>
        side === "R"
          ? `polygon(${at(u, 0)}px 0px, ${W}px 0px, ${W}px ${H}px, ${at(u, H)}px ${H}px)`
          : `polygon(0px 0px, ${at(u, 0)}px 0px, ${at(u, H)}px ${H}px, 0px ${H}px)`;
      const opts: KeyframeAnimationOptions = { duration: WIPE_MS, delay, easing: "linear", fill: "both", direction: back ? "reverse" : "normal" };
      const edge = (el: HTMLElement) =>
        el.animate(F.map(({ t, x }) => ({ offset: t, transform: `translateX(${x}px) ${skew}` })), opts);
      const wipe = wrap.animate(F.map(({ t, u }) => ({ offset: t, clipPath: clip(u) })), opts);
      titleMove(delay, back);
      anims = [
        wipe,
        light.animate(F.map(({ t, d }) => ({ offset: t, transform: `translateX(${dir * 70 * FR * s * d}px) scale(${1 + 0.06 * d})` })), opts),
        edge(line), edge(shade), edge(glow),
      ];
      wipe.finished.then(() => {
        if (cancelled) return;
        stop();
        if (back) toDark(); else wrap.style.clipPath = "";
        [line, shade, glow].forEach((e) => (e.style.display = "none"));
      }).catch(() => {});
    };

    // arrival: once the card → case flight has landed and both screens are drawn
    const landed = () =>
      new Promise<void>((res) => {
        const root = document.documentElement;
        if (!root.classList.contains("card-dive")) return res();
        const mo = new MutationObserver(() => { if (!root.classList.contains("card-dive")) { mo.disconnect(); res(); } });
        mo.observe(root, { attributes: true, attributeFilter: ["class"] });
      });
    dark.loading = "eager";
    const drawn = Promise.race([
      Promise.all([dark.decode().catch(() => {}), light.decode().catch(() => {})]),
      new Promise((ok) => setTimeout(ok, 1200)),
    ]);
    // it plays once, on arrival; no replay on the scroll (Ivan, 12.12, 15:48)
    Promise.all([landed(), drawn]).then(() => {
      if (cancelled) return;
      if (scrollY > 40) {                                       // opened mid-page: the end state, no wipe
        wrap.style.clipPath = "";
        if (title) Object.assign(title.style, { animation: "none", clipPath: "none", transform: "", translate: "" });
        return;
      }
      play("R", ARRIVE_DELAY);
    });

    return () => {
      cancelled = true;
      stop(); titleAnim?.cancel();
      screen.remove();
      if (title && !late) Object.assign(title.style, { animation: "", clipPath: "", transform: "", translate: "", opacity: "" });
    };
}
