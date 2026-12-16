"use client";

import { useEffect } from "react";
import { glideTo } from "@/components/SmoothScroll";

/**
 * Autotor case, desktop: scenes on the scroll (Ivan, 12.12).
 *
 * 1. "Task description" and "Conclusion" — the two green bands come in from the side
 *    as the page brings them up, as on EazyChange (components/proto/ScrollStory, 0б):
 *    Task description from the left, Conclusion from the right; 0 when the band's top is
 *    at the bottom of the window, in place when it has risen 60 % of the window. Eased
 *    in-out, smoothed over time (0.22 s), so a wheel step never jerks it.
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
 * headings (EN and RU) or place. Desktop only, off with reduced motion.
 */
const VIDEO = "/video/case/autotor-trailer.mp4";
const VIDEO_ASPECT = 1600 / 1168;
const WHEEL = "/a/autotor-wheel.webp";
const ROLL = 240;      // the wheel's turn while its band slides in, degrees
const SPIN_ON = 70;    // and the extra turn after the band has stopped
const SPIN_MS = 1600;
const HEAD = 80;            // the site header

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function AutotorScroll() {
  // the green bands: a ghosted car wheel at the right, from Ivan's Figma
  // (Animations, node 61:6638, 12.12): 411 × 603, mirrored, 107.5 px below the band's
  // centre. Tied to the band's right edge (101 px past it, as in the 1280 frame), not to
  // the centre, so on a wide screen it stays at the edge; 4.5 % opacity, not Figma's 8 %
  // (Ivan, 12.12: too visible)
  useEffect(() => {
    if (innerWidth < 1280) return;
    const bands = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((s) => {
      const t = (s.innerText || "").trim().toLowerCase();
      return s.offsetParent && ["task description", "описание задачи", "conclusion", "заключение"].some((n) => t.startsWith(n));
    });
    const added: HTMLElement[] = [];
    for (const sec of bands) {
      const band = sec.firstElementChild as HTMLElement | null;
      if (!band) continue;
      if (getComputedStyle(band).position === "static") band.style.position = "relative";
      band.style.overflow = "hidden";
      const wheel = document.createElement("div");
      wheel.setAttribute("aria-hidden", "true");
      Object.assign(wheel.style, {
        position: "absolute", right: "-101px", top: "calc(50% + 107.47px)", width: "411px", height: "603px",
        translate: "0 -50%", scale: "-1 1", opacity: ".045", pointerEvents: "none", zIndex: "0",
      });
      const img = document.createElement("img");
      img.src = WHEEL; img.alt = ""; img.decoding = "async";
      Object.assign(img.style, { position: "absolute", left: "0", top: "-5.67%", width: "107.09%", height: "109.88%", maxWidth: "none" });
      wheel.append(img);
      band.prepend(wheel);
      // the text stays above the wheel
      [...band.children].forEach((c) => { if (c !== wheel && getComputedStyle(c as HTMLElement).position === "static") (c as HTMLElement).style.position = "relative"; });
      added.push(wheel);
    }
    return () => added.forEach((w) => w.remove());
  }, []);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (innerWidth < 1280) return;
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
      // the wheel rolls in with the band (as the Ostral gear turns with its band), and once
      // the band has stopped it keeps turning a little longer and slows down — the
      // «докрутка» that catches the eye (Ivan, 15.12)
      const wheel = sec.querySelector<HTMLImageElement>(`img[src="${WHEEL}"]`);
      if (wheel) wheel.style.transformOrigin = "48% 50%";      // the hub in the picture
      let extra = 0, spinFrom = 0, spinTo = 0, spinAt = -1, arrived = false;
      const spinning = () => spinAt >= 0;
      const paint = () => {
        sec.style.translate = `${side * (1 - io(cur)) * 100}% 0`;
        if (!wheel) return;
        if (io(cur) > 0.985 && !arrived) {                      // as good as stopped: the extra turn
          arrived = true; spinFrom = extra; spinTo = extra - side * SPIN_ON; spinAt = performance.now();
        } else if (io(cur) < 0.8) arrived = false;            // gone out again: next time it turns again
        if (spinning()) {
          const k = clamp((performance.now() - spinAt) / SPIN_MS);
          extra = spinFrom + (spinTo - spinFrom) * (1 - Math.pow(1 - k, 3));   // slows down to a stop
          if (k >= 1) spinAt = -1;
        }
        // the picture is mirrored, so the turn is mirrored too
        wheel.style.rotate = `${-(side * (1 - io(cur)) * ROLL + extra)}deg`;
      };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(target - cur) < 0.001) cur = target;
        paint();
        loop = cur === target && !spinning() ? 0 : requestAnimationFrame(step);
      };
      loops.push(() => {
        target = clamp((vh() - sec.getBoundingClientRect().top) / (vh() * 0.6));
        if (cur < 0) { cur = target; paint(); return; }
        if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
      });
      cleanups.push(() => { cancelAnimationFrame(loop); sec.style.translate = ""; sec.style.willChange = ""; });
    }

    // ── 2. Play over the first key-screens picture → the trailer, full width ──
    const design = sections.find((s) => starts(s, "key interface screens", "экраны ключевых интерфейсов"));
    const label = design && [...design.querySelectorAll<HTMLElement>("p")].find((p) => getComputedStyle(p).textTransform === "uppercase");
    const box = label?.nextElementSibling as HTMLElement | null | undefined;
    if (box) {
      const ru = location.pathname.endsWith("-ru");
      const kids = [...box.children] as HTMLElement[];
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      const h0 = box.style.height;
      const panel = box.parentElement?.parentElement ?? null;   // the grey panel around it: fixed 880 px, clips
      const p0 = panel?.style.height ?? "", pH = panel?.offsetHeight ?? 0;
      const still = box.offsetHeight;                          // 676: the picture's height
      // the video as wide as the grid (1168 → 853 high), but never taller than the window
      // below the header, so all of it is in sight (Ivan, 12.12)
      const GAP = 24;
      const fullH = () => Math.round(Math.min(box.offsetWidth / VIDEO_ASPECT, vh() - HEAD - 2 * GAP));

      const video = document.createElement("video");
      Object.assign(video, { muted: true, playsInline: true, preload: "none" });
      video.setAttribute("aria-label", ru ? "Трейлер Autotor.pl: покупка продвижения объявления" : "Autotor.pl trailer: buying a listing promotion");
      Object.assign(video.style, {
        position: "absolute", left: "50%", top: "0", translate: "-50% 0", height: "100%", aspectRatio: String(VIDEO_ASPECT), display: "block",
        borderRadius: "20px", background: "#fff", boxShadow: "0 30px 60px -30px rgba(13,18,46,.25)",
        cursor: "pointer", opacity: "0", pointerEvents: "none", transition: "opacity .45s ease",
      });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", ru ? "Смотреть трейлер" : "Play the trailer");
      btn.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L8.3 4.64A1 1 0 0 0 6.8 5.5z" fill="currentColor"/></svg>';
      Object.assign(btn.style, {
        position: "absolute", left: "50%", top: `${still / 2}px`, translate: "-50% -50%", width: "72px", height: "72px", borderRadius: "50%",
        display: "flex", alignItems: "center", justifyContent: "center", padding: "0", cursor: "pointer", zIndex: "2",
        background: "rgba(255,255,255,.92)", color: "var(--color-muted, #64748b)", border: "none",   // grey like "back to top"; indigo on hover
        boxShadow: "0 14px 40px -10px rgba(13,18,46,.45)", backdropFilter: "blur(6px)",
        transition: "opacity .3s, scale .25s, box-shadow .25s, color .2s, top .6s cubic-bezier(.2,.7,.2,1)",
      });
      btn.addEventListener("mouseenter", () => { btn.style.scale = "1.08"; btn.style.color = "var(--color-accent, #4f46e5)"; btn.style.boxShadow = "0 16px 44px -8px rgba(79,70,229,.5)"; });
      btn.addEventListener("mouseleave", () => { btn.style.scale = "1"; btn.style.color = "var(--color-muted, #64748b)"; btn.style.boxShadow = "0 14px 40px -10px rgba(13,18,46,.45)"; });
      const showBtn = (on: boolean) => { btn.style.opacity = on ? "1" : "0"; btn.style.pointerEvents = on ? "auto" : "none"; btn.tabIndex = on ? 0 : -1; };

      // the block grows from the picture's height to the video's, smoothly
      box.style.transition = "height .6s cubic-bezier(.2,.7,.2,1)";
      if (panel) panel.style.transition = "height .6s cubic-bezier(.2,.7,.2,1)";
      const grow = () => { box.style.height = `${fullH()}px`; if (panel) panel.style.height = `${pH + fullH() - still}px`; };
      let opened = false;
      const open = () => {
        if (opened) return; opened = true;
        box.style.height = `${still}px`; if (panel) panel.style.height = `${pH}px`;
        requestAnimationFrame(grow);
        btn.style.top = `${fullH() / 2}px`;
        kids.forEach((k) => { k.style.transition = "opacity .35s ease"; k.style.opacity = "0"; });
        video.style.opacity = "1"; video.style.pointerEvents = "auto";
        // bring the whole video into the window, just under the header
        const top = box.getBoundingClientRect().top, h = fullH();
        if (top < HEAD + GAP || top + h > vh() - GAP) glideTo(Math.round(scrollY + top - HEAD - GAP), 0.7);
      };
      const start = () => {
        if (!video.src) video.src = VIDEO;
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
        kids.forEach((k) => (k.style.opacity = "1"));
        video.style.opacity = "0"; video.style.pointerEvents = "none";
        showBtn(true);
      };
      video.addEventListener("pause", () => { if (!video.ended) showBtn(true); });
      video.addEventListener("ended", () => { back = window.setTimeout(close, 400); });
      video.addEventListener("play", () => clearTimeout(back));
      const onResize = () => { if (opened) { grow(); btn.style.top = `${fullH() / 2}px`; } };
      addEventListener("resize", onResize);

      // the clip loads only once the page comes near the block
      const nearBy = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { video.preload = "auto"; if (!video.src) video.src = VIDEO; nearBy.disconnect(); }
      }, { rootMargin: "100% 0px" });
      nearBy.observe(box);

      box.append(video, btn);
      cleanups.push(() => {
        nearBy.disconnect(); removeEventListener("resize", onResize); clearTimeout(back);
        video.pause(); video.remove(); btn.remove();
        box.style.height = h0; box.style.transition = "";
        if (panel) { panel.style.height = p0; panel.style.transition = ""; }
        kids.forEach((k) => { k.style.opacity = ""; k.style.transition = ""; });
      });
    }

    req();
    return () => cleanups.forEach((f) => f());
  }, []);

  return null;
}
