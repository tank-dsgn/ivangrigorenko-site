"use client";

import { useEffect } from "react";

/**
 * Pot case, «Основные сценарии» / «Core Scenarios» (Ivan, 12.12): a timeline on the scroll, as
 * «Основной поток» in EazyChange (lib/eazychange/flowStage.ts). Layout from Figma (Animations,
 * 68:8189): on the white card the four scenarios stand in a column, joined by short lines, the
 * iPhone on the right. The block stops under the header and the scroll walks it step by step:
 * the active scenario turns green, the line to the next one fills, and in the phone the screen
 * gives way to the next (push from the right, as in iOS). Everything is a function of one
 * progress u (0…N−1), smoothed in time, so scrolling back unwinds it exactly. Desktop only.
 *
 * Screens (public/a/pot-scenarios): 1 and 2 from the Figma frames, 3 and 4 from the Pot prototype.
 */
const SCREENS = [1, 2, 3, 4].map((i) => `/a/pot-scenarios/step${i}.webp`);
const HEAD = 80;
const GREEN = "#07823d";
const INK = "#0f172a";
// Figma: card padding 32 / 149, scenarios 293 × 96 (radius 32), 58 apart, lines 40, phone 72 to the right
const PILL_W = 293, PILL_H = 96, PILL_GAP = 58, LINE = 40, COL_W = 296, ROW_GAP = 200;   // Figma 72; wider so the arrow to the phone reads (Ivan, 12.12)
const SW = 338, SH = 734, BZ = 9, PW = SW + BZ * 2, PH = SH + BZ * 2;
const PAD_Y = 32, CAP_H = 20, CAP_GAP = 8;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sine = (t: number) => (1 - Math.cos(Math.PI * clamp(t))) / 2;
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
const INK_RGB = [15, 23, 42], GREEN_RGB = [7, 130, 61];

const el = (tag: string, style: Partial<CSSStyleDeclaration> = {}, parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag);
  Object.assign(e.style, style);
  if (text) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

