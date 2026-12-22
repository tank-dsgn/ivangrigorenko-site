"use client";

import { useEffect } from "react";

/** The page is alive: the background pictures below the hero may load now (app/layout.tsx) */
export default function BgRelease() {
  useEffect(() => document.documentElement.removeAttribute("data-bg-wait"), []);
  return null;
}
