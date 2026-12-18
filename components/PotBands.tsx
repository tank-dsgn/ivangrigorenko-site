"use client";

import { useEffect } from "react";

/**
 * Pot case, desktop (Ivan, 12.12): the two green bands, «Описание задачи» (Problem statement)
 * and «Заключение» (Conclusion), work as in EazyChange: each rides in from the side as the
 * page scrolls to it, the first from the left, the second from the right, eased and smoothed
 * in time (same numbers as components/proto/ScrollStory.tsx, block 0б).
 *
 * Their background is the improved one from Figma (Animations, node 64:6848): the gradient
 * at −3.59° over black and three palm leaves at 10 % (public/a/pot-bg/palm.webp). The leaves
 * keep their places from the 1440 frame: the left one to the left edge, the two right ones
 * to the right edge.
 *
 * Phone and tablet (18.12): the same ride-in and leaves; the leaves shrink with the window
 * (to 45 % at most), so they stay a background and don't cover the text. Rebuilt when the
 * window crosses a breakpoint and another band (phone / tablet / desktop) is on screen.
 */
const BG = "linear-gradient(-3.588586deg, rgba(28, 79, 28, 0.6) 34.023%, rgba(91, 224, 91, 0.6) 123.5%), linear-gradient(90deg, #000 0%, #000 100%)";
const PALM = "/a/pot-bg/palm.webp";
const FRAME = 1440;
// box (left, top, w, h) in the 1440 frame; the picture inside (w, h) turned by deg
const LEAVES = [
  { left: 1037, top: -11, w: 417.054, h: 509.471, iw: 509.471, ih: 417.054, deg: 90, side: "right" },
  { left: 1178.48, top: 79.67, w: 473.518, h: 456.137, iw: 367.762, ih: 301.051, deg: 145.62, side: "right" },
  { left: -202, top: 87, w: 470.37, h: 474.547, iw: 367.762, ih: 301.051, deg: 132.46, side: "left" },
] as const;
const NAMES: [RegExp, number][] = [[/^(описание задачи|problem statement|task description)/i, -1], [/^(заключение|conclusion)/i, 1]];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function PotBands() {
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const visible = () => [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((e) => e.offsetParent);
    let cleanups: (() => void)[] = [];
    let built: HTMLElement[] = [];
    const setup = () => {
    const pages = visible();
    const k = Math.max(0.45, Math.min(1, window.innerWidth / FRAME));

    for (const [re, side] of NAMES) {
      const sec = pages.find((p) => re.test((p.innerText || "").trim()));
      const band = sec?.firstElementChild as HTMLElement | null;
      if (!sec || !band) continue;
      built.push(sec);

      // the background from Figma
      const prev = { bg: band.style.backgroundImage, pos: band.style.position };
      band.style.backgroundImage = BG;
      if (!band.style.position) band.style.position = "relative";
      const deco = document.createElement("div");
      deco.setAttribute("aria-hidden", "true");
      Object.assign(deco.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
      for (const l of LEAVES) {
        const box = document.createElement("div");
        Object.assign(box.style, {
          position: "absolute", top: `${l.top * k}px`, width: `${l.w * k}px`, height: `${l.h * k}px`,
          display: "flex", alignItems: "center", justifyContent: "center",
          [l.side]: `${(l.side === "left" ? l.left : FRAME - l.left - l.w) * k}px`,
        });
        const img = document.createElement("img");
        img.src = PALM; img.alt = ""; img.decoding = "async"; img.draggable = false;
        Object.assign(img.style, {
          flex: "none", width: `${l.iw * k}px`, height: `${l.ih * k}px`, maxWidth: "none",
          objectFit: "cover", opacity: "0.1", transform: `rotate(${l.deg}deg)`,
        });
        box.append(img);
        deco.append(box);
      }
      band.prepend(deco);
      // the text stays above the leaves
      const kids = [...band.children].filter((c) => c !== deco) as HTMLElement[];
      kids.forEach((k) => { if (!k.style.position) k.style.position = "relative"; });
      cleanups.push(() => {
        deco.remove();
        band.style.backgroundImage = prev.bg; band.style.position = prev.pos;
        kids.forEach((k) => { k.style.position = ""; });
      });

      if (still) continue;
      // ride in from the side: 0 — the band's top at the bottom of the window,
      // 1 — risen to 40 % of the window's height
      const mainEl = sec.parentElement!;
      const prevOv = mainEl.style.overflowX; mainEl.style.overflowX = "clip";
      sec.style.willChange = "translate";
      let cur = -1, target = 0, last = 0, loop = 0;
      const paint = () => { sec.style.translate = `${side * (1 - io(cur)) * 100}% 0`; };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(target - cur) < 0.001) cur = target;
        paint();
        loop = cur === target ? 0 : requestAnimationFrame(step);
      };
      const onScroll = () => {
        const vh = window.innerHeight;
        target = clamp((vh - sec.getBoundingClientRect().top) / (vh * 0.6));
        if (cur < 0) { cur = target; paint(); return; }
        if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
      };
      onScroll();
      addEventListener("scroll", onScroll, { passive: true });
      addEventListener("resize", onScroll, { passive: true });
      cleanups.push(() => {
        removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll);
        cancelAnimationFrame(loop);
        sec.style.translate = ""; sec.style.willChange = "";
        mainEl.style.overflowX = prevOv;
      });
    }
    };
    setup();
    // another layout on screen (phone ↔ tablet ↔ desktop): build again for it
    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const now = visible();
        if (built.every((b) => now.includes(b)) && built.length) return;
        cleanups.forEach((f) => f()); cleanups = []; built = [];
        setup();
      }, 150);
    };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); cleanups.forEach((f) => f()); };
  }, []);

  return null;
}
