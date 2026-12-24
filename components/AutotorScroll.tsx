"use client";

import { useEffect } from "react";
import { setClip } from "@/lib/clip";
import { glideTo } from "@/components/SmoothScroll";

/**
 * Autotor case: scenes on the scroll (Ivan, 12.12; phone and tablet since 17.12 — the
 * scroll stays native, nothing here holds it).
 *
 * 1. "Task description" and "Conclusion" — the two green bands come in from the side
 *    as the page brings them up, as on EazyChange (components/proto/ScrollStory, 0б):
 *    Task description from the left, Conclusion from the right; 0 when the band's top is
 *    at the bottom of the window, in place when it has risen 60 % of the window. Eased
 *    in-out, smoothed over time (0.22 s), so a wheel step never jerks it.
 *    The car wheel in each band turns with the scroll, back when scrolling back (Ivan,
 *    24.12, "like the gear in Ostral"): rolls in with the band, then goes on more slowly.
 * 2. "Key interface screens", first block (Ivan, 12.12, 16:07): the original picture
 *    (laptop and phone) stays as it was, with a Play button over it. Press it, and the
 *    trailer takes the block's place across the full width of the screens grid below
 *    (1168 px; the block grows to the video's height), and plays up to the "Sukces!"
 *    window, where it ends: 0.4 s on it, then back to the picture with Play.
 *    Click on the playing video pauses it. The page never stops here; scroll past freely.
 *    Clip: public/video/case/autotor-trailer.mp4 (trailer master 0–11.3 s, 1600 px,
 *    3 MB, no sound), loaded only once the page comes near the block.
 *
 * Works over the generated layout (generated/autotor-*), finds the blocks by their
 * headings (EN and RU) or place. All sizes, off with reduced motion.
 */
const VIDEO = "/video/case/autotor-trailer.mp4";
const VIDEO_ASPECT = 1600 / 1168;
// the wheel in two layers: the still tyre, seen at an angle, and the flat face of the rim that turns
const TYRE = "/a/autotor-wheel-tyre.webp";
const DISC = "/a/autotor-wheel-disc.webp";
const ROLL = 300;           // the wheel's turn while its band slides in, degrees (as the Ostral gear)
const RIDE = 150;           // and per window of scroll after that, while the band travels up
const HEAD = 80;            // the site header

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function AutotorScroll() {
  // each size has its own copy of the page; when the window crosses 800 / 1280 the
  // scenes are set up again on the copy in sight
  useEffect(() => {
    let undo: (() => void) | undefined;
    const setup = () => { undo?.(); const u = [wheels(), scenes()]; undo = () => u.forEach((f) => f?.()); };
    const mqs = ["(min-width: 800px)", "(min-width: 1280px)"].map((q) => matchMedia(q));
    mqs.forEach((m) => m.addEventListener("change", setup));
    setup();
    return () => { mqs.forEach((m) => m.removeEventListener("change", setup)); undo?.(); };
  }, []);

  return null;
}

