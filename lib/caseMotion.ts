/**
 * Home card ⇄ case, as a View Transition (2026-12-10, Ivan's request, after
 * lusion.co/projects/ddd_2024).
 *
 * - open: a camera flies into the card. The whole home page (the browser's picture
 *   of it) comes at the viewer, centred on the card, turning a little in 3D and
 *   smearing with speed; the neighbours slide off the edges. Once the card fills
 *   the screen, the case's cover comes out of the smear in its place.
 * - close (browser Back, CaseHistoryMotion): the same in reverse — the case smears
 *   away and the camera pulls back out of the card onto the home page.
 *
 * The smear also hides that the picture of the home page softens when scaled up.
 * About a second; it starts on the click, no wait. The header is its own layer and
 * stays put (globals.css, .card-dive). Never with reduced motion: `motionOk`.
 * Since 17.12 a tap on a phone or tablet card opens the case the same way
 * (a little quicker there, 0.8 s). Back and Forward stay plain on a touch screen:
 * the phone's own swipe-back already moves the page, and two motions would fight. The previous, quiet take (a window opening from
 * the card) is in git history / scratchpad caseMotion.v4-window.ts.
 */

// the cases that open with the flight. Ivan, 10.12: EazyChange; 11.12: Autotor too — the other
// cards open plainly until he signs them off (all six: eazychange|autotor|pot|ostral|vv|mikulich)
const CASES = /^\/(eazychange|autotor|vv|pot|ostral|mikulich)-(ru|en)$/;   // VV, Pot: Ivan 12.12; Ostral: Ivan 15.12; Mikulich: Ivan 16.12
const SCROLL_KEY = "ig-home-y";

export const isCase = (p: string) => CASES.test(p);
export const isHome = (p: string) => p === "/" || p === "/home-ru" || p === "/home-en";

/** `history`: Back/Forward — with a mouse only (see above); a click or tap: any screen */
export const motionOk = (history = false) =>
  typeof document !== "undefined" &&
  !!document.startViewTransition &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
  (!history || window.matchMedia("(hover: hover) and (pointer: fine)").matches);

/** the picture of the home card that leads to `href`, if it is on the page. The page holds a
 *  card per size (phone, tablet, desktop) and shows one: the shown one is taken */
export const cardWindow = (href: string) =>
  [...document.querySelectorAll<HTMLElement>(`a[href="${href}"] [data-card-window]`)].find((el) => el.getClientRects().length > 0) ?? null;

const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight && r.width > 0;

/** where the home page was scrolled when a case was opened from it, to come back to */
export function rememberHomeY() {
  try { sessionStorage.setItem(SCROLL_KEY, String(Math.round(window.scrollY))); } catch {}
}
export function homeY(): number | null {
  try { const v = sessionStorage.getItem(SCROLL_KEY); return v === null ? null : +v; } catch { return null; }
}

// the animations hold their last frame (fill) until the transition ends; then they are
// dropped, or they would keep applying to the next transition's layers
let live: Animation[] = [];
const track = (a: Animation) => { live.push(a); return a; };
const done = (root: HTMLElement, ...cls: string[]) => { live.forEach((a) => a.cancel()); live = []; root.classList.remove(...cls); };
const report = (e: unknown) => { if (process.env.NODE_ENV !== "production") console.warn("caseMotion", e); };

/** The camera move into the card `r`: where the card's centre goes and how much it grows
 *  to fill the screen under the header */
function dolly(r: DOMRect) {
  const head = document.querySelector("header");
  const T = head ? head.getBoundingClientRect().bottom : 0;
  const W = innerWidth, H = innerHeight;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const k = Math.max(W / r.width, (H - T) / r.height) * 1.04;
  const dx = W / 2 - cx, dy = T + (H - T) / 2 - cy;
  const origin = `${cx}px ${cy}px`;
  // a slight turn in flight, towards the side the card lies on, like a camera swinging in
  const side = cx < W / 2 ? 1 : -1;
  const at = (p: number, turn: number) =>
    `perspective(1200px) translate(${dx * p}px, ${dy * p}px) scale(${1 + (k - 1) * p}) rotateY(${side * turn}deg) rotateX(${turn * 0.45}deg) rotate(${-side * turn * 0.2}deg)`;
  return { origin, at };
}

// the part of the flight after which the case is in sight, opaque and nearly sharp (see below): from here
// html carries .card-in until the end, for a Hero that starts without waiting for the landing (Mikulich on
// phone and tablet, Ivan 24.12). Not earlier: the page would be redrawn under the blur each frame
const IN_SIGHT = 0.6;
const FLY = "cubic-bezier(.65,0,.25,1)";   // a camera: gathers speed, then lands
const DUR = 1000;
const dur = () => (innerWidth < 1280 ? 800 : DUR);   // phone and tablet: a little quicker

