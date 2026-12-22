import type { Metadata } from "next";
import { DEPLOY_URL, SITE_URL, findPage } from "@/lib/pages";
import { seo } from "@/lib/seo";

/**
 * The social image is shared across the site, exactly as
 * in the original, where they are set once in the settings.
 */
export const SITE_NAME = "IvanGrigorenko";
export const SITE_DESCRIPTION =
  "Ivan Grigorenko, UX/UI designer. I design web, desktop and mobile interfaces. Design systems, tokens, Design QA, clickable prototypes in code.";

/**
 * Page metadata: the canonical URL and the link to the other language.
 * The title is the project name; everything else is shared.
 */
/** Link-preview image, the same as the original: 1200×630 */
const OG_IMAGE = { url: `${DEPLOY_URL}/og.png`, width: 1200, height: 630, alt: SITE_NAME };

/** The cases have their own (22.12): the cover of the home page card, cut to 1200×630 (public/og) */
const OG_CASES = ["eazychange", "autotor", "pot", "ostral", "vv", "mikulich"];
export function ogImage(path: string, alt = SITE_NAME) {
  const slug = path.slice(1).replace(/-(ru|en)$/, "");
  return OG_CASES.includes(slug) ? { ...OG_IMAGE, url: `${DEPLOY_URL}/og/${slug}.jpg`, alt } : OG_IMAGE;
}

export function pageMetadata({ path, title }: { path: string; title?: string }): Metadata {
  const page = findPage(path);
  const url = `${SITE_URL}${path}`;
  // the page's own title and description in its language (lib/seo.ts); the old shared pair otherwise
  const own = seo[path];
  const fullTitle = own?.title ?? (title ? `${SITE_NAME} — ${title}` : SITE_NAME);
  const description = own?.description ?? SITE_DESCRIPTION;

  const languages = page
    ? {
        ru: `${SITE_URL}${page.lang === "ru" ? page.path : page.counterpart}`,
        en: `${SITE_URL}${page.lang === "en" ? page.path : page.counterpart}`,
        // a reader of any other language gets the English page
        "x-default": `${SITE_URL}${page.lang === "en" ? page.path : page.counterpart}`,
      }
    : undefined;

  return {
    title: fullTitle,
    description,
    alternates: { canonical: url, languages },
    robots: page?.indexable === false ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      images: [ogImage(path, fullTitle)],
      type: "website",
      locale: page?.lang === "en" ? "en_US" : "ru_RU",
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage(path, fullTitle)],
    },
  };
}
