/**
 * The Hero plays only while it is being looked at (Ivan, 23.12.2026, every case, every width):
 * the reader starts to scroll down, and it stops at once and goes back to its first picture.
 * Scrolling up does not stop it: that is the way back to the Hero.
 *
 * And it plays again, from the start and forwards, when the reader comes back to it (Ivan, 23.12,
 * a recruiter who scrolled on and got curious): see onReturn.
 *
 * onScrollAway calls `stop` once, on the first move down of more than STEP px from the highest point the page
 * has been at since the call; returns "stop watching". `jump`: the page was put there in one go by
 * the browser or by code (Back, a language switch), not scrolled by the reader.
 */
const STEP = 8;   // a trembling finger does nothing (the same as HeaderHide)

export function onScrollAway(stop: (jump: boolean) => void): () => void {
  // the rubber band above the top of the page is not scrolling
  const at = () => Math.max(0, scrollY);
  let high = at(), last = high;
  const off = () => removeEventListener("scroll", check);
  const check = () => {
    const y = at(), d = y - last;
    last = y; high = Math.min(high, y);
    if (y - high <= STEP) return;
    off();
    stop(d > innerHeight * 0.6);
  };
  addEventListener("scroll", check, { passive: true });
  return off;
}

/**
 * Calls `play` when the reader is back at the Hero: the page stands near its top and has not moved
 * for SETTLE ms, so a quick flick up and down does not set it off. Back means that the Hero had gone
 * off the screen, or that its play was cut short (the caller says so with `arm`): a finished Hero
 * does not start over because of a small move.
 * `gone`: the Hero has just gone off the screen; the place to put back its first picture unseen.
 */
const SETTLE = 150;
const BACK = 40;   // px of the way up

export function onReturn(hero: HTMLElement, play: () => void, gone?: () => void) {
  let away = false, out = false, timer = 0, far = 0;   // far: how far down the reader has been
  const check = () => {
    far = Math.max(far, scrollY);
    if (scrollY >= hero.offsetHeight) { away = true; if (!out) { out = true; gone?.(); } }
    clearTimeout(timer);
    if (away) timer = window.setTimeout(() => {
      // a small move down that stopped the play and ended right there is not coming back
      if (scrollY > hero.offsetHeight * 0.15 || (scrollY > 2 && far - scrollY < BACK)) return;
      away = out = false; far = 0;
      play();
    }, SETTLE);
  };
  addEventListener("scroll", check, { passive: true });
  return {
    arm: () => { away = true; far = scrollY; },
    off: () => { clearTimeout(timer); removeEventListener("scroll", check); },
  };
}
