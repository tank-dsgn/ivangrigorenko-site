/**
 * The line of text under the case name in the Hero, one way in every case (Ivan, 23.12.2026: "as in
 * Ostral", not hidden behind an edge): it leaves by dissolving where it stands, and comes back
 * dissolving in while it settles 14 px up into its place. No mask, nothing is cut.
 * The numbers are those of Ostral's Hero (components/proto/OstralStory.tsx).
 */
export const TEXT_IN = 600, TEXT_OUT = 500;   // ms
const SHIFT = 14;

const cl = (v: number) => Math.min(1, Math.max(0, v));

/** coming in: k 0 (hidden) → 1 (in place) */
export const textIn = (k: number) => ({ opacity: cl(k).toFixed(3), translate: `0 ${(SHIFT * (1 - cl(k)) ** 3).toFixed(2)}px` });
/** leaving: k 0 (in place) → 1 (hidden) */
export const textOut = (k: number) => ({ opacity: (1 - cl(k)).toFixed(3), translate: "0 0" });

const HIDDEN = { opacity: "0", animation: "none" }, SHOWN = { opacity: "1", translate: "", animation: "none" };
export const hideText = (el: HTMLElement) => Object.assign(el.style, HIDDEN);
export const showText = (el: HTMLElement) => Object.assign(el.style, SHOWN);

/** plays it coming in; `leave`: the text stands there now, so it first dissolves. It stays shown at the end */
export function playText(el: HTMLElement, { delay = 0, leave = false } = {}): Animation {
  const out = leave ? TEXT_OUT : 0, wait = Math.max(delay, out), all = wait + TEXT_IN, N = 16;
  const frames: Keyframe[] = leave ? [{ offset: 0, ...textOut(0) }, { offset: out / all, ...textOut(1) }] : [{ offset: 0, ...textIn(0) }];
  for (let i = 0; i <= N; i++) frames.push({ offset: Math.min(1, (wait + (TEXT_IN * i) / N) / all), ...textIn(i / N) });
  const a = el.animate(frames, { duration: all, easing: "linear", fill: "both" });
  a.finished.then(() => { showText(el); a.cancel(); }).catch(() => {});
  return a;
}
