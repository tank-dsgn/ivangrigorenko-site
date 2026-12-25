"use client";

import { useEffect } from "react";
import { setWheelFilter } from "@/components/SmoothScroll";
import { flowSteps, SNAP, SNAP_STEP, stableHeight } from "@/lib/eazychange/flowSteps";

/**
 * Pot case, «Основные сценарии» / «Core Scenarios» (Ivan, 12.12): a timeline on the scroll, as
 * «Основной поток» in EazyChange (lib/eazychange/flowStage.ts). Layout from Figma (Animations,
 * 68:8189): on the white card the four scenarios stand in a column, joined by short lines, the
 * iPhone on the right. The block stops under the header and the scroll walks it step by step:
 * the active scenario turns green, the line to the next one fills, and in the phone the screen
 * gives way to the next. Everything is a function of one progress u (0…N−1).
 *
 * One scroll, one step (Ivan, 22.12), at every width, down and up, however hard the flick: the
 * scroll only picks the step and the move plays by itself. The same player as in EazyChange
 * (lib/eazychange/flowSteps.ts): on a touch screen the page stops at the block and each swipe is
 * exactly one step; with a wheel or a trackpad one gesture is one step.
 *
 * Screens (public/a/pot-scenarios): 1 and 2 from the Figma frames, 3 and 4 from the Pot prototype.
 *
 * Tablet (800–1279, 18.12): the same row, the gap to the phone narrower, the row scaled to the
 * card's width and the window's height; from 640 (768, Ivan 21.12) the phone layout uses it too. Below 640: the row doesn't fit, so the scenarios
 * become a stepper over the phone — four numbered dots joined by the same dotted lines, the
 * active scenario's name under them, the phone below, from margin to margin of
 * the card (Ivan, 22.12). The label slides under the header there, to leave the phone more room.
 * Rebuilt when the window crosses a breakpoint.
 */
const screens = (ru: boolean) => [1, 2, 3, 4].map((i) => `/a/${ru ? "pot-ru/" : ""}pot-scenarios/step${i}.webp`);   // in Russian on the Russian page (Ivan, 24.12)
const GREEN = "#07823d";
const INK = "#0f172a";
// Figma: card padding 32 / 149, scenarios 293 × 96 (radius 32), 58 apart, lines 40, phone 72 to the right
const PILL_W = 293, PILL_H = 96, PILL_GAP = 58, LINE = 40, COL_W = 296, ROW_GAP_MAX = 200;   // Figma 72; wider so the arrow to the phone reads (Ivan, 12.12)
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

