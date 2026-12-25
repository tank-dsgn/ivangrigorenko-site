"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { makePress } from "@/components/press";

/** Deeper than the close mark, so the answer is seen at once (Ivan, 2026-12-25) */
const { press, waitFor } = makePress({ scale: 0.72, opacity: 0.4 });
/** The next page opens this far into the way back up: opened at once, it would cut the press short */
const LEAVE_AFTER_MS = 130;

/**
 * The logo in the header and on the menu screen. On phone and tablet it sinks under the finger and comes back,
 * also after a quick tap and also where it leads nowhere (the home page at its top).
 * onHere: what the press does on the page the logo leads to.
 */
export default function LogoLink({ href, label, className, logoClassName, onHere }: {
  href: string;
  label: string;
  className: string;
  logoClassName: string;
  onHere?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const router = useRouter();
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onHere?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const wait = waitFor(e, LEAVE_AFTER_MS);
    if (!wait) return;
    e.preventDefault();
    window.setTimeout(() => router.push(href), wait);
  };
  return (
    <Link href={href} data-logo="" aria-label={label} onClick={onClick} {...press} className={className}>
      <Logo className={logoClassName} />
    </Link>
  );
}
