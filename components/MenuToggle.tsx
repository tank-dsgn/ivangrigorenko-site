"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { placeFor, saveSpot } from "@/components/KeepPlace";

/** How long the burger takes to turn into a cross and back, in ms */
const MS = 200;

/** the page the burger was pressed on, as long as it is the step just before the menu in the history */
const FROM = "ig-menu-from";
const store = (v: string | null) => { try { if (v) sessionStorage.setItem(FROM, v); else sessionStorage.removeItem(FROM); } catch {} };
export const forgetFrom = () => store(null);
const stored = () => { try { return sessionStorage.getItem(FROM); } catch { return null; } };

/**
 * The menu button on narrow screens: a burger in the header, a cross on the menu screen.
 *
 * The menu is a separate page, so the icon first rebuilds in place — the top
 * and bottom bars rotate into a cross and the middle one fades, then back —
 * and only then does the link open. Ivan's request, 2026-10-22.
 * The bars are 20×2 at a 7px pitch, as in the design file's burger; the cross
 * they form is about 14×14, also as in the design file.
 *
 * The cross takes the reader back to where they were on the page (Ivan, 2026-12-23): it is a step
 * back in the history, so the browser puts the page on its spot. If the language was switched in
 * the menu, that step is another menu: then the page opens anew and KeepPlace finds the spot.
 */
export default function MenuToggle({
  href,
  label,
  open,
  className = "",
  onOpen,
}: {
  href: string;
  label: string;
  open: boolean;
  className?: string;
  /** runs as the burger is pressed, before the menu screen opens */
  onOpen?: () => void;
}) {
  const router = useRouter();
  const [shown, setShown] = useState(open);

  // the menu screen always opens from its top: a page left mid-scroll could leave it shifted down
  // on a phone, with the header out of sight (Ivan, 2026-12-23)
  useEffect(() => {
    if (!open) return;
    const top = () => window.scrollTo({ top: 0, behavior: "instant" });
    top();
    const raf = requestAnimationFrame(top);
    // the rubber band: a one-finger drag moves nothing, unless the menu is taller than the window
    const onMove = (e: TouchEvent) => {
      const m = document.querySelector<HTMLElement>("[data-menu-screen]");
      if (e.touches.length === 1 && e.cancelable && m && m.scrollHeight <= m.clientHeight + 1) e.preventDefault();
    };
    document.addEventListener("touchmove", onMove, { passive: false });
    return () => { cancelAnimationFrame(raf); document.removeEventListener("touchmove", onMove); };
  }, [open]);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen?.();
    setShown(!open);
    let go = () => router.push(href);
    if (!open) { store(location.pathname); saveSpot(); }
    else {
      const path = new URL(href, location.href).pathname;
      if (stored() === path) go = () => router.back();
      else placeFor(path);
      store(null);
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(go, reduce ? 0 : MS);
  };

  // after: a tap area of 48px around the 24px icon on a phone or tablet, nothing visible (2026-12-22)
  const bar = "absolute left-0.5 h-0.5 w-5 rounded-full bg-[#6366F1] transition-[translate,rotate,scale,opacity] ease-figma motion-reduce:transition-none";
  return (
    <Link href={href} data-burger="" aria-label={label} onClick={onClick} className={`relative flex h-6 w-6 items-center justify-center max-xl:after:absolute max-xl:after:-inset-3 max-xl:after:content-[''] ${className}`}>
      <span aria-hidden="true" className={`${bar} top-1 ${shown ? "translate-y-[7px] rotate-45" : ""}`} style={{ transitionDuration: `${MS}ms` }} />
      <span aria-hidden="true" className={`${bar} top-[11px] ${shown ? "scale-x-0 opacity-0" : ""}`} style={{ transitionDuration: `${MS}ms` }} />
      <span aria-hidden="true" className={`${bar} top-[18px] ${shown ? "-translate-y-[7px] -rotate-45" : ""}`} style={{ transitionDuration: `${MS}ms` }} />
    </Link>
  );
}