export default function PotScenarios({ ru = false }: { ru?: boolean }) {
  useEffect(() => {
    const SCREENS = screens(ru);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const find = () => [...document.querySelectorAll<HTMLElement>(".figma-page :is(p, h1, h2, h3)")]
      .find((p) => p.offsetParent && /^(основные сценарии|core scenarios)$/i.test((p.textContent || "").trim())) ?? null;
    let teardown = () => {};
    const build = () => {
    const label = find();
    const card = label?.nextElementSibling as HTMLElement | null;
    if (!label || !card) return () => {};
    const steps = [...card.querySelectorAll<HTMLElement>("p, h1, h2, h3")].map((p) => p.textContent || "");
    const N = Math.min(steps.length, SCREENS.length);
    if (N < 2) return () => {};
    const cleanups: (() => void)[] = [];
    const touch = SNAP();
    const vh = () => (touch ? stableHeight() : window.innerHeight);
    const desk = window.innerWidth >= 1280;
    const phoneLayout = window.innerWidth < 640;   // 768 has room for the desktop row (Ivan, 21.12)
    const HEAD = desk ? 80 : 56;
    // where the block stops; on the phone its label goes under the header, the card stands 8px below it
    const PIN = phoneLayout ? HEAD + 8 - CAP_H - CAP_GAP : HEAD;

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
    const stage = el("div", { position: "sticky", top: `${PIN}px`, width: `${width}px` }, track);
    card.style.display = "none"; label.style.display = "none";
    card.after(track);
    cleanups.push(() => { track.remove(); card.style.display = ""; label.style.display = ""; });

    const capStyle = getComputedStyle(label);
    el("p", { margin: "0", height: `${CAP_H}px`, fontSize: capStyle.fontSize, lineHeight: capStyle.lineHeight, textTransform: "uppercase", color: capStyle.color, whiteSpace: "nowrap" }, stage, label.textContent || "");
    const box = el("div", { position: "relative", marginTop: `${CAP_GAP}px`, width: `${width}px`, background: "#fff", borderRadius: phoneLayout ? "16px" : "24px", overflow: "hidden" }, stage);
    const dots = "repeating-linear-gradient(90deg, currentColor 0 3px, transparent 3px 7px)";
    type Pill = { on: HTMLElement | null; t: HTMLElement; badgeOn: HTMLElement; ray: HTMLElement | null; arrow: HTMLElement | null };
    let pills: Pill[] = [];
    let lines: HTMLElement[] = [];
    let row: HTMLElement;
    let rowW = 0;
    // phone layout: stepper + name + phone, stacked; sizes in css px of the card
    const M = { pad: 20, top: 16, bottom: 12, dot: 32, gap1: 14, name: 36, gap2: 14 };
    if (!phoneLayout) {
    // the row (scenarios + phone) at its Figma size; scaled as a whole to fit the window
    const ROW_GAP = desk ? ROW_GAP_MAX : Math.max(96, Math.min(ROW_GAP_MAX, width - 48 - COL_W - PW));
    rowW = COL_W + ROW_GAP + PW;
    row = el("div", { position: "absolute", left: "50%", top: `${PAD_Y}px`, width: `${rowW}px`, height: `${PH}px`, marginLeft: `${-rowW / 2}px`, transformOrigin: "50% 0" }, box);

    const colH = N * PILL_H + (N - 1) * PILL_GAP;
    const col = el("div", { position: "absolute", left: "0", top: `${(PH - colH) / 2}px`, width: `${COL_W}px`, height: `${colH}px` }, row);
    pills = steps.slice(0, N).map((s, i) => {
      const top = i * (PILL_H + PILL_GAP);
      const p = el("div", { position: "absolute", left: "2px", top: `${top}px`, width: `${PILL_W}px`, height: `${PILL_H}px`, borderRadius: "32px", boxShadow: "0 0 0 1px rgba(7,130,61,.18) inset" }, col);
      const on = el("div", { position: "absolute", inset: "0", borderRadius: "32px", background: "rgba(2,153,68,.08)", boxShadow: `0 0 0 1px ${GREEN} inset, 0 18px 40px -24px rgba(7,130,61,.5)`, opacity: "0" }, p);
      // step number (Ivan, 12.12: the block felt empty) — grey, green once reached
      const num = String(i + 1).padStart(2, "0");
      const badge = el("div", { position: "absolute", left: "20px", top: "50%", width: "36px", height: "36px", marginTop: "-18px", borderRadius: "18px", background: "#fff", boxShadow: "0 0 0 1px rgba(7,130,61,.18) inset", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "600", color: "#64748b" }, p, num);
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
    lines = steps.slice(0, N - 1).map((_, i) => {
      const top = i * (PILL_H + PILL_GAP) + PILL_H + (PILL_GAP - LINE) / 2;
      const l = el("div", { position: "absolute", left: `${2 + PILL_W / 2 - 1}px`, top: `${top}px`, width: "2px", height: `${LINE}px`, backgroundImage: "repeating-linear-gradient(180deg, rgba(7,130,61,.25) 0 3px, transparent 3px 7px)" }, col);
      // dotted like the arrow to the phone (Ivan, 15.12); the fill is clipped, so the dots don't stretch
      return el("div", { position: "absolute", inset: "0", backgroundImage: `repeating-linear-gradient(180deg, ${GREEN} 0 3px, transparent 3px 7px)`, clipPath: "inset(0 0 100% 0)" }, l);
    });
    } else {
    // ── phone: a stepper over the phone ──
    const inner = width - M.pad * 2;
    const bar = el("div", { position: "absolute", left: `${M.pad}px`, top: `${M.top}px`, width: `${inner}px`, height: `${M.dot}px` }, box);
    const xs = steps.slice(0, N).map((_, i) => (i * (inner - M.dot)) / (N - 1));
    lines = steps.slice(0, N - 1).map((_, i) => {
      const x0 = xs[i] + M.dot + 6, x1 = xs[i + 1] - 6;
      const l = el("div", { position: "absolute", left: `${x0}px`, top: `${M.dot / 2 - 1}px`, width: `${x1 - x0}px`, height: "2px", color: "rgba(7,130,61,.25)", backgroundImage: dots }, bar);
      return el("div", { position: "absolute", inset: "0", color: GREEN, backgroundImage: dots, clipPath: "inset(0 100% 0 0)" }, l);
    });
    const names = el("div", { position: "absolute", left: `${M.pad}px`, top: `${M.top + M.dot + M.gap1}px`, width: `${inner}px`, height: `${M.name}px` }, box);
    pills = steps.slice(0, N).map((s, i) => {
      const num = String(i + 1).padStart(2, "0");
      const badge = el("div", { position: "absolute", left: `${xs[i]}px`, top: "0", width: `${M.dot}px`, height: `${M.dot}px`, borderRadius: "50%", background: "#fff", boxShadow: "0 0 0 1px rgba(7,130,61,.25) inset", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "600", color: "#64748b" }, bar, num);
      const badgeOn = el("div", { position: "absolute", inset: "0", borderRadius: "50%", background: GREEN, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", opacity: "0" }, badge, num);
      const t = el("p", { position: "absolute", inset: "0", margin: "0", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: "15px", lineHeight: "18px", fontWeight: "600", color: GREEN, opacity: i === 0 ? "1" : "0" }, names, s);
      return { on: null, t, badgeOn, ray: null, arrow: null };
    });
    rowW = PW;
    row = el("div", { position: "absolute", left: "50%", top: "0", width: `${PW}px`, height: `${PH}px`, marginLeft: `${-PW / 2}px`, transformOrigin: "50% 0" }, box);
    }

    // the phone; its shadow is a layer of its own, so that it can end above the card's edge
    const shadow = el("div", { position: "absolute", left: `${rowW - PW + 36}px`, top: "76px", width: `${PW - 72}px`, borderRadius: "52px" }, row);
    const phone = el("div", { position: "absolute", left: `${rowW - PW}px`, top: "0", width: `${PW}px`, height: `${PH}px`, borderRadius: "52px", background: "#0b0c0e", boxShadow: "0 0 0 1.5px #2c3036 inset" }, row);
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
    let STEP = 0, END = 0;
    // the card cuts whatever passes its edge, and a cut shadow draws a line there (Ivan, 23.12):
    // both shadows fade out within the white space under the phone. A blur of B is gone 1.5 B away
    const castShadow = (space: number, s: number) => {
      const room = Math.max(0, space / s);      // in the phone's own px, before the scale
      const soft = 80, near = Math.min(40, room / 1.5);
      shadow.style.height = `${Math.min(PH + 4, PH + room - soft * 1.5) - 76}px`;
      shadow.style.boxShadow = `0 0 ${soft}px rgba(13,18,46,.45)`;
      phone.style.boxShadow = `0 0 0 1.5px #2c3036 inset, 0 0 ${near.toFixed(1)}px rgba(13,18,46,.16)`;
    };
    const layout = () => {
      const H = vh() - HEAD;
      STEP = touch ? SNAP_STEP : Math.round(vh() * 0.7);   // on touch the page itself stands still, no room needed
      END = touch ? 0 : Math.round(vh() * 0.3);
      if (phoneLayout) {
        // the card fills the window under the header; the phone always fits into it whole, down to
        // its bottom edge (Ivan on his iPhone, 23.12), and is never wider than the steps above it
        const boxH = H - 12;
        const top = M.top + M.dot + M.gap1 + M.name + M.gap2;
        const wide = Math.min((width - M.pad * 2) / PW, 1), fit = (boxH - top - M.bottom) / PH;
        const s = Math.min(wide, fit);
        box.style.height = `${boxH}px`;
        row.style.transform = `scale(${s})`;
        const y = top + Math.max(0, (boxH - top - M.bottom - PH * s) / 2);
        row.style.top = `${y}px`;
        castShadow(boxH - y - PH * s, s);
        stage.style.height = `${CAP_H + CAP_GAP + boxH}px`;
        track.style.height = `${CAP_H + CAP_GAP + boxH + (N - 1) * STEP + END}px`;
        return;
      }
      // the card fills the window under the header, the row inside is scaled to fit
      const boxH = Math.min(PH + PAD_Y * 2, H - CAP_H - CAP_GAP - 24);
      const s = Math.min(1, (boxH - PAD_Y * 2) / PH, (width - 48) / rowW);
      box.style.height = `${boxH}px`;
      row.style.transform = `scale(${s})`;
      row.style.top = `${(boxH - PH * s) / 2}px`;
      castShadow((boxH - PH * s) / 2, s);
      stage.style.height = `${CAP_H + CAP_GAP + boxH}px`;
      track.style.height = `${CAP_H + CAP_GAP + boxH + (N - 1) * STEP + END}px`;
    };
    layout();

    // u: the step number, whole at rest; the move i → i+1 takes most of a step, on a sine; the
    // parts of a step come one after another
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
        const P = pills[i];
        if (P.on) P.on.style.opacity = glow.toFixed(3);
        if (phoneLayout) {
          // the name of the active scenario: the old one fades out first, then the new one in
          P.t.style.opacity = sub(a, 0.5, 0.95).toFixed(3);
          P.t.style.translate = `0 ${((1 - sub(a, 0.5, 0.95)) * 6).toFixed(2)}px`;
        } else P.t.style.color = mix(INK_RGB, GREEN_RGB, glow);
        P.badgeOn.style.opacity = sub(enter, 0.3, 0.8).toFixed(3);   // reached steps stay green
        if (P.ray) P.ray.style.transform = `scaleX(${sub(a, 0.3, 0.8).toFixed(4)})`;
        if (P.arrow) P.arrow.style.opacity = sub(a, 0.75, 0.95).toFixed(3);
        const f = ((1 - (i < N - 1 ? tr(u, i) : 0)) * 100).toFixed(2);
        if (i < N - 1) lines[i].style.clipPath = phoneLayout ? `inset(0 ${f}% 0 0)` : `inset(0 0 ${f}% 0)`;
      }
    };

    const onScroll: (() => void)[] = [];
    const player = flowSteps({ track, count: N, pin: () => PIN, step: () => STEP, tail: () => END, draw, onScroll, cleanups });
    const paint = () => onScroll.forEach((f) => f());
    const onResize = () => { layout(); player.refit(); };
    // "back to top" and links ride past the block: it lets the page go
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.(".back-to-top, a[href]")) dispatchEvent(new Event("ss-free"));
    };
    addEventListener("scroll", paint, { passive: true });
    addEventListener("resize", onResize);
    document.addEventListener("click", onClick, true);
    setWheelFilter(player.wheel);
    cleanups.push(() => {
      removeEventListener("scroll", paint); removeEventListener("resize", onResize);
      document.removeEventListener("click", onClick, true); setWheelFilter(null);
    });
    screen.querySelectorAll("img").forEach((im) => (im as HTMLImageElement).decode?.().catch(() => {}));

    return () => cleanups.forEach((f) => f());
    };
    teardown = build();
    // another layout on screen (phone ↔ tablet ↔ desktop) or another card width: build again
    let timer = 0, w0 = window.innerWidth;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (window.innerWidth === w0) return;      // the mobile address bar: height only, layout() handles it
        w0 = window.innerWidth;
        teardown(); teardown = build();
      }, 150);
    };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); teardown(); };
  }, [ru]);

  return null;
}
