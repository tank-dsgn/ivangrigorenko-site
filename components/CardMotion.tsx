"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { groundFor } from "@/lib/trailers";

/**
 * The home page project card on desktop comes alive, after lusion.co
 * (2026-12-10, Ivan's request; on localhost only until he says so).
 *
 * - The card comes into view: the line of tags types itself out, with a few
 *   random characters running at its front edge; the description fades up.
 *   The title stands still: its letter roll (after lusion.co) was taken off at
 *   Ivan's word, 10.12 — the last version is in scratchpad/lusion/bak/CardMotion.v4.tsx. Scroll the card out of the window and back — it plays
 *   again. (The clip plays once at the same time: CardTrailer, scrollPlay.)
 * - Click: the card's picture grows into the case cover under the header and
 *   the case opens behind it, so the visitor dives into the picture instead of
 *   the page switching at once.
 *
 * The arrow that shows on hover is plain CSS in ProjectCard.
 * Off when the visitor asks for reduced motion.
 */
export default function CardMotion({ href }: { href: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const router = useRouter();

  useEffect(() => {
    const card = ref.current?.closest("a");
    if (!card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const tags = card.querySelector<HTMLElement>("[data-card-tags]");
    const desc = card.querySelector<HTMLElement>("[data-card-desc]");
    if (!tags || !desc) return;

    // ── the text ─────────────────────────────────────────────────────────
    const tagsText = tags.textContent || "";
    tags.setAttribute("aria-label", tagsText);

    // tags: the full line stays as an invisible spacer, the typed one lies over it
    const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    tags.style.position = "relative";
    tags.innerHTML = `<span aria-hidden="true" style="visibility:hidden">${esc(tagsText)}</span><span aria-hidden="true" style="position:absolute;inset:0"></span>`;
    const typed = tags.lastElementChild as HTMLElement;
    const NOISE = "ABCDEFGHKMNPRSTUVXZ#%&*+/<>=?$@_0123456789";


    let raf = 0, playing = false;
    const hide = () => {
      cancelAnimationFrame(raf); raf = 0; playing = false;
      typed.textContent = "";
      Object.assign(desc.style, { opacity: "0", transform: "translateY(10px)", transition: "none" });
    };
    const play = () => {
      hide();
      void desc.offsetWidth;   // let the hidden state land, or the fade would not run
      playing = true;
      const TYPE = 0.032, TAIL = 3;
      const t0 = performance.now();
      Object.assign(desc.style, { transition: "opacity .6s cubic-bezier(.22,1,.36,1) .38s, transform .6s cubic-bezier(.22,1,.36,1) .38s", opacity: "1", transform: "none" });
      const frame = (now: number) => {
        const t = (now - t0) / 1000;
        // tags: n characters typed, a short run of noise at the front
        const n = Math.min(tagsText.length, Math.floor(t / TYPE));
        let s = tagsText.slice(0, n);
        for (let k = n; k < Math.min(tagsText.length, n + TAIL); k++) s += tagsText[k] === " " ? " " : NOISE[(Math.random() * NOISE.length) | 0];
        typed.textContent = s;
        const done = n >= tagsText.length;
        if (done) { raf = 0; playing = false; return; }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };

    // plays when the card crosses the middle of the screen — together with the clip
    // (CardTrailer) — every time, scrolling down or up. Between plays the text simply stands.
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); }, { rootMargin: "-45% 0px -45% 0px" });
    seen.observe(card);

    // ── the click: dive into the picture ─────────────────────────────────
    const win = card.querySelector<HTMLElement>("[data-card-window]");
    const onClick = (ev: MouseEvent) => {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || !win) return;
      ev.preventDefault();
      const r = win.getBoundingClientRect();
      // the frame on screen right now: the clip if it plays, otherwise the poster or the still
      let src = "";
      const video = win.querySelector("video");
      if (video && "on" in video.dataset && video.readyState >= 2) {
        const c = document.createElement("canvas");
        c.width = video.videoWidth; c.height = video.videoHeight;
        try { c.getContext("2d")!.drawImage(video, 0, 0); src = c.toDataURL("image/jpeg", 0.9); } catch { src = ""; }
      }
      if (!src) src = win.querySelector("img")?.currentSrc || "";
      const still = !src ? win.querySelector<HTMLElement>("[style*='background-image']") : null;
      const head = document.querySelector("header");
      const ground = groundFor(href);
      const top = head ? head.getBoundingClientRect().bottom : 0;

      const pic = document.createElement("div");
      Object.assign(pic.style, {
        position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
        overflow: "hidden", borderRadius: "24px 0 0 24px", zIndex: "49", pointerEvents: "none",
        background: still ? getComputedStyle(still).backgroundImage + " center / cover no-repeat" : ground,
        boxShadow: "0 24px 60px -24px rgba(13,18,46,.35)", willChange: "left, top, width, height, transform",
      });
      if (src) {
        const img = document.createElement("img");
        img.src = src; img.alt = "";
        Object.assign(img.style, { width: "100%", height: "100%", objectFit: "cover", display: "block" });
        pic.appendChild(img);
      }
      // on the way the picture turns into the cover's ground — no second logo, no white
      const wash = document.createElement("div");
      Object.assign(wash.style, { position: "absolute", inset: "0", background: ground, opacity: "0" });
      pic.appendChild(wash);
      document.body.append(pic);
      card.style.visibility = "hidden";

      // the flight: lifts off, tilts a touch in the air, lands square on the cover
      const DUR = 950, EASE = "cubic-bezier(.65,0,.2,1)";
      const flat = "perspective(1600px) rotateX(0deg) rotateY(0deg)";
      const grow = pic.animate(
        [
          { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: "24px 0 0 24px", transform: flat },
          { offset: 0.5, transform: "perspective(1600px) rotateX(4deg) rotateY(-5deg)" },
          { left: "0px", top: `${top}px`, width: `${innerWidth}px`, height: `${innerHeight - top}px`, borderRadius: "0px", transform: flat, boxShadow: "0 0 0 0 rgba(13,18,46,0)" },
        ],
        { duration: DUR, easing: EASE, fill: "forwards" },
      );
      wash.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.9 }, { opacity: 1 }], { duration: DUR, easing: "ease-in-out", fill: "forwards" });
      const from = location.pathname;
      router.push(href);
      // the case is open under the ground — the ground lifts off its cover
      const arrived = new Promise<void>((res) => {
        const t0 = performance.now();
        const check = () => (location.pathname !== from || performance.now() - t0 > 4000 ? res() : setTimeout(check, 30));
        check();
      });
      Promise.all([grow.finished, arrived]).then(() => {
        setTimeout(() => {
          const fade = pic.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: "ease-out", fill: "forwards" });
          fade.finished.then(() => pic.remove());
        }, 150);
      });
    };
    card.addEventListener("click", onClick);

    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
      card.removeEventListener("click", onClick);
      tags.textContent = tagsText; tags.style.position = ""; tags.removeAttribute("aria-label");
      Object.assign(desc.style, { opacity: "", transform: "", transition: "" });
      card.style.visibility = "";
    };
  }, [href, router]);

  return <span ref={ref} hidden />;
}