/** Open a case out of its card. `update` swaps the page and resolves once the case is in place. */
export function openFromCard(card: HTMLElement, update: () => Promise<void>) {
  const r = card.getBoundingClientRect();
  const root = document.documentElement;
  root.classList.add("card-dive");
  const vt = document.startViewTransition(update);
  let inSight = 0;
  vt.ready.then(() => {
    inSight = window.setTimeout(() => root.classList.add("card-in"), dur() * IN_SIGHT);
    const { origin, at } = dolly(r);
    // the home page flies at the viewer
    track(root.animate(
      [
        { offset: 0, transformOrigin: origin, transform: at(0, 0), filter: "blur(0px)" },
        { offset: 0.45, transformOrigin: origin, transform: at(0.55, 12), filter: "blur(2px)" },
        { offset: 0.75, transformOrigin: origin, transform: at(1, 0), filter: "blur(10px)" },
        { offset: 1, transformOrigin: origin, transform: at(1.06, 0), filter: "blur(14px)" },
      ],
      { duration: dur(), easing: FLY, fill: "both", pseudoElement: "::view-transition-old(root)" },
    ));
    // the case comes out of the smear once the card fills the screen
    track(root.animate(
      [
        { offset: 0, opacity: 0, filter: "blur(16px)", transform: "scale(1.06)" },
        { offset: 0.55, opacity: 0, filter: "blur(16px)", transform: "scale(1.06)" },
        { offset: 0.78, opacity: 1, filter: "blur(6px)", transform: "scale(1.025)" },
        { offset: 1, opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
      ],
      { duration: dur(), easing: "cubic-bezier(.3,0,.2,1)", fill: "both", pseudoElement: "::view-transition-new(root)" },
    ));
  }).catch(report);
  vt.finished.finally(() => { clearTimeout(inSight); done(root, "card-dive", "card-in"); });
}

/** Fold a case back into its card on the home page. `update` swaps the page back;
 *  the card is looked up after it. No card on screen: a short plain fade. */
export function closeToCard(href: string, update: () => Promise<void>) {
  const root = document.documentElement;
  root.classList.add("card-dive", "card-back");
  const vt = document.startViewTransition(update);
  vt.ready.then(() => {
    const r = cardWindow(href)?.getBoundingClientRect();
    if (!r || !onScreen(r)) {
      track(root.animate({ opacity: [1, 0] }, { duration: 220, easing: "ease-out", fill: "both", pseudoElement: "::view-transition-old(root)" }));
      return;
    }
    const { origin, at } = dolly(r);
    // the case smears away, quickly and only lightly blurred: its big cover logo must
    // not hang on screen as a blur (Ivan, 10.12)…
    track(root.animate(
      [
        { offset: 0, opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
        { offset: 0.22, opacity: 0, filter: "blur(8px)", transform: "scale(1.03)" },
        { offset: 1, opacity: 0, filter: "blur(8px)", transform: "scale(1.03)" },
      ],
      { duration: dur(), easing: "linear", fill: "both", pseudoElement: "::view-transition-old(root)" },
    ));
    // …and the camera pulls back onto the home page. It starts half-way, not from the card
    // blown up to the whole screen: the card's picture is often its logo, and blown up it
    // was a huge blur. The home page stays hidden while the card is big and comes in as
    // it shrinks towards its place (Ivan, 10.12)
    track(root.animate(
      [
        { offset: 0, transformOrigin: origin, transform: at(0.5, 6), filter: "blur(12px)" },
        { offset: 0.18, transformOrigin: origin, transform: at(0.42, 9), filter: "blur(10px)" },
        { offset: 0.55, transformOrigin: origin, transform: at(0.16, 8), filter: "blur(2px)" },
        { offset: 1, transformOrigin: origin, transform: at(0, 0), filter: "blur(0px)" },
      ],
      { duration: dur(), easing: FLY, fill: "both", pseudoElement: "::view-transition-new(root)" },
    ));
    // its own straight clock, so it overlaps the case going away — no blank screen between
    track(root.animate(
      [{ offset: 0, opacity: 0 }, { offset: 0.1, opacity: 0 }, { offset: 0.38, opacity: 1 }, { offset: 1, opacity: 1 }],
      { duration: dur(), easing: "linear", fill: "both", pseudoElement: "::view-transition-new(root)" },
    ));
  }).catch(report);
  vt.finished.finally(() => done(root, "card-dive", "card-back"));
}
