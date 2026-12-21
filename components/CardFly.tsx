"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { isCase, motionOk, openFromCard } from "@/lib/caseMotion";

/**
 * A card in "See also" at the end of a case opens the next case with the same flight
 * into the picture as a card on the projects page (lib/caseMotion, CardMotion).
 * Ivan, 12.12; phone and tablet cards too since 21.12 (tap). No reduced motion, and only the
 * cases that have the flight (isCase); otherwise the link simply opens the case.
 */
export default function CardFly({ href }: { href: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const router = useRouter();

  useEffect(() => {
    const card = ref.current?.closest("a");
    const win = card?.querySelector<HTMLElement>("[data-fly-window]");
    if (!card || !win) return;
    const onClick = (ev: MouseEvent) => {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if (!motionOk() || !isCase(href)) return;
      ev.preventDefault();
      const from = location.pathname;
      openFromCard(win, () =>
        new Promise<void>((res) => {
          router.push(href);
          const t0 = performance.now();
          const check = () => (location.pathname === from && performance.now() - t0 < 5000 ? void setTimeout(check, 4) : res());
          check();
        }),
      );
    };
    const warm = () => router.prefetch(href);
    card.addEventListener("pointerenter", warm, { once: true });
    card.addEventListener("click", onClick);
    return () => { card.removeEventListener("click", onClick); card.removeEventListener("pointerenter", warm); };
  }, [href, router]);

  return <span ref={ref} hidden />;
}