function scenes(): (() => void) | undefined {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const desk = innerWidth >= 1280;
    const cleanups: (() => void)[] = [];
    const vh = () => innerHeight;
    const sections = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((e) => e.offsetParent);
    const starts = (s: HTMLElement, ...names: string[]) => {
      const t = (s.innerText || "").trim().toLowerCase();
      return names.some((n) => t.startsWith(n));
    };
    const loops: (() => void)[] = [];
    let raf = 0;
    const tick = () => { raf = 0; loops.forEach((f) => f()); };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", req, { passive: true });
    addEventListener("resize", req, { passive: true });
    cleanups.push(() => { removeEventListener("scroll", req); removeEventListener("resize", req); cancelAnimationFrame(raf); });

    // ── 1. the green bands come in from the side ──────────────────────────
    const main = sections[0]?.parentElement;
    if (main) {
      const prev = main.style.overflowX;
      main.style.overflowX = "clip";   // a band off to the side must not widen the page
      cleanups.push(() => { main.style.overflowX = prev; });
    }
    const bands: [HTMLElement | undefined, number][] = [
      [sections.find((s) => starts(s, "task description", "описание задачи")), -1],
      [sections.find((s) => starts(s, "conclusion", "заключение")), 1],
    ];
    for (const [sec, side] of bands) {
      if (!sec) continue;
      sec.style.willChange = "translate";
      let cur = -1, target = 0, last = 0, loop = 0;
      // On 16.12 the whole picture was turned flat, though it is drawn at an angle: it wobbled,
      // and Ivan had it removed. Now only the face of the rim turns, inside its own perspective
      const disc = sec.querySelector<HTMLElement>("[data-wheel-disc]");
      let ride = 0, rideTo = 0;   // windows of scroll since the band arrived
      const paint = () => {
        sec.style.translate = `${side * (1 - io(cur)) * 100}% 0`;
        // the wheel is mirrored, so the turn is mirrored too
        if (disc) disc.style.transform = `rotate(${(side * (ride * RIDE - (1 - io(cur)) * ROLL)).toFixed(2)}deg)`;
      };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(target - cur) < 0.001) cur = target;
        ride += (rideTo - ride) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(rideTo - ride) < 0.0005) ride = rideTo;
        paint();
        loop = cur === target && ride === rideTo ? 0 : requestAnimationFrame(step);
      };
      loops.push(() => {
        const { top, height } = sec.getBoundingClientRect(), up = (vh() - top) / vh();
        target = clamp(up / 0.6);
        rideTo = clamp(up - 0.6, 0, 0.4 + height / vh());   // no further than the band out of sight
        if (cur < 0) { cur = target; ride = rideTo; paint(); return; }
        if (!loop && (cur !== target || ride !== rideTo)) { last = performance.now(); loop = requestAnimationFrame(step); }
      });
      cleanups.push(() => { cancelAnimationFrame(loop); sec.style.translate = ""; sec.style.willChange = ""; });
    }

    // ── 2. Play over the first key-screens picture → the trailer, full width ──
    const design = sections.find((s) => starts(s, "key interface screens", "экраны ключевых интерфейсов"));
    const label = design && [...design.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => getComputedStyle(p).textTransform === "uppercase");
    const box = label?.nextElementSibling as HTMLElement | null | undefined;
    if (box) {
      const ru = location.pathname.endsWith("-ru");
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      // phone/tablet: the picture is the block's own background; it goes into a layer of
      // its own so it can fade out under the video like the desktop picture
      let bgLayer: HTMLElement | null = null;
      if (!box.children.length && box.style.backgroundImage) {
        bgLayer = document.createElement("div");
        const { backgroundImage, backgroundSize, backgroundPosition, backgroundRepeat } = box.style;
        Object.assign(bgLayer.style, { position: "absolute", left: "0", top: "0", width: "100%", aspectRatio: box.style.aspectRatio, backgroundImage, backgroundSize, backgroundPosition, backgroundRepeat });
        box.style.backgroundImage = "none";
        box.prepend(bgLayer);
      }
      const kids = [...box.children] as HTMLElement[];
      const h0 = box.style.height, ar0 = box.style.aspectRatio, w0 = box.style.width;
      // phone/tablet: the block's shape comes from its aspect-ratio. While its height is set by hand the
      // ratio is off and the width is spelled out: Safari on iPhone otherwise takes the width from the
      // height (256 px high → 431 wide, past the screen), so Play stood off centre, and every resize
      // (the address bar) measured the wider block and grew the video again (Ivan's iPhone 13, 23.12)
      const freeze = (on: boolean) => { if (!desk) { box.style.aspectRatio = on ? "auto" : ar0; box.style.width = on ? "100%" : w0; } };
      // the grey panel around it: on desktop fixed 880 px and clips, so it grows too;
      // on phone/tablet the panels take their height from the content
      const panel = desk ? box.parentElement?.parentElement ?? null : null;
      const p0 = panel?.style.height ?? "", pH = panel?.offsetHeight ?? 0;
      let still = box.offsetHeight;                            // the picture's height (676 on desktop)
      // the video as wide as the grid (1168 → 853 high), but never taller than the window
      // below the header, so all of it is in sight (Ivan, 12.12)
      const GAP = desk ? 24 : 12;
      const head = () => document.querySelector<HTMLElement>("header")?.offsetHeight ?? HEAD;
      const fullH = () => Math.round(Math.min(box.offsetWidth / VIDEO_ASPECT, vh() - Math.max(0, head()) - 2 * GAP));

      const video = document.createElement("video");
      Object.assign(video, { muted: true, playsInline: true, preload: "none" });
      video.setAttribute("aria-label", ru ? "Трейлер Autotor.pl: покупка продвижения объявления" : "Autotor.pl trailer: buying a listing promotion");
      Object.assign(video.style, {
        position: "absolute", left: "50%", top: "0", translate: "-50% 0", height: "100%", aspectRatio: String(VIDEO_ASPECT), display: "block",
        borderRadius: desk ? "20px" : "12px", background: "#fff", boxShadow: "0 30px 60px -30px rgba(13,18,46,.25)",
        cursor: "pointer", opacity: "0", pointerEvents: "none", transition: "opacity .45s ease",
      });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", ru ? "Смотреть трейлер" : "Play the trailer");
      btn.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L8.3 4.64A1 1 0 0 0 6.8 5.5z" fill="currentColor"/></svg>';
      const bs = innerWidth < 800 ? 56 : 72;
      // phone, tablet and any touch screen have no hover: there the button wears the desktop
      // hover look at rest, indigo icon and indigo shadow (Ivan, 20.12)
      const touch = !desk || matchMedia("(hover: none)").matches;
      const HOT = { color: "var(--color-accent, #4f46e5)", boxShadow: "0 16px 44px -8px rgba(79,70,229,.5)" };
      const REST = touch ? HOT : { color: "var(--color-muted, #64748b)", boxShadow: "0 14px 40px -10px rgba(13,18,46,.45)" };
      Object.assign(btn.style, {
        position: "absolute", left: "50%", top: "50%", translate: "-50% -50%", width: `${bs}px`, height: `${bs}px`, borderRadius: "50%",
        display: "flex", alignItems: "center", justifyContent: "center", padding: "0", cursor: "pointer", zIndex: "2",
        background: "rgba(255,255,255,.92)", color: REST.color, border: "none",   // grey like "back to top"; indigo on hover
        boxShadow: REST.boxShadow, backdropFilter: "blur(6px)",
        transition: "opacity .3s, scale .25s, box-shadow .25s, color .2s, top .6s cubic-bezier(.2,.7,.2,1)",
      });
      if (matchMedia("(hover: hover)").matches) btn.addEventListener("mouseenter", () => { btn.style.scale = "1.08"; Object.assign(btn.style, HOT); });
      if (matchMedia("(hover: hover)").matches) btn.addEventListener("mouseleave", () => { btn.style.scale = "1"; Object.assign(btn.style, REST); });
      const showBtn = (on: boolean) => { btn.style.opacity = on ? "1" : "0"; btn.style.pointerEvents = on ? "auto" : "none"; btn.tabIndex = on ? 0 : -1; };

      // the block grows from the picture's height to the video's, smoothly
      box.style.transition = "height .6s cubic-bezier(.2,.7,.2,1)";
      if (panel) panel.style.transition = "height .6s cubic-bezier(.2,.7,.2,1)";
      const grow = () => { box.style.height = `${fullH()}px`; if (panel) panel.style.height = `${pH + fullH() - still}px`; };
      let opened = false, openW = 0;
      const open = () => {
        if (opened) return; opened = true;
        still = box.offsetHeight;
        freeze(true);
        box.style.height = `${still}px`; if (panel) panel.style.height = `${pH}px`;
        openW = innerWidth;
        requestAnimationFrame(grow);
        btn.style.top = `${fullH() / 2}px`;
        kids.forEach((k) => { k.style.transition = "opacity .35s ease"; k.style.opacity = "0"; });
        video.style.opacity = "1"; video.style.pointerEvents = "auto";
        // bring the whole video into the window, just under the header
        const top = box.getBoundingClientRect().top, h = fullH(), hd = Math.max(0, head());
        if (top < hd + GAP || top + h > vh() - GAP) glideTo(Math.round(scrollY + top - hd - GAP), 0.7);
      };
      const start = () => {
        if (!video.src) setClip(video, VIDEO);
        open();
        if (video.ended || video.currentTime > video.duration - 0.1) video.currentTime = 0;
        video.play().catch(() => showBtn(true));
        showBtn(false);
      };
      btn.addEventListener("click", start);
      video.addEventListener("click", () => { if (video.paused) start(); else video.pause(); });
      // ends on "Sukces!": it stays there a moment, then the block goes back to the picture with Play
      let back = 0;
      const close = () => {
        opened = false;
        box.style.height = `${still}px`; if (panel) panel.style.height = `${pH}px`;
        btn.style.top = `${still / 2}px`;
        // phone/tablet: once it has shrunk back, the block is fluid again
        if (!desk) setTimeout(() => { if (!opened) { box.style.height = h0; freeze(false); btn.style.top = "50%"; } }, 650);
        kids.forEach((k) => (k.style.opacity = "1"));
        video.style.opacity = "0"; video.style.pointerEvents = "none";
        showBtn(true);
      };
      video.addEventListener("pause", () => { if (!video.ended) showBtn(true); });
      video.addEventListener("ended", () => { back = window.setTimeout(close, 400); });
      video.addEventListener("play", () => clearTimeout(back));
      // on phone/tablet only a new width counts (rotation): the address bar hiding and showing
      // changes the height alone, and the video must not change size for that
      const onResize = () => { if (opened && (desk || innerWidth !== openW)) { openW = innerWidth; grow(); btn.style.top = `${fullH() / 2}px`; } };
      addEventListener("resize", onResize);

      // the clip loads only once the page comes near the block
      const nearBy = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { video.preload = "auto"; if (!video.src) setClip(video, VIDEO); nearBy.disconnect(); }
      }, { rootMargin: "100% 0px" });
      nearBy.observe(box);

      box.append(video, btn);
      cleanups.push(() => {
        nearBy.disconnect(); removeEventListener("resize", onResize); clearTimeout(back);
        video.pause(); video.remove(); btn.remove();
        if (bgLayer) { box.style.backgroundImage = bgLayer.style.backgroundImage; bgLayer.remove(); }
        box.style.height = h0; freeze(false); box.style.transition = "";
        if (panel) { panel.style.height = p0; panel.style.transition = ""; }
        kids.forEach((k) => { k.style.opacity = ""; k.style.transition = ""; });
      });
    }

    req();
    return () => cleanups.forEach((f) => f());
}
/** the green bands: a ghosted car wheel at the right, from Ivan's Figma
 *  (Animations, node 61:6638, 12.12): 411 × 603, mirrored, 107.5 px below the band's
 *  centre. Tied to the band's right edge (101 px past it, as in the 1280 frame), not to
 *  the centre, so on a wide screen it stays at the edge; 4.5 % opacity, not Figma's 8 %
 *  (Ivan, 12.12: too visible) */
