"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { setClip } from "@/lib/clip";
import { holdPage } from "@/components/SmoothScroll";
import { byFinger, makePress } from "@/components/press";

/**
 * Click to enlarge a diagram or a screen, as on the original site.
 *
 * A block carrying `data-lightbox` opens over the page: a dark backdrop and a
 * copy of the block in the middle, fitted into 94% of the window (the original
 * used 80%; raised at Ivan's request on 2026-10-06). It closes on a click on
 * the backdrop, on the close mark, or on Esc.
 *
 * If the block is a carousel slide (inside `data-state`), arrows sit on either
 * side, with ← and → on the keyboard. The carousel on the page stands still
 * meanwhile (Ivan, 2026-12-25: it was seen moving under the dark ground); as the
 * lightbox closes, it is put on the same slide at once, by its own arrow.
 *
 * Phone and tablet (2026-10-22). The design file defines the zoom on desktop
 * only; for narrow widths the matching blocks are found by their images
 * (`mirrorZoom`). On a phone the block already fills almost the full width, so
 * the enlarged view takes gestures instead: two fingers or a double tap to zoom
 * in, one finger to pan a zoomed block, a swipe for the neighbouring slide. On
 * a narrow screen the arrows sit at the bottom so they do not eat the image's
 * width.
 */
/** How much of the window the enlarged block takes along whichever side it meets first */
const FILL = 0.94;

type Shot = { html: string; width: number; height: number };

