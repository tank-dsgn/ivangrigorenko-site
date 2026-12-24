import type { NextConfig } from "next";

/**
 * Short URLs for the places where a link is read as text — the hh "About" field,
 * a Telegram bio, a cover letter. ivangrigorenko.com/hh reads cleanly, and
 * Metrica and GA pick the UTM tag up after the redirect. The full list of links
 * is kept outside this repository.
 * The redirect is temporary (307), so search engines do not substitute it for
 * the home page.
 */
const short: Record<string, string> = {
  "/hh": "/home-ru?utm_source=hh&utm_medium=profile",
  "/rabota": "/home-ru?utm_source=rabotaby&utm_medium=profile",
  "/getmatch": "/home-ru?utm_source=getmatch&utm_medium=profile",
  "/tg": "/home-ru?utm_source=telegram&utm_medium=profile",
  "/letter": "/home-ru?utm_source=cover&utm_medium=letter",
  "/letter-en": "/?utm_source=cover&utm_medium=letter",
  "/behance": "/?utm_source=behance&utm_medium=profile",
  "/dribbble": "/?utm_source=dribbble&utm_medium=profile",
  "/linkedin": "/?utm_source=linkedin&utm_medium=profile",
};

/**
 * Browser cache for the files in public/ (SEO, 17.12). Vercel served them with
 * max-age=0, so every visit asked the server again about each of the hundred
 * or so pictures on a case. Now a visit within a day takes them from the
 * browser without asking; after that the old copy still shows at once while
 * the browser checks for a new one in the background (stale-while-revalidate,
 * a month). Not "immutable": the hashed files in /a are sometimes replaced
 * under the same name (the paper-prototypes photo, 11.12), and a replaced file
 * should reach visitors within a day.
 */
const CACHE = "no-cache"; // preview copy only, never publish: one fixed address, files must always be fresh

/**
 * Protection headers for every page (24.12): the browser does not guess file types, other sites get only
 * the address of this one and not the page, camera/microphone/location are off, and nobody can show the
 * site inside their own page. The exception is Yandex Metrica: Webvisor and the click map open the site
 * in a frame, so X-Frame-Options, which knows no exceptions, is left out.
 */
const METRICA = "ru com by kz com.tr".split(" ").map((z) => `https://*.yandex.${z}`).join(" ") + " https://webvisor.com https://*.webvisor.com";
const PROTECT = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: `frame-ancestors 'self' ${METRICA}` },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: PROTECT },
      {
        source: "/:dir(a|m|images|icons|proto|video|cv|cursor|fonts|og)/:path*",
        headers: [{ key: "Cache-Control", value: CACHE }],
      },
      { source: "/:file(og\\.png|favicon\\.png)", headers: [{ key: "Cache-Control", value: CACHE }] },
    ];
  },
  async redirects() {
    return Object.entries(short).map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};

export default nextConfig;