function wheels(): () => void {
    const bands = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((s) => {
      const t = (s.innerText || "").trim().toLowerCase();
      return s.offsetParent && ["task description", "описание задачи", "conclusion", "заключение"].some((n) => t.startsWith(n));
    });
    const added: HTMLElement[] = [];
    const undoPad: (() => void)[] = [];
    for (const sec of bands) {
      const band = sec.firstElementChild as HTMLElement | null;
      if (!band) continue;
      if (getComputedStyle(band).position === "static") band.style.position = "relative";
      band.style.overflow = "hidden";
      // phone and tablet (Ivan, 21.12): more air above and below the text — 32 px at 375,
      // 56 at 768, 72 at 1024, fluid in between (the side paddings stay as in Figma)
      const pad0 = [band.style.paddingTop, band.style.paddingBottom];
      if (innerWidth < 1280) {
        const v = innerWidth < 800 ? "max(32px, calc(32px + (100vw - 375px) * 24 / 393))" : "calc(56px + (100vw - 768px) / 16)";
        band.style.paddingTop = band.style.paddingBottom = v;
      }
      undoPad.push(() => { [band.style.paddingTop, band.style.paddingBottom] = pad0; });
      const wheel = document.createElement("div");
      wheel.setAttribute("aria-hidden", "true");
      Object.assign(wheel.style, {
        position: "absolute", right: "-101px", top: "calc(50% + 107.47px)", width: "411px", height: "603px",
        translate: "0 -50%", scale: "-1 1", opacity: ".045", pointerEvents: "none", zIndex: "0",
      });
      // phone and tablet (Ivan, 20–21.12): the wheel is as tall as the band, half of it past the
      // right edge; it follows the band's height as the window changes (375 → 768 → 1024 → 1279)
      if (innerWidth < 1280) Object.assign(wheel.style, { right: "0", top: "0", height: "100%", width: "auto", aspectRatio: "411 / 603", translate: "50% 0" });
      // the picture's frame, 772 × 1162; in it the rim is an ellipse, centre 395.3 / 578.5,
      // half-axes 277 × 416.5. The disc is a true circle that turns inside a box squeezed to
      // that ellipse, so the hub stays put and the outline never moves
      const pic = document.createElement("div");
      Object.assign(pic.style, { position: "absolute", left: "0", top: "-5.67%", width: "107.09%", height: "109.88%" });
      const layer = (src: string) => {
        const img = document.createElement("img");
        img.src = src; img.alt = ""; img.decoding = "async";
        Object.assign(img.style, { position: "absolute", inset: "0", width: "100%", height: "100%", maxWidth: "none" });
        return img;
      };
      const face = document.createElement("div");
      Object.assign(face.style, {
        position: "absolute", left: "51.204%", top: "49.786%", width: "119.79%", height: "79.58%",
        transform: "translate(-50%, -50%) matrix(.66499, .0062, .0062, 1, 0, 0)",
      });
      const disc = layer(DISC);
      disc.dataset.wheelDisc = ""; disc.style.willChange = "transform";
      face.append(disc);
      pic.append(layer(TYRE), face);
      wheel.append(pic);
      band.prepend(wheel);
      // the text stays above the wheel
      [...band.children].forEach((c) => { if (c !== wheel && getComputedStyle(c as HTMLElement).position === "static") (c as HTMLElement).style.position = "relative"; });
      added.push(wheel);
    }
    return () => { added.forEach((w) => w.remove()); undoPad.forEach((f) => f()); };
}