/** /m/a/x.webp, the phone copy of a picture → /a/x.webp, the picture itself */
const fullSize = (src: string) => src.replace(/^\/m\//, "/");

/** The copy that gets shown: no page position, and none of the layers hidden in the current state */
const capture = (opener: HTMLElement): Shot => {
  // the caption above the image is not wanted in the enlarged view, only the image itself
  const kids = [...opener.children].filter((c) => getComputedStyle(c).display !== "none");
  const art = kids.filter((c) => !/^(P|H[1-3])$/.test(c.tagName));
  const el = kids.length > 1 && art.length === 1 ? (art[0] as HTMLElement) : opener;
  const copy = el.cloneNode(true) as HTMLElement;
  // layers belonging to other carousel states are hidden by rules shaped like
  // `.sg-N[data-state] .sn-N-k`, and the copy lives outside the carousel, so
  // whatever is not visible right now is dropped here
  const prune = (src: Element, dst: Element) => {
    const kids = [...dst.children];
    [...src.children].forEach((c, i) => {
      if (getComputedStyle(c).display === "none") kids[i].remove();
      else prune(c, kids[i]);
    });
  };
  prune(el, copy);
  // the thin line and the shadow around a screen are for the light page; on the dark ground they are not wanted,
  // nor is the white ground under the picture, which shows as a light hairline along its dark edges (Ivan, 2026-12-25)
  if (el.hasAttribute("data-lightbox-bare")) Object.assign(copy.style, { boxShadow: "none", background: "none" });
  copy.removeAttribute("data-lightbox");
  copy.removeAttribute("role");
  copy.removeAttribute("tabindex");
  Object.assign(copy.style, {
    position: "relative", left: "0", top: "0", right: "auto", bottom: "auto",
    margin: "0", transform: "none", cursor: "inherit", flex: "none",
    width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px`,
  });
  copy.querySelectorAll("img").forEach((img) => img.setAttribute("loading", "eager"));
  // a clip that starts by itself on the page (components/BgRelease.tsx) starts here too
  copy.querySelectorAll<HTMLVideoElement>("video[data-near-src]").forEach((v) => { setClip(v, v.dataset.nearSrc!); v.setAttribute("autoplay", ""); v.setAttribute("muted", ""); });
  // phone blocks hold smaller pictures (/m/…, tools/phone-pictures.mjs): zoomed in, the full one
  // loads over the small one, which is already here
  copy.querySelectorAll<HTMLImageElement>("img[src^='/m/']").forEach((img) => {
    const small = img.getAttribute("src")!;
    img.style.background = `url(${small}) 0 0 / 100% 100% no-repeat`;
    img.setAttribute("src", fullSize(small));
  });
  for (const b of [copy, ...copy.querySelectorAll<HTMLElement>("[style*='/m/']")]) {
    if (b.tagName !== "IMG") b.style.backgroundImage = b.style.backgroundImage.replace(/url\(["']?(\/m\/[^"')]+)["']?\)/g, (_, u) => `url(${fullSize(u)}), url(${u})`);
  }
  return { html: copy.outerHTML, width: el.offsetWidth, height: el.offsetHeight };
};

/**
 * Zoom on narrow widths: the blocks holding the same images as the desktop
 * block that zooms. The outermost such block wins. The set may also be a subset
 * of the desktop one, down to two images: a desktop carousel slide carries the
 * images of every state, while a phone slide carries only its own.
 */
const mirrorZoom = () => {
  const desk = [...document.querySelectorAll<HTMLElement>(".figma-page.xl\\:block")];
  const narrow = [...document.querySelectorAll<HTMLElement>(".figma-page:not(.xl\\:block)")];
  const memo = new Map<Element, string>();
  const sig = (el: Element) => {
    let v = memo.get(el);
    if (v == null) {
      // images, video and background images from the design file
      const srcs = [...el.querySelectorAll("img, video")].map((m) => fullSize(m.getAttribute("poster") || m.getAttribute("src") || ""));
      for (const b of [el, ...el.querySelectorAll<HTMLElement>("[style*='url(']")]) {
        for (const m of (b as HTMLElement).style.backgroundImage.matchAll(/url\(["']?([^"')]+)/g)) srcs.push(fullSize(m[1]));
      }
      v = [...new Set(srcs)].filter(Boolean).sort().join("|");
      memo.set(el, v);
    }
    return v;
  };
  // for each desktop block: its images and how many paragraphs it holds
  const wanted = desk
    .flatMap((d) => [...d.querySelectorAll("[data-lightbox]")])
    .map((el) => ({ media: new Set(sig(el).split("|").filter(Boolean)), texts: el.querySelectorAll<HTMLElement>("p, h1, h2, h3").length }))
    .filter((w) => w.media.size);
  if (!wanted.length) return;
  // no more text than the desktop block plus one caption above it; beyond that it is a section with a heading, not a block
  const fits = (el: Element) => {
    const items = sig(el).split("|").filter(Boolean);
    if (!items.length) return false;
    const texts = el.querySelectorAll<HTMLElement>("p, h1, h2, h3").length;
    return wanted.some((w) => items.every((i) => w.media.has(i)) && (items.length === w.media.size || items.length >= 2) && texts <= w.texts + 1);
  };
  for (const page of narrow) {
    for (const media of page.querySelectorAll("img, video, [style*='url(']")) {
      // walk up from the image to the outermost block carrying the right set
      let hit: HTMLElement | null = null;
      for (let a = /^(IMG|VIDEO)$/.test(media.tagName) ? media.parentElement : (media as HTMLElement); a && a !== page; a = a.parentElement) {
        if (fits(a)) hit = a;
        else if (hit) break;
      }
      if (hit) mark(hit);
    }
  }
};

const mark = (el: HTMLElement) => {
  if (el.closest("a, button, [data-lightbox]") || el.querySelector("[data-lightbox]")) return;
  el.setAttribute("data-lightbox", "");
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.style.cursor = "zoom-in";
};

const TEXT = "p, h1, h2, h3, h4";
const MEDIA = "img, video, [style*='url(']";

/**
 * The same by place, for what the pictures do not tell: a narrow layout may hold another file (its own
 * crop, another language) or lay one desktop block out as several pictures (the App Store row in Pot).
 * The place is the text right before the block: in the narrow layout every picture between the same text
 * and the next one opens, each by itself. Ivan, 2026-12-24.
 */
const mirrorByPlace = () => {
  const norm = (el: Element) => (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
  const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const captions = new Set<string>();
  for (const page of document.querySelectorAll<HTMLElement>(".figma-page.xl\\:block")) {
    const texts = [...page.querySelectorAll(TEXT)].filter((t) => norm(t));
    for (const block of page.querySelectorAll("[data-lightbox]")) {
      const above = texts.filter((t) => !t.closest("[data-lightbox]") && before(t, block)).pop();
      if (above) captions.add(norm(above));
    }
  }
  if (!captions.size) return;
  for (const page of document.querySelectorAll<HTMLElement>(".figma-page:not(.xl\\:block)")) {
    const items = [...page.querySelectorAll<HTMLElement>(`${TEXT}, ${MEDIA}`)].filter((el) => !el.matches(TEXT) || norm(el));
    items.forEach((cap, i) => {
      if (!cap.matches(TEXT) || !captions.has(norm(cap))) return;
      const end = items.findIndex((el, k) => k > i && el.matches(TEXT));
      const media = items.slice(i + 1, end < 0 ? undefined : end);
      if (media.some((m) => m.closest("[data-lightbox]"))) return; // already found by its picture
      for (const m of media) {
        // out to the card around the picture, as long as there is nothing else in it
        let el = m;
        while (el.parentElement && el.parentElement !== page && !el.parentElement.querySelector(TEXT)
          && [...el.parentElement.querySelectorAll(MEDIA)].every((x) => m.contains(x))) el = el.parentElement;
        mark(el);
      }
    });
  }
};

/** Narrow screen: paging arrows at the bottom rather than at the sides */
const isNarrow = () => window.innerWidth < 768;

/** The furthest a gesture can zoom in */
const MAX_ZOOM = 4;

/**
 * A row of screens that pages by a swipe and has no arrows of its own (the key screens of Ostral on phone and
 * tablet; Ivan, 2026-12-25). It hears of the slide the view was left on by this event, sent as the view closes.
 */
const STRIP = "[data-lightbox-strip]";
export const LEFT_ON = "lightbox:left-on";

/** The zoomable slides of the same carousel, in order */
const slidesOf = (el: HTMLElement) => {
  const root = el.closest<HTMLElement>(`[data-state], ${STRIP}`);
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>("[data-lightbox]")].filter((n) => getComputedStyle(n).display !== "none");
};

/** The carousel arrow that currently pages the wanted way: −1 back, 1 forward */
const arrowOf = (el: HTMLElement, dir: number) => {
  const root = el.closest<HTMLElement>("[data-state]");
  if (!root) return null;
  const box = root.getBoundingClientRect();
  const mid = box.left + box.width / 2;
  return [...root.querySelectorAll<HTMLElement>("[data-swap-map]:not([data-toggle])")].find((a) => {
    let map: Record<string, string> = {};
    try { map = JSON.parse(a.dataset.swapMap || "{}"); } catch {}
    const r = a.getBoundingClientRect();
    if (!r.width || !map[root.dataset.state || ""]) return false;
    return dir < 0 ? r.left + r.width / 2 < mid : r.left + r.width / 2 > mid;
  }) ?? null;
};

const navOf = (el: HTMLElement) => {
  const slides = slidesOf(el);
  const at = slides.indexOf(el);
  return { prev: at > 0, next: at >= 0 && at < slides.length - 1 };
};

/**
 * Run something with a carousel in another state and with its transitions off. Unless `keep`, the state is put back
 * before the browser draws, so nothing of it is seen
 */
const inState = <T,>(root: HTMLElement | null, state: string | undefined, run: () => T, keep = false): T => {
  if (!root) return run();
  const was = root.dataset.state, instant = root.hasAttribute("data-instant");
  root.setAttribute("data-instant", "");
  if (state !== undefined) root.dataset.state = state;
  const out = run();
  if (!keep) root.dataset.state = was;
  void root.offsetWidth; // the styles settle while the transitions are off
  if (!instant) root.removeAttribute("data-instant");
  return out;
};

/** The press of the close mark and the arrows (components/press.ts) */
const CLOSE_AFTER_MS = 80;
const { press, afterPress } = makePress({ scale: 0.8, opacity: 0.7 });

/** The back/forward arrow in the enlarged view, drawn like the close mark */
function NavArrow({ dir, shown, narrow, onClick }: { dir: -1 | 1; shown: boolean; narrow: boolean; onClick: () => void }) {
  const place = narrow ? { bottom: 0 } : { top: "50%", transform: "translateY(-50%)" };
  return (
    <div style={{ position: "absolute", ...place, [dir < 0 ? "left" : "right"]: 0, zIndex: 1, boxSizing: "content-box", width: narrow ? 44 : "max(10vh, 10vw)", maxWidth: 56, padding: narrow ? 16 : "min(2vw, 16px)", opacity: shown ? 1 : 0, transition: "opacity 200ms ease-out" }}>
      <button
        type="button"
        aria-label={dir < 0 ? "Previous" : "Next"}
        onClick={afterPress(onClick)}
        {...press}
        className="lightbox-arrow"
        style={{ position: "relative", display: "block", width: "100%", aspectRatio: "1 / 1", borderRadius: "9999px", color: "#fff", cursor: "pointer" }}
      >
        <svg viewBox="0 0 15 15" fill="none" aria-hidden="true" style={{ position: "absolute", left: "20%", top: "20%", width: "60%", height: "60%" }}>
          <path d={dir < 0 ? "M9.5 2L4 7.5L9.5 13" : "M5.5 2L11 7.5L5.5 13"} stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

export default function Lightbox() {
  const [open, setOpen] = useState<Shot | null>(null);
  // neighbouring carousel slides: is there anywhere to page to
  const [nav, setNav] = useState({ prev: false, next: false });
  const [fading, setFading] = useState(false);
  // смена слайда в сторону, как в карусели на странице (Иван, 12.12): старый уезжает, новый въезжает
  // одной лентой: старый и новый слайд стоят рядом и едут вместе, без затухания и наезда
  const [slide, setSlide] = useState({ x: 0, anim: true });
  const [prev, setPrev] = useState<{ shot: Shot; off: number } | null>(null);
  const curShot = useRef<Shot | null>(null);
  const curScale = useRef(1);
  const [shown, setShown] = useState(false);
  const [scale, setScale] = useState(1);
  const [narrow, setNarrow] = useState(false);
  // gesture zoom on top of the fitted size, and the pan of a zoomed block
  const [zoom, setZoom] = useState({ z: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const prevTimer = useRef(0);
  const art = useRef<HTMLDivElement | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ x0: number; y0: number; t0: number; moved: boolean; pinched?: boolean; pinch?: { d0: number; z0: number; mx: number; my: number; px: number; py: number } } | null>(null);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const wasTouch = useRef(false);

  // on the way out on phone and tablet the picture only fades, it does not shrink
  const [fadeOut, setFadeOut] = useState(false);

  // paging inside the view: the state the carousel on the page would be in, and how many presses of its arrow away
  const ahead = useRef<{ state?: string; steps: number; shut: boolean }>({ steps: 0, shut: false });

  const close = useCallback(() => {
    // the carousel on the page goes to the slide the view was left on, at once and with nothing moving
    const { steps } = ahead.current, last = opener.current;
    ahead.current = { steps: 0, shut: true };
    if (last && steps) {
      inState(last.closest<HTMLElement>("[data-state]"), undefined, () => {
        for (let k = Math.abs(steps); k > 0; k--) arrowOf(last, Math.sign(steps))?.click();
      }, true);
    }
    setFadeOut(byFinger());
    opener.current?.dispatchEvent(new Event(LEFT_ON, { bubbles: true }));
    setShown(false);
    window.setTimeout(() => setOpen(null), 200);
    opener.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    mirrorZoom();
    mirrorByPlace();
    // a zoomable block of pictures without descriptions has no name of its own for a screen reader
    const label = document.documentElement.lang === "ru" ? "Увеличить изображение" : "Enlarge image";
    document.querySelectorAll<HTMLElement>("[data-lightbox]").forEach((el) => {
      const named = el.querySelector("img[alt]:not([alt='']), [role=img][aria-label]");
      if (!el.hasAttribute("aria-label") && !el.innerText.trim() && !named) el.setAttribute("aria-label", label);
    });
    const activate = (target: EventTarget | null) => {
      const el = (target as HTMLElement | null)?.closest<HTMLElement>("[data-lightbox]");
      if (!el) return false;
      opener.current = el;
      ahead.current = { steps: 0, shut: false };
      setFadeOut(false);
      setOpen(capture(el));
      setNav(navOf(el));
      setZoom({ z: 1, x: 0, y: 0 });
      return true;
    };
    const onClick = (e: MouseEvent) => {
      activate(e.target);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (!(e.target as HTMLElement | null)?.matches?.("[data-lightbox]")) return;
      if (activate(e.target)) e.preventDefault();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const go = useCallback((dir: -1 | 1) => {
    const el = opener.current;
    if (!el || ahead.current.shut) return;
    // the next slide is taken as it looks in its own state of the carousel; the page itself is not paged
    const root = el.closest<HTMLElement>("[data-state]");
    const next = inState(root, ahead.current.state, () => {
      const slides = slidesOf(el);
      const at = slides.indexOf(el);
      if (at < 0 || !slides[at + dir]) return null;
      // one strip (Pot, design system) stands the other way round: there its opposite arrow leads to this slide
      const way = arrowOf(el, dir) ? dir : -dir;
      const arrow = root && arrowOf(el, way);
      if (arrow) {
        root.dataset.state = JSON.parse(arrow.dataset.swapMap!)[root.dataset.state!];
        ahead.current = { state: root.dataset.state, steps: ahead.current.steps + way, shut: false };
      }
      const to = slidesOf(el)[at + dir] ?? slides[at + dir];
      return { to, shot: capture(to), nav: navOf(to) };
    });
    if (!next) return;
    opener.current = next.to;
    const old = curShot.current;
    const D = (old ? old.width * curScale.current : window.innerWidth * 0.6) + Math.max(64, window.innerWidth * 0.06);
    setZoom({ z: 1, x: 0, y: 0 });
    setOpen(next.shot);
    setNav(next.nav);
    if (old) setPrev({ shot: old, off: -dir * D });
    setSlide({ x: dir * D, anim: false });
    requestAnimationFrame(() => requestAnimationFrame(() => setSlide({ x: 0, anim: true })));
    window.clearTimeout(prevTimer.current);
    prevTimer.current = window.setTimeout(() => setPrev(null), 600);
  }, []);

  // Android: the Back button or gesture closes the view and leaves the reader on the page; without this it
  // took them off the page. The browser's own means for it, nothing is added to the history. Browsers that
  // have none (Safari) go on as before; on a computer Esc comes through here too, close() is safe to call twice
  const isOpen = !!open;
  useEffect(() => {
    if (!isOpen || !byFinger()) return;
    const Watcher = (window as unknown as { CloseWatcher?: new () => { onclose: (() => void) | null; destroy(): void } }).CloseWatcher;
    if (!Watcher) return;
    const watcher = new Watcher();
    watcher.onclose = close;
    return () => watcher.destroy();
  }, [isOpen, close]);

  // the page behind stays still while the view is open (Ivan, 2026-12-11)
  useEffect(() => {
    if (!isOpen) return;
    holdPage(true, "view");
    // sections with a scroll of their own (Ostral, VV, EazyChange) listen on the window: a finger, the wheel and
    // the scroll keys stop here, so nothing pages or lets go behind the view. Its own gestures are pointer events
    const still = (e: Event) => { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); };
    const keys = (e: KeyboardEvent) => {
      if (!["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) return;
      // the space bar still presses the close mark and the arrows
      if (e.key === " " && (e.target as Element | null)?.closest?.("[role=dialog] button")) return;
      still(e);
    };
    const hard = { capture: true, passive: false };
    window.addEventListener("touchmove", still, hard);
    window.addEventListener("wheel", still, hard);
    window.addEventListener("keydown", keys, true);
    return () => {
      window.removeEventListener("touchmove", still, true);
      window.removeEventListener("wheel", still, true);
      window.removeEventListener("keydown", keys, true);
      holdPage(false, "view");
    };
  }, [isOpen]);

  useEffect(() => {
    if (!open) return;
    const fit = () => {
      const arrows = nav.prev || nav.next;
      // room for the paging arrows so they do not sit on the image: at the sides, or below on a narrow screen
      const arrow = Math.min(Math.max(window.innerWidth, window.innerHeight) * 0.1, 56) + 2 * Math.min(window.innerWidth * 0.02, 16);
      // almost the whole screen: 3% margin on each side (the original used 80% of the window)
      const fitWith = (below: boolean) => {
        const room = window.innerWidth - (arrows && !below ? 2 * arrow : 0);
        const tall = window.innerHeight - (arrows && below ? 2 * 72 : 0);
        return Math.min((room * FILL) / open.width, (tall * FILL) / open.height);
      };
      // a row of screens: the arrows go where they leave the screen larger, below it on an upright tablet too
      const thin = opener.current?.closest(STRIP) ? fitWith(true) > fitWith(false) : isNarrow();
      setNarrow(thin);
      const full = fitWith(thin);
      // phone and tablet: the close mark stands in the place of the burger in the top right corner, and the
      // picture keeps clear of it, below it or beside it, whichever leaves it larger
      const side = window.innerWidth < 800 ? 58 : 78;
      const clear = Math.max((window.innerHeight - 2 * 54) / open.height, (window.innerWidth - 2 * side) / open.width);
      setScale(window.innerWidth < 1280 ? Math.min(full, clear) : full);
    };
    fit();
    const raf = requestAnimationFrame(() => setShown(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("resize", fit);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, nav, close, go]);

  /** Pan of a zoomed block, never past its own edges */
  const clampPan = (z: number, x: number, y: number) => {
    if (!open) return { z, x, y };
    const w = open.width * scale * z, h = open.height * scale * z;
    const mx = Math.max(0, (w - window.innerWidth) / 2), my = Math.max(0, (h - window.innerHeight) / 2);
    return { z, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };

  const insideArt = (x: number, y: number) => {
    // the inner block: it carries both the fit and the zoom
    const r = art.current?.firstElementChild?.getBoundingClientRect();
    return Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    wasTouch.current = e.pointerType === "touch";
    if (e.pointerType !== "touch" || (e.target as HTMLElement).closest("button")) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...touches.current.values()];
    if (pts.length === 1) {
      gesture.current = { x0: e.clientX, y0: e.clientY, t0: Date.now(), moved: false };
    } else if (pts.length === 2 && gesture.current) {
      const [a, b] = pts;
      gesture.current.moved = gesture.current.pinched = true;
      gesture.current.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: zoom.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, px: zoom.x, py: zoom.y };
    }
    setDragging(true);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const prev = touches.current.get(e.pointerId);
    const g = gesture.current;
    if (!prev || !g) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...touches.current.values()];
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 8) g.moved = true;
    if (pts.length >= 2 && g.pinch) {
      const [a, b] = pts;
      const p = g.pinch;
      const z = Math.max(1, Math.min(MAX_ZOOM, (p.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / p.d0));
      // the point between the fingers stays under the fingers
      const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const k = z / p.z0;
      setZoom(clampPan(z, mx - cx - (p.mx - cx - p.px) * k, my - cy - (p.my - cy - p.py) * k));
    } else if (pts.length === 1 && zoom.z > 1) {
      setZoom((s) => clampPan(s.z, s.x + e.clientX - prev.x, s.y + e.clientY - prev.y));
    }
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    if (!touches.current.has(e.pointerId)) return;
    touches.current.delete(e.pointerId);
    const g = gesture.current;
    if (touches.current.size) {
      // one finger left after a pinch: from here it pans
      if (g) g.pinch = undefined;
      return;
    }
    setDragging(false);
    gesture.current = null;
    if (!g) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.moved && Date.now() - g.t0 < 300) {
      const tap = lastTap.current;
      const double = Date.now() - tap.t < 300 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30;
      lastTap.current = { t: double ? 0 : Date.now(), x: e.clientX, y: e.clientY };
      if (double && insideArt(e.clientX, e.clientY)) {
        // double tap: zoom 2.5× towards the tapped point, or go back
        const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
        setZoom(zoom.z > 1 ? { z: 1, x: 0, y: 0 } : clampPan(2.5, -(e.clientX - cx) * 1.5, -(e.clientY - cy) * 1.5));
      }
      return;
    }
    // a swipe on an unzoomed block moves to the neighbouring slide; the end of a pinch or a touch the system
    // took over is not a swipe
    if (zoom.z === 1 && !g.pinched && e.type !== "pointercancel" && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  // on a phone a tap on the image itself does not close: it may be the start of a double tap
  const onBackdrop = (e: ReactMouseEvent) => {
    if (wasTouch.current && insideArt(e.clientX, e.clientY)) return;
    close();
  };

  curShot.current = open; curScale.current = scale;
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ position: "fixed", inset: 0, zIndex: 2147483647, display: "flex", alignItems: "center", justifyContent: "center", userSelect: "none", touchAction: "none" }}
    >
      <div
        onClick={onBackdrop}
        style={{ position: "absolute", inset: 0, background: "rgba(0, 0, 0, 0.75)", cursor: "pointer", opacity: shown ? 1 : 0, transition: "opacity 200ms ease-out" }}
      />
      {/* its place and size: globals.css, .lightbox-close-box */}
      <div className="lightbox-close-box" style={{ opacity: shown ? 1 : 0, transition: "opacity 200ms ease-out" }}>
        <button
          type="button"
          aria-label="Close"
          autoFocus
          onClick={afterPress(close, CLOSE_AFTER_MS)}
          {...press}
          className="lightbox-close"
          style={{ position: "relative", display: "block", width: "100%", aspectRatio: "1 / 1", borderRadius: "9999px", cursor: "pointer" }}
        >
          <svg viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <path d="M2 2L13 13M13 2L2 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {nav.prev && <NavArrow dir={-1} shown={shown && zoom.z === 1} narrow={narrow} onClick={() => go(-1)} />}
      {nav.next && <NavArrow dir={1} shown={shown && zoom.z === 1} narrow={narrow} onClick={() => go(1)} />}
      <div style={{ position: "relative", flex: "none", pointerEvents: "none", transform: `translateX(${slide.x}px)`, transition: slide.anim ? "transform 520ms cubic-bezier(0.65, 0, 0.35, 1)" : "none" }}>
      {prev && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", transform: `translateX(${prev.off}px)` }}>
          <div className="figma-page" style={{ position: "relative", flex: "none", width: prev.shot.width, height: prev.shot.height, transform: `scale(${scale})` }} dangerouslySetInnerHTML={{ __html: prev.shot.html }} />
        </div>
      )}
      <div
        ref={art}
        style={{ position: "relative", flex: "none", pointerEvents: "none", transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.z})`, transition: dragging ? "none" : "transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
      >
        <div
          className="figma-page"
          style={{ position: "relative", width: open.width, height: open.height, transform: `scale(${shown || fadeOut ? scale : scale * 0.6})`, opacity: shown && !fading ? 1 : 0, transition: "transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 200ms ease-out" }}
          dangerouslySetInnerHTML={{ __html: open.html }}
        />
      </div>
      </div>
    </div>
  );
}
