import { onScrollAway } from "@/lib/heroWatch";

/**
 * The line of text under the case name in the Hero, one way in every case (Ivan, 23.12.2026: "as in
 * Ostral", not hidden behind an edge): it leaves by dissolving where it stands, and comes back
 * dissolving in while it settles 14 px up into its place. No mask, nothing is cut.
 * One effect in all six cases, on every width (Ivan, 24.12, the model is Pot): only the moment it
 * starts depends on the case. Each time the Hero plays again, the line leaves and comes back too.
 * Change the numbers here and nowhere else.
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

/** window event: the Hero plays again (EazyChange: its Hero and its line are two components) */
export const HERO_AGAIN = "hero-again";

/** the line waits unseen for the script; if the script never comes, it shows up by itself after 4 s */
export const HERO_TEXT_CSS = `@media (prefers-reduced-motion: no-preference) {
  [data-hero-title] { opacity: 0; animation: hero-text-late 0s 4s forwards; }
}
@keyframes hero-text-late { to { opacity: 1; } }`;

const shown = (el: HTMLElement) => el.getClientRects().length > 0;
/** the script came so late that the line has already shown up by itself: it stays */
export const isLate = (el: HTMLElement) => shown(el) && Number(getComputedStyle(el).opacity) > 0;

/** The line of a Hero that has no timeline of its own for it (Pot, EazyChange). `els`: its copies for
 *  the three widths. The reader scrolls down: it stands in its place at once (lib/heroWatch) */
export function heroLine(els: HTMLElement[]) {
  const late = els.some(isLate);
  let waiting = !late, anim: Animation | null = null, unwatch = () => {};
  const stand = () => { waiting = false; anim?.cancel(); anim = null; els.forEach(showText); };
  const watch = () => { unwatch(); unwatch = onScrollAway(stand); };
  if (late) els.forEach(showText); else { els.forEach(hideText); watch(); }
  const play = (delay: number, leave: boolean) => {
    const el = els.find(shown);
    els.forEach((e) => { if (e !== el) showText(e); });
    if (el) anim = playText(el, { delay, leave });
  };
  return {
    /** the first time, on arrival */
    come: (delay = 0) => { if (!waiting) return; waiting = false; play(delay, false); },
    /** the Hero plays again */
    again: () => { stand(); watch(); play(0, true); },
    off: () => {
      unwatch(); anim?.cancel();
      if (!late) els.forEach((e) => Object.assign(e.style, { animation: "", opacity: "", translate: "" }));
    },
  };
}
