"use client";

import { useEffect } from "react";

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
 *  - rows of phones that swipe sideways stand in the centre when they fit (Pot AI: two phones).
 *
 * Tablet (800–1279): «UI-реализация» band gets more air (72 px above and below, as the
 * Autotor bands on the same widths).
 */
const PAIRS = [/^(тёплый старт|warm start)$/i, /^(информативная карточка растения|informative plant card)$/i];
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
          // or the one phone with the video (plant card)
          const kids = [...msec.querySelectorAll<HTMLElement>("[data-toggle], span[class^='sn-'], div")]
            .filter((d) => d.matches("[data-toggle]") || (d.tagName === "SPAN" && parseFloat(d.style.height) > 400)
              || (d.tagName === "DIV" && d.style.position === "relative" && parseFloat(d.style.height) > 400));
          const anchor = kids[kids.length - 1];
          if (!anchor) continue;
          const pw = parseFloat(pair.style.width) || 531;
          const copy = pair.cloneNode(true) as HTMLElement;
          copy.setAttribute("data-pot-pair", "");
          const s = Math.min(1, (w - 40) / pw);
          if (s < 1) copy.style.zoom = String(s);
          copy.querySelectorAll("img").forEach((i) => { i.loading = "eager"; });
          copy.querySelectorAll("video").forEach((v) => { v.muted = true; v.play?.().catch(() => {}); });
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

    let timer = 0, w0 = window.innerWidth;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => { if (window.innerWidth !== w0) { w0 = window.innerWidth; build(); } }, 150);
    };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); undo.forEach((f) => f()); };
  }, []);

  // rows of phones that swipe sideways: in the centre when they fit, from the left edge when not
  return (
    <style>{`@media (min-width: 560px) and (max-width: 799.98px) {
  .figma-page div:is([style*="overflow-x: auto"], [style*="overflow-x:auto"]) { justify-content: safe center; }
}`}</style>
  );
}
