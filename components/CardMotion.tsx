"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { isCase, motionOk, openFromCard, rememberHomeY } from "@/lib/caseMotion";
import { phoneOnly } from "@/components/CardTrailer";

/**
 * The home page project card comes alive (desktop 10.12; phone and tablet 17.12), after lusion.co
 * (2026-12-10, Ivan's request; on localhost only until he says so).
 *
 * - The card comes into view: the line of tags types itself out, with a few
 *   random characters running at its front edge; the description fades up.
 *   The title stands still: its letter roll (after lusion.co) was taken off at
 *   Ivan's word, 10.12 — the last version is in scratchpad/lusion/bak/CardMotion.v4.tsx. Scroll the card out of the window and back — it plays
 *   again. (The clip plays once at the same time: CardTrailer, scrollPlay.)
 * - Click: the case opens out of the card's picture (lib/caseMotion); browser
 *   Back folds it back in (CaseHistoryMotion).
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
    // every size of the card, on a phone and a tablet too (17.12); the card the page does
    // not show (the other sizes) never crosses the screen, so it never plays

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


    // saving data, the poster stands without the clip (CardTrailer): it settles instead,
    // a slight zoom out, together with the text
    const poster = phoneOnly() ? card.querySelector<HTMLElement>("[data-card-window] img") : null;
    let settle: Animation | null = null;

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
      settle?.cancel();
      settle = poster?.animate([{ scale: "1.05" }, { scale: "1" }], { duration: 1200, easing: "cubic-bezier(.22,1,.36,1)" }) ?? null;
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
      if (!motionOk() || !isCase(href)) return;   // old browsers, or a case without the flight yet: the link just opens it
      ev.preventDefault();
      rememberHomeY();   // Back returns here (CaseHistoryMotion)
      const from = location.pathname;
      // the case is shown as soon as it is in place: no waiting for its pictures
      openFromCard(win, () =>
        new Promise<void>((res) => {
          router.push(href);
          const t0 = performance.now();
          const check = () => (location.pathname === from && performance.now() - t0 < 5000 ? void setTimeout(check, 4) : res());
          check();
        }),
      );
    };
    // the case is fetched as soon as the pointer is on the card, so the click answers at once
    const warm = () => router.prefetch(href);
    card.addEventListener("pointerenter", warm, { once: true });
    card.addEventListener("click", onClick);

    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
      settle?.cancel();
      card.removeEventListener("click", onClick);
      card.removeEventListener("pointerenter", warm);
      tags.textContent = tagsText; tags.style.position = ""; tags.removeAttribute("aria-label");
      Object.assign(desc.style, { opacity: "", transform: "", transition: "" });
    };
  }, [href, router]);

  return <span ref={ref} hidden />;
}
