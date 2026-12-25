import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";

/**
 * The press on phone and tablet for the lone marks: the close mark and the arrows of the full-screen view, the
 * logo in the header (Ivan, 2026-12-25). As with a system button, the mark sinks softly under the finger and comes
 * back smoothly to its full size as the finger lifts, with no bounce, colour or turn. Run from here and not from
 * :active, because a quick tap is over before :active shows anything: the mark always goes all the way down first.
 */
const SINK_MS = 120;
const RISE_MS = 280;
export const byFinger = () => window.innerWidth < 1280 || matchMedia("(hover: none)").matches;

export function makePress(depth: { scale: number; opacity: number }) {
  const pressedAt = new WeakMap<Element, number>();
  const pressLeft = (btn: Element) => Math.max(0, SINK_MS - (performance.now() - (pressedAt.get(btn) ?? -SINK_MS)));
  const sunk = (): Keyframe =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ? { opacity: depth.opacity } : { scale: `${depth.scale}`, opacity: depth.opacity };
  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    const btn = e.currentTarget;
    if (!byFinger() && e.pointerType !== "touch") return;
    pressedAt.set(btn, performance.now());
    const svg = btn.querySelector("svg");
    svg?.getAnimations().forEach((a) => a.cancel());
    svg?.animate([{}, sunk()], { duration: SINK_MS, easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "forwards" });
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const btn = e.currentTarget, at = pressedAt.get(btn);
    if (at === undefined) return;
    window.setTimeout(() => {
      const svg = btn.querySelector("svg");
      if (!svg || pressedAt.get(btn) !== at) return;
      pressedAt.delete(btn);
      svg.getAnimations().forEach((a) => a.cancel());
      svg.animate([sunk(), {}], { duration: RISE_MS, easing: "cubic-bezier(0.25, 0.8, 0.3, 1)" });
    }, pressLeft(btn));
  };
  /** How long the action waits: nothing for a mouse or a key; with a finger, `after` ms into the way back up */
  const waitFor = (e: ReactMouseEvent<HTMLElement>, after = 0) => (byFinger() && e.detail ? pressLeft(e.currentTarget) + after : 0);
  const afterPress = (act: () => void, after = 0) => (e: ReactMouseEvent<HTMLElement>) => {
    const wait = waitFor(e, after);
    if (wait) window.setTimeout(act, wait);
    else act();
  };
  return { press: { onPointerDown, onPointerUp, onPointerCancel: onPointerUp }, afterPress, waitFor };
}