export default function PotScenarios() {
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1280px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const label = [...document.querySelectorAll<HTMLElement>(".figma-page :is(p, h1, h2, h3)")]
      .find((p) => p.offsetParent && /^(основные сценарии|core scenarios)$/i.test((p.textContent || "").trim()));
    const card = label?.nextElementSibling as HTMLElement | null;
    if (!label || !card) return;
    const steps = [...card.querySelectorAll<HTMLElement>("p, h1, h2, h3")].map((p) => p.textContent || "");
    const N = Math.min(steps.length, SCREENS.length);
    if (N < 2) return;
    const cleanups: (() => void)[] = [];
    const vh = () => window.innerHeight;

    // ancestors with overflow:hidden break sticky: the same cut with clip
    for (let e: HTMLElement | null = card.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.overflow === "hidden" || cs.overflowY === "hidden" || cs.overflowX === "hidden") {
        const prev = e.style.overflow; e.style.overflow = "clip";
        const x = e; cleanups.push(() => { x.style.overflow = prev; });
      }
    }

    // ── markup ──────────────────────────────────────────────────────────
    const width = card.offsetWidth;
    const track = el("div", { position: "relative", width: `${width}px`, alignSelf: "stretch" });
    const stage = el("div", { position: "sticky", top: `${HEAD}px`, width: `${width}px` }, track);
    card.style.display = "none"; label.style.display = "none";
    card.after(track);
    cleanups.push(() => { track.remove(); card.style.display = ""; label.style.display = ""; });

    const capStyle = getComputedStyle(label);
    el("p", { margin: "0", height: `${CAP_H}px`, fontSize: capStyle.fontSize, lineHeight: capStyle.lineHeight, textTransform: "uppercase", color: capStyle.color, whiteSpace: "nowrap" }, stage, label.textContent || "");
    const box = el("div", { position: "relative", marginTop: `${CAP_GAP}px`, width: `${width}px`, background: "#fff", borderRadius: "24px", overflow: "hidden" }, stage);
    // the row (scenarios + phone) at its Figma size; scaled as a whole to fit the window
    const rowW = COL_W + ROW_GAP + PW;
    const row = el("div", { position: "absolute", left: "50%", top: `${PAD_Y}px`, width: `${rowW}px`, height: `${PH}px`, marginLeft: `${-rowW / 2}px`, transformOrigin: "50% 0" }, box);

    const colH = N * PILL_H + (N - 1) * PILL_GAP;
    const col = el("div", { position: "absolute", left: "0", top: `${(PH - colH) / 2}px`, width: `${COL_W}px`, height: `${colH}px` }, row);
    const dots = "repeating-linear-gradient(90deg, currentColor 0 3px, transparent 3px 7px)";
    const pills = steps.slice(0, N).map((s, i) => {
      const top = i * (PILL_H + PILL_GAP);
      const p = el("div", { position: "absolute", left: "2px", top: `${top}px`, width: `${PILL_W}px`, height: `${PILL_H}px`, borderRadius: "32px", boxShadow: "0 0 0 1px rgba(7,130,61,.18) inset" }, col);
      const on = el("div", { position: "absolute", inset: "0", borderRadius: "32px", background: "rgba(2,153,68,.08)", boxShadow: `0 0 0 1px ${GREEN} inset, 0 18px 40px -24px rgba(7,130,61,.5)`, opacity: "0" }, p);
      // step number (Ivan, 12.12: the block felt empty) — grey, green once reached
      const num = String(i + 1).padStart(2, "0");
      const badge = el("div", { position: "absolute", left: "20px", top: "50%", width: "36px", height: "36px", marginTop: "-18px", borderRadius: "18px", background: "#fff", boxShadow: "0 0 0 1px rgba(7,130,61,.18) inset", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "600", color: "#94a3b8" }, p, num);
      const badgeOn = el("div", { position: "absolute", inset: "0", borderRadius: "18px", background: GREEN, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", opacity: "0" }, badge, num);
      const t = el("p", { position: "absolute", inset: "0", margin: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 64px 0 72px", textAlign: "center", fontSize: "13px", lineHeight: "18px", fontWeight: "600", color: INK }, p, s);
      // dotted line with an arrow from the active scenario to the phone
      const ax0 = 2 + PILL_W + 14, ax1 = COL_W + ROW_GAP - 12;
      const ray = el("div", { position: "absolute", left: `${ax0}px`, top: `${top + PILL_H / 2 - 1}px`, width: `${ax1 - ax0 - 6}px`, height: "2px", color: GREEN, backgroundImage: dots, transformOrigin: "0 50%", transform: "scaleX(0)" }, col);
      const arrow = el("div", { position: "absolute", left: `${ax1 - 8}px`, top: `${top + PILL_H / 2 - 6}px`, width: "8px", height: "12px", opacity: "0" }, col);
      arrow.innerHTML = `<svg width="8" height="12" viewBox="0 0 8 12" fill="none" aria-hidden="true" style="display:block"><path d="M1.5 1.5 6 6l-4.5 4.5" stroke="${GREEN}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      return { on, t, badgeOn, ray, arrow };
    });
    // lines between the scenarios: grey track, green fill
    const lines = steps.slice(0, N - 1).map((_, i) => {
      const top = i * (PILL_H + PILL_GAP) + PILL_H + (PILL_GAP - LINE) / 2;
      const l = el("div", { position: "absolute", left: `${2 + PILL_W / 2 - 1}px`, top: `${top}px`, width: "2px", height: `${LINE}px`, backgroundImage: "repeating-linear-gradient(180deg, rgba(7,130,61,.25) 0 3px, transparent 3px 7px)" }, col);
      // dotted like the arrow to the phone (Ivan, 15.12); the fill is clipped, so the dots don't stretch
      return el("div", { position: "absolute", inset: "0", backgroundImage: `repeating-linear-gradient(180deg, ${GREEN} 0 3px, transparent 3px 7px)`, clipPath: "inset(0 0 100% 0)" }, l);
    });

    // the phone
    const phone = el("div", { position: "absolute", left: `${COL_W + ROW_GAP}px`, top: "0", width: `${PW}px`, height: `${PH}px`, borderRadius: "52px", background: "#0b0c0e", boxShadow: "0 40px 80px -36px rgba(13,18,46,.45), 0 0 0 1.5px #2c3036 inset" }, row);
    const screen = el("div", { position: "absolute", left: `${BZ}px`, top: `${BZ}px`, width: `${SW}px`, height: `${SH}px`, borderRadius: "43px", overflow: "hidden", clipPath: "inset(0 round 43px)", background: "#f2f1ee", isolation: "isolate" }, phone);
    const layers = SCREENS.slice(0, N).map((src, i) => {
      // no will-change: as its own layer the screen took the rounded clip of the display with it
      // and showed black corners while sliding in (Ivan, 12.12)
      const l = el("div", { position: "absolute", inset: "0", background: "#f2f1ee" }, screen);
      const img = el("img", { display: "block", width: `${SW}px`, height: `${SH}px` }, l) as HTMLImageElement;
      img.src = src; img.alt = steps[i]; img.decoding = "async";
      const dim = el("div", { position: "absolute", inset: "0", background: "#000", opacity: "0", pointerEvents: "none" }, l);
      return { l, dim };
    });
    el("div", { position: "absolute", left: "50%", top: `${BZ + 10}px`, width: "104px", height: "30px", marginLeft: "-52px", borderRadius: "16px", background: "#000", zIndex: "2" }, phone);
    el("div", { position: "absolute", right: "-3px", top: "200px", width: "4px", height: "90px", borderRadius: "0 3px 3px 0", background: "#2c3036" }, phone);
    el("div", { position: "absolute", left: "-3px", top: "160px", width: "4px", height: "54px", borderRadius: "3px 0 0 3px", background: "#2c3036" }, phone);
    el("div", { position: "absolute", left: "-3px", top: "232px", width: "4px", height: "54px", borderRadius: "3px 0 0 3px", background: "#2c3036" }, phone);

    // ── geometry ────────────────────────────────────────────────────────
    let STEP = 0;
    const layout = () => {
      const H = vh() - HEAD;
      STEP = Math.round(vh() * 0.7);
      const END = Math.round(vh() * 0.3);
      // the card fills the window under the header, the row inside is scaled to fit
      const boxH = Math.min(PH + PAD_Y * 2, H - CAP_H - CAP_GAP - 24);
      const s = Math.min(1, (boxH - PAD_Y * 2) / PH);
      box.style.height = `${boxH}px`;
      row.style.transform = `scale(${s})`;
      row.style.top = `${(boxH - PH * s) / 2}px`;
      stage.style.height = `${CAP_H + CAP_GAP + boxH}px`;
      track.style.height = `${CAP_H + CAP_GAP + boxH + (N - 1) * STEP + END}px`;
    };
    layout();

    // u: 0 — the block stands under the header; i — screen i at rest; the move i → i+1 takes
    // most of a step, on a sine; the parts of a step come one after another
    const uNow = () => (HEAD - track.getBoundingClientRect().top) / STEP;
    const tr = (u: number, i: number) => sine((u - i - 0.12) / 0.83);
    const sub = (t: number, a: number, b: number) => sine((t - a) / (b - a));
    // the screens are not tied to the scroll (Ivan, 15.12): once the dotted line reaches the next
    // scenario, the phone changes its screen by itself — the new one comes out of a blur and a
    // slight zoom, the old one sinks back and fades, as an app switching views
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = 0;
    layers.forEach((L, i) => { L.l.style.transform = "none"; L.l.style.opacity = i === 0 ? "1" : "0"; L.l.style.zIndex = i === 0 ? "1" : "0"; });
    const SWAP = { duration: 700, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" as FillMode };
    const swap = (to: number) => {
      if (to === shown) return;
      const from = shown; shown = to;
      layers.forEach((L, i) => {
        L.l.getAnimations().forEach((a) => a.cancel());
        L.l.style.opacity = i === from ? "1" : "0";
        L.l.style.zIndex = i === to ? "2" : i === from ? "1" : "0";
      });
      if (still) { layers[from].l.style.opacity = "0"; layers[to].l.style.opacity = "1"; return; }
      layers[to].l.animate([
        { opacity: 0, transform: "scale(1.08)", filter: "blur(14px)" },
        { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
      ], SWAP);
      layers[from].l.animate([
        { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
        { opacity: 0, transform: "scale(.94)", filter: "blur(6px)" },
      ], { ...SWAP, duration: 600 });
    };
    const draw = (u: number) => {
      let idx = 0;
      for (let i = 0; i < N - 1; i++) if (tr(u, i) >= 0.55) idx = i + 1;
      swap(idx);
      for (let i = 0; i < N; i++) {
        const enter = i === 0 ? 1 : tr(u, i - 1);
        const leave = i === N - 1 ? 0 : tr(u, i);
        const a = enter * (1 - leave);
        const glow = sub(a, 0, 0.7);
        pills[i].on.style.opacity = glow.toFixed(3);
        pills[i].t.style.color = mix(INK_RGB, GREEN_RGB, glow);
        pills[i].badgeOn.style.opacity = sub(enter, 0.3, 0.8).toFixed(3);   // reached steps stay green
        pills[i].ray.style.transform = `scaleX(${sub(a, 0.3, 0.8).toFixed(4)})`;
        pills[i].arrow.style.opacity = sub(a, 0.75, 0.95).toFixed(3);
        if (i < N - 1) lines[i].style.clipPath = `inset(0 0 ${((1 - tr(u, i)) * 100).toFixed(2)}% 0)`;
      }
    };

    // smoothed in time: the wheel's jerks reach the scene softly, the same at 60 and 120 Hz
    const TAU = 0.2;
    let uS = NaN, rafId = 0, last = 0;
    const loop = (now: number) => {
      rafId = 0;
      const target = uNow();
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (Number.isNaN(uS) || Math.abs(target - uS) > 3) uS = target;
      else uS += (target - uS) * (1 - Math.exp(-dt / TAU));
      if (Math.abs(target - uS) < 0.0005) uS = target;
      draw(uS);
      if (uS !== target) rafId = requestAnimationFrame(loop); else last = 0;
    };
    const paint = () => {
      const r = track.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh() + 200) return;
      if (!rafId) rafId = requestAnimationFrame(loop);
    };
    const onResize = () => { layout(); paint(); };
    addEventListener("scroll", paint, { passive: true });
    addEventListener("resize", onResize);
    cleanups.push(() => { removeEventListener("scroll", paint); removeEventListener("resize", onResize); cancelAnimationFrame(rafId); });
    draw(uNow());
    screen.querySelectorAll("img").forEach((im) => (im as HTMLImageElement).decode?.().catch(() => {}));

    return () => cleanups.forEach((f) => f());
  }, []);

  return null;
}
