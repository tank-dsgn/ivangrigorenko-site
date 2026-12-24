"use client";

import { useEffect } from "react";
import { HERO_AGAIN, HERO_TEXT_CSS, heroLine } from "@/lib/heroText";

/**
 * EazyChange, the line under the logo in the Hero: it dissolves in on arrival, leaves and comes back
 * when the Hero plays again, the same effect as in the other five cases (Ivan, 24.12; lib/heroText).
 * The mark data-hero-title is on a span inside the h1: the h1 itself is moved and faded by the scroll
 * (proto/ScrollStory, which also says with HERO_AGAIN when the lines of the Hero play again).
 */
const WAIT = 300;   // ms after arrival, as in Autotor

export default function EazyHeroText() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...document.querySelectorAll<HTMLElement>("[data-hero-title]")];
    const line = heroLine(els);
    addEventListener(HERO_AGAIN, line.again);
    const root = document.documentElement;
    const land = () => { if (root.classList.contains("card-dive")) return false; mo.disconnect(); line.come(WAIT); return true; };
    const mo = new MutationObserver(land);
    if (!land()) mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => { mo.disconnect(); removeEventListener(HERO_AGAIN, line.again); line.off(); };
  }, []);
  return <style>{HERO_TEXT_CSS}</style>;
}
