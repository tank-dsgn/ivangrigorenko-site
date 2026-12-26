"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * The current year by the visitor's clock, for the copyright line.
 *
 * The pages are built once and served as they are, so a year taken at build
 * time would stay until the next release. A small script at the end of <body>
 * (app/layout.tsx) puts the right year in before the page paints; this keeps it
 * right after a move between pages without a reload. `built` is the year in the
 * ready HTML: the first render has to match it.
 */
export default function Year({ built }: { built: number }) {
  const year = useSyncExternalStore(
    never,
    () => new Date().getFullYear(),
    () => built,
  );
  return (
    <span data-year suppressHydrationWarning>
      {year}
    </span>
  );
}
