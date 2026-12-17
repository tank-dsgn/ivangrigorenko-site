"use client";

import { useEffect } from "react";
import type { Lang } from "@/lib/site";

/**
 * The page's language on <html> (SEO, 17.12).
 *
 * One root layout serves both languages, so the server writes lang="ru" on
 * every page. A small script in the layout's head puts "en" in place before the
 * page paints (app/layout.tsx); this keeps it right after a move between pages
 * without a reload, such as the EN / RU switch. Two root layouts would make it
 * right in the HTML itself, but every switch of language would then reload the
 * whole page.
 */
export default function HtmlLang({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
