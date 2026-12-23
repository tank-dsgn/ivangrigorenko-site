"use client";

import { useEffect } from "react";
import { onReturn, onScrollAway } from "@/lib/heroWatch";

/**
 * Autotor case, desktop hero (Ivan, 11–12.12): the diagonal wipe from the Autotor
 * card trailer crosses the laptop screen and turns the dark theme into the light
 * one, which stays.
 * - On arrival it runs right → left.
 * - Again each time the reader comes back to the Hero from below (Ivan, 23.12, instead of "no
 *   replay" of 12.12); the dark screen is put back while the Hero is out of sight. Opened mid-page, it shows the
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
 * One moving layer carries it all (23.12): the light screen is cut by a leaning box that slides,
 * and the line, the feather and the shadow are fixed to that box's edge. Transforms only, no
 * animated clip-path: on iOS the clip ran on the page's thread and the line on the graphics one,
 * so on a busy phone the line came off the edge of the light screen.
 * Trailer pixels are frame pixels (2192 wide, screen ≈ 2039): here they are scaled
 * to the laptop screen on the page.
 *
 * The hero is generated from Figma (generated/autotor-*\/Hero.tsx); the laptop
 * carries the mark data-hero-shot, the title data-hero-title. The light screen is public/a/autotor-hero-light.webp:
 * the trailer's light "Przyspiesz sprzedaż" screen fitted onto the laptop picture
 * pixel for pixel, transparent around the screen.
 *
 * The reader scrolls down before the wipe is over: it stops, the dark screen it started from is
 * back at once, the title stands in its place (Ivan, 23.12; lib/heroWatch).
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
const TITLE_WAIT = 2500;         // the light screen is still loading: the title comes without it

/** the trailer's wipeProg: bursts in, nearly stops at the middle, speeds out */
const wipeProg = (x: number) => {
  const m = 0.5, p = 0.5;
  const f = x < m ? p * (1 - (1 - x / m) ** 3) : p + (1 - p) * ((x - m) / (1 - m)) ** 3;
  return 0.88 * f + 0.12 * x;
};
const depth = (u: number) => (1 - u) ** 1.4;
const TITLE_OUT = { clipPath: "inset(0 0 100% 0)", transform: "translateY(60%)" };
const TITLE_IN = { clipPath: "inset(0 0 -20% 0)", transform: "translateY(0)" };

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
    <>
    {/* the wipe uncovers this picture: it loads with the page, not after the scripts */}
    <link rel="preload" as="image" href={LIGHT} fetchPriority="high" />
    <style>{`@media (prefers-reduced-motion: no-preference) {
  [data-hero-title] { clip-path: inset(0 0 100% 0); animation: autotor-title-late 0s 4s forwards; }
}
@keyframes autotor-title-late { to { clip-path: none; } }`}</style>
    </>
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
    const wrap = document.createElement("div");      // holds the light screen in place while the edge moves
    wrap.append(light);

    if (still) {
      Object.assign(wrap.style, box);
      shot.append(wrap);
      if (title) Object.assign(title.style, { animation: "none", clipPath: "none" });
      return () => { wrap.remove(); if (title) Object.assign(title.style, { animation: "", clipPath: "" }); };
    }

    // the title: out of sight until the wipe, then it rises out of its mask
    let titleAnim: Animation | null = null;
    // the script came later than 4 s and the title has already shown up by itself: it stays, it
    // doesn't hide to rise again (22.12, as in PotHero)
    let late = !!title && getComputedStyle(title).clipPath === "none";
    const titleOut = () => {
      if (!title) return;
      titleAnim?.cancel(); titleAnim = null;
      title.style.animation = "none";
      Object.assign(title.style, TITLE_OUT);
    };
    /** the title rises out of its mask with the wipe, once */
    let risen = false;
    const titleMove = (delay: number) => {
      if (!title || late || risen) return;
      risen = true;
      const a = title.animate([TITLE_OUT, TITLE_IN], {
        duration: WIPE_MS, delay, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both",
      });
      titleAnim = a;
      a.finished.then(() => {
        if (titleAnim !== a) return;
        title.style.clipPath = "none"; title.style.transform = "";
        a.cancel(); titleAnim = null;
      }).catch(() => {});
    };
    if (late || !arrival) Object.assign(title?.style ?? {}, { animation: "none", clipPath: "none" }); else titleOut();

    // everything of the wipe stays inside the screen
    const screen = document.createElement("div");
    Object.assign(screen.style, box, {
      overflow: "hidden",
      clipPath: `inset(${(SY0 / IH) * 100}% ${((IW - SX1) / IW) * 100}% ${((IH - SY1) / IH) * 100}% ${(SX0 / IW) * 100}% round 4.5px)`,
    });
    Object.assign(wrap.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%" });
    // the edge: a leaning box that slides across; its left side is the edge of the light theme
    const edge = document.createElement("div");
    const cut = document.createElement("div");      // cuts the light screen along the edge
    const shade = document.createElement("div");    // soft shadow on the dark side of the edge
    const glow = document.createElement("div");     // soft white feather on the light side
    const line = document.createElement("div");
    cut.append(wrap);
    edge.append(shade, cut, glow, line);
    edge.style.visibility = "hidden";               // dark until the wipe
    screen.append(edge);
    shot.append(screen);

    let cancelled = false;
    let anims: Animation[] = [];
    const stop = () => { anims.forEach((a) => a.cancel()); anims = []; };
    /** the title in its place, without the rise */
    const titleStand = () => {
      risen = true;
      titleAnim?.cancel(); titleAnim = null;
      if (title) Object.assign(title.style, { animation: "none", clipPath: "none", transform: "", translate: "" });
    };
    /** the light screen, whole */
    const toLight = () => {
      Object.assign(edge.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", visibility: "" });
      Object.assign(cut.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", overflow: "" });
      Object.assign(wrap.style, { width: "100%", height: "100%" });
      [line, shade, glow].forEach((e) => (e.style.display = "none"));
    };

    /** run the wipe right → left; it ends on the light screen */
    const play = (delay: number) => {
      stop();
      const W = screen.clientWidth, H = screen.clientHeight;
      if (!W || !H) { toLight(); titleMove(0); return; }
      const s = W / IW;                                   // picture px → page px
      const x0 = SX0 * s, x1 = SX1 * s, yMid = ((SY0 + SY1) / 2) * s, sh = (SY1 - SY0) * s;
      const run = (LEAN * sh) / 2;                        // the edge's lean either side of the middle
      const pad = 20 * FR * s;
      const right = x1 + run + pad, left = x0 - run - pad;
      const deg = (Math.atan(LEAN) * 180) / Math.PI;
      const lineW = Math.max(1, 3 * FR * s), halo = 30 * FR * s, shadeW = 110 * FR * s, glowW = 0.06 * (x1 - x0);
      const strip = { position: "absolute", top: "0", height: "100%" };

      Object.assign(edge.style, { position: "absolute", left: "0", top: "0", width: `${2 * W}px`, height: `${H}px`, transformOrigin: `0 ${yMid}px`, visibility: "" });
      Object.assign(cut.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", overflow: "hidden" });
      Object.assign(wrap.style, { width: `${W}px`, height: `${H}px`, transformOrigin: `0 ${yMid}px` });
      Object.assign(line.style, strip, {
        left: `${-lineW / 2}px`, width: `${lineW}px`, background: "rgba(255,255,255,.9)", boxShadow: `0 0 ${halo}px rgba(0,0,0,.3)`,
      });
      Object.assign(shade.style, strip, {
        left: `${-shadeW}px`, width: `${shadeW}px`,
        background: "linear-gradient(to left, rgba(0,0,0,.28), rgba(0,0,0,.12) 35%, rgba(0,0,0,0))",
      });
      Object.assign(glow.style, strip, {
        left: "0", width: `${glowW}px`,
        background: "linear-gradient(to right, rgba(255,255,255,.95), rgba(255,255,255,.55) 35%, rgba(255,255,255,0))",
      });
      light.style.transformOrigin = `${(x0 + x1) / 2}px ${yMid}px`;

      // the trailer's curve, sampled finely: it keeps time even if frames drop
      const N = 72;
      const F = Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N, u = wipeProg(t);
        return { t, d: depth(u), x: right + (left - right) * u };
      });
      const opts: KeyframeAnimationOptions = { duration: WIPE_MS, delay, easing: "linear", fill: "both" };
      titleMove(delay);
      const wipe = edge.animate(F.map(({ t, x }) => ({ offset: t, transform: `translateX(${x}px) skewX(${-deg}deg)` })), opts);
      anims = [
        wipe,
        // the exact opposite of the edge's move: the light screen itself stands still
        wrap.animate(F.map(({ t, x }) => ({ offset: t, transform: `skewX(${deg}deg) translateX(${-x}px)` })), opts),
        light.animate(F.map(({ t, d }) => ({ offset: t, transform: `translateX(${70 * FR * s * d}px) scale(${1 + 0.06 * d})` })), opts),
      ];
      wipe.finished.then(() => {
        if (cancelled) return;
        unwatch();
        toLight();
        stop();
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
    // the wipe waits for the light screen however long it loads: without it there is nothing to
    // uncover, only the line would cross the dark screen (23.12)
    const drawn = Promise.all([
      Promise.race([dark.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 1200))]),
      light.decode().catch(() => {}),
    ]);
    const titleTimer = setTimeout(() => landed().then(() => { if (!cancelled) titleMove(0); }), TITLE_WAIT);
    // scrolled away before the end: back to the dark screen
    let left = false, unwatch = () => {};
    const watch = () => { unwatch(); unwatch = onScrollAway((jump) => {
      if (jump && !anims.length) return;                        // opened mid-page: see below
      left = true;
      clearTimeout(titleTimer);
      stop();
      edge.style.visibility = "hidden";
      titleStand();
      back.arm();
    }); };
    // back at the Hero: the same wipe from the start, the title rises with it
    const back = onReturn(shot.closest<HTMLElement>(".figma-page") ?? shot, () => {
      if (cancelled || !light.naturalWidth) return;
      left = true;                                             // the arrival is over, if it was still waiting
      clearTimeout(titleTimer);
      risen = late = false;
      watch();
      play(ARRIVE_DELAY);
    }, () => { stop(); edge.style.visibility = "hidden"; titleStand(); });
    if (arrival) watch();
    if (!arrival) { clearTimeout(titleTimer); toLight(); titleStand(); }   // set up again at another width: the end state
    else Promise.all([landed(), drawn]).then(() => {
      clearTimeout(titleTimer);
      if (cancelled || left) return;
      if (!light.naturalWidth) { titleMove(0); return; }        // no light screen came: the dark one stays
      if (scrollY > 40) {                                       // opened mid-page: the end state, no wipe
        unwatch();
        toLight();
        titleStand();
        return;
      }
      play(ARRIVE_DELAY);
    });

    return () => {
      cancelled = true;
      unwatch(); back.off();
      clearTimeout(titleTimer);
      stop(); titleAnim?.cancel();
      screen.remove();
      if (title && !late) Object.assign(title.style, { animation: "", clipPath: "", transform: "", translate: "", opacity: "" });
    };
}
