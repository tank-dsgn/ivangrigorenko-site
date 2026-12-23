/**
 * The Hero plays only while it is being looked at (Ivan, 23.12.2026, every case, every width):
 * the reader starts to scroll down, and it stops at once and goes back to its first picture.
 * Scrolling up does not stop it: that is the way back to the Hero.
 *
 * Calls `stop` once, on the first move down of more than STEP px from the highest point the page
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
