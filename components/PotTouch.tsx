"use client";

import { useEffect } from "react";
import { setClip } from "@/lib/clip";

/**
 * Pot case, phone and tablet layouts (Ivan, 21.12).
 *
 * Wide phone layout (560–799, e.g. 768): there is room for what the tablet and desktop show.
 *  - «Тёплый старт» / «Warm Start»: the two phones (dark and light, one over the other) instead
 *    of one phone with the Light/Dark switch;
 *  - «Информативная карточка растения» / «Informative Plant Card»: the two phones with the
 *    overlap, as on desktop, instead of one.
 *  The pairs are copied from the tablet layout of the same page (it already has them), scaled
 *  down only if the window is narrower than the pair.
 *  - «Помощь Pot AI» / «Pot AI Assistance»: the same overlap, in the centre (22.12).
 * Rows of phones that swipe sideways stand in the centre when they fit (tablet: three phones).
 *
 * Tablet (800–1279): «UI-реализация» band gets more air (72 px above and below, as the
 * Autotor bands on the same widths).
 */
const PAIRS = [/^(тёплый старт|warm start)$/i, /^(информативная карточка растения|informative plant card)$/i, /^(помощь pot ai|pot ai assistance)$/i];
const UI = /^(ui-реализация|ui implementation)$/i;

const titled = (page: Element, re: RegExp) =>
  [...page.querySelectorAll<HTMLElement>("h2, h3, p")].find((e) => re.test((e.textContent || "").trim())) ?? null;

/** The section (a direct child of the page's column) that holds this heading */
const sectionOf = (e: HTMLElement) => {
  let s: HTMLElement = e;
  while (s.parentElement && !s.parentElement.parentElement?.classList.contains("figma-page")) s = s.parentElement;
  return s;
};

export default function PotTouch() {
  useEffect(() => {
    const pages = [...document.querySelectorAll<HTMLElement>(".figma-page")];
    const mobile = pages.filter((p) => p.classList.contains("md:hidden"));
    const tablet = pages.filter((p) => p.classList.contains("md:block") && p.classList.contains("xl:hidden"));
    let undo: (() => void)[] = [];

    // rows of phones that swipe sideways, marked for the CSS below and in PotHero (the style
    // attribute is no good for that: the browser rewrites it once a script touches the style)
    const rows = [...document.querySelectorAll<HTMLElement>(".figma-page div")].filter((d) => d.style.overflowX === "auto");
    rows.forEach((r) => {
      r.setAttribute("data-pot-row", "");
      // tablet: part of the left margin is the section's own padding, which put the heading and the
      // row off the middle of the screen; the whole margin goes to the row (Ivan, 22.12)
      const sec = r.parentElement!, p = parseFloat(getComputedStyle(sec).paddingLeft) || 0;
      if (p && tablet.some((t) => t.contains(r))) {
        r.style.paddingLeft = `${p + (parseFloat(getComputedStyle(r).paddingLeft) || 0)}px`;
        sec.style.paddingLeft = "0";
      }
    });

    const build = () => {
      undo.forEach((f) => f()); undo = [];
      const w = window.innerWidth;

      if (w >= 560 && w < 800) {
        for (const re of PAIRS) {
          const mh = mobile.map((p) => titled(p, re)).find(Boolean);
          const th = tablet.map((p) => titled(p, re)).find(Boolean);
          if (!mh || !th) continue;
          const msec = sectionOf(mh), tsec = sectionOf(th);
          // the pair in the tablet layout: the box that holds two phones side by side
          const pair = [...tsec.querySelectorAll<HTMLElement>("div")].find((d) => d.style.position === "relative" && d.children.length === 2
            && [...d.children].every((c) => (c as HTMLElement).style.position === "absolute" && (c as HTMLElement).style.borderRadius));
          if (!pair) continue;
          // what it replaces in the phone layout: the switch and the single phones (warm start),
          // the one phone with the video (plant card) or the row of two (Pot AI)
          const kids = [...msec.querySelectorAll<HTMLElement>("[data-toggle], span[class^='sn-'], div")]
            .filter((d) => d.matches("[data-toggle], [data-pot-row]") || (d.tagName === "SPAN" && parseFloat(d.style.height) > 400)
              || (d.tagName === "DIV" && d.style.position === "relative" && parseFloat(d.style.height) > 400));
          const anchor = kids[kids.length - 1];
          if (!anchor) continue;
          const pw = parseFloat(pair.style.width) || 531;
          const copy = pair.cloneNode(true) as HTMLElement;
          copy.setAttribute("data-pot-pair", "");
          const s = Math.min(1, (w - 40) / pw);
          if (s < 1) copy.style.zoom = String(s);
          copy.querySelectorAll("img").forEach((i) => { i.loading = "eager"; });
          copy.querySelectorAll("video").forEach((v) => { v.muted = true; if (!v.getAttribute("src") && v.dataset.nearSrc) setClip(v, v.dataset.nearSrc); v.play?.().catch(() => {}); });
          anchor.after(copy);
          const hidden = kids.map((k) => { const prev = k.style.getPropertyValue("display"), pr = k.style.getPropertyPriority("display"); k.style.setProperty("display", "none", "important"); return () => k.style.setProperty("display", prev, pr); });
          undo.push(() => { copy.remove(); hidden.forEach((f) => f()); });
        }
      }

      if (w >= 800 && w < 1280) {
        const h = tablet.map((p) => titled(p, UI)).find(Boolean);
        if (h) {
          const band = sectionOf(h);
          const prev = { t: band.style.paddingTop, b: band.style.paddingBottom };
          band.style.paddingTop = "72px"; band.style.paddingBottom = "72px";
          undo.push(() => { band.style.paddingTop = prev.t; band.style.paddingBottom = prev.b; });
        }
      }
    };
    build();

    // they start from the left edge, also after the window has changed its width (a row swiped on the
    // phone width stayed at its right end; Ivan, 22.12). The resting spot is the row's own left margin
    const toStart = () => rows.forEach((r) => {
      r.style.scrollPaddingLeft = getComputedStyle(r).paddingLeft;
      r.scrollTo({ left: 0, behavior: "instant" });
    });
    if (window.innerWidth < 1280) toStart();

    // Light/Dark: the other theme's pictures are hidden and lazy, so the first switch showed empty
    // phones; they load once the block comes near
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.querySelectorAll("img").forEach((i) => { i.loading = "eager"; });
    }), { rootMargin: "100% 0px" });
    document.querySelectorAll(".figma-page [data-toggle]").forEach((t) => {
      const g = t.closest("[data-state]") ?? t.closest("[data-variant]")?.parentElement;
      if (g) io.observe(g);
    });

    let timer = 0, w0 = window.innerWidth;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => { if (window.innerWidth !== w0) { w0 = window.innerWidth; build(); if (w0 < 1280) toStart(); } }, 150);
    };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); io.disconnect(); undo.forEach((f) => f()); };
  }, []);

  // rows of phones that swipe sideways: in the centre when they fit, from the left edge when not
  return (
    <style>{`@media (min-width: 560px) and (max-width: 1279.98px) {
  [data-pot-row] { justify-content: safe center; }
}`}</style>
  );
}
