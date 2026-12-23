"use client";

import Link from "next/link";
import { forgetFrom } from "@/components/MenuToggle";

/** EN / RU on the menu screen: opens the other menu, so the page is no longer one step back (MenuToggle) */
export default function MenuLang({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} onClick={forgetFrom} className="text-muted hover:text-accent ease-figma px-1 py-2 transition-colors duration-200">
      {children}
    </Link>
  );
}
