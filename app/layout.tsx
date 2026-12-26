import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./figma-fonts.css";
import Analytics from "@/components/Analytics";
import BgRelease from "@/components/BgRelease";
import { DEPLOY_URL } from "@/lib/pages";

// The same Open Sans files the original on Figma Sites serves. The Google Fonts
// build has slightly different letter widths — headings came out 2% narrower,
// which risks a different line break.
const openSans = localFont({
  src: [
    { path: "./fonts/OpenSans-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/OpenSans-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/OpenSans-Bold.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-open-sans",
});

// The light italic appears only in the Eazychange pull quotes, so it is not preloaded
const openSansItalic = localFont({
  src: [{ path: "./fonts/OpenSans-LightItalic.woff2", weight: "300", style: "italic" }],
  display: "swap",
  preload: false,
  variable: "--font-open-sans-italic",
});

// The upright light is only for the copyright line in the footer, so it has its own name: any other
// text asking for weight 300 keeps the look it has now. Cut to digits, Latin and Russian letters
// (tools/ttf-subset.mjs) and not preloaded, the line is at the very bottom
const openSansLight = localFont({
  src: [{ path: "./fonts/OpenSans-Light-footer.woff2", weight: "300", style: "normal" }],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-open-sans-light",
});

export const metadata: Metadata = {
  metadataBase: new URL(DEPLOY_URL),
  title: "IvanGrigorenko",
  description:
    "Иван Григоренко — UX/UI дизайнер. Создаю понятные, эстетичные и продуманные цифровые продукты.",
  icons: {
    icon: [
      { url: "/favicon-dark.png", media: "(prefers-color-scheme: dark)" },
      { url: "/favicon.png", media: "(prefers-color-scheme: light)" },
    ],
  },
  openGraph: {
    title: "IvanGrigorenko",
    description:
      "Иван Григоренко — UX/UI дизайнер. Создаю понятные, эстетичные и продуманные цифровые продукты.",
    images: [{ url: `${DEPLOY_URL}/og.png`, width: 1200, height: 630 }],
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // lang: Russian by default; English pages (the root and every *-en path) switch it
    // before the first paint, and HtmlLang keeps it in step afterwards
    <html lang="ru" className={`${openSans.variable} ${openSansItalic.variable} ${openSansLight.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var p=location.pathname;if(p==="/"||/-en\\/?$/.test(p))document.documentElement.lang="en"})()`,
          }}
        />
        {/* Background pictures below the hero wait for the scripts (globals.css, data-bg-wait).
            Otherwise a case asks for up to 70 pictures at once and on a phone network its scripts,
            which the browser ranks lower, came seconds late. BgRelease takes over as soon as the page
            is alive and loads each section's pictures as the reader comes near; if that never
            happens, 2 s after the load event or 5 s after the start everything is let go. Not at the
            load event itself: on a fast network it comes before BgRelease */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.documentElement,f=function(){d.removeAttribute("data-bg-wait")};d.setAttribute("data-bg-wait","");addEventListener("load",function(){setTimeout(f,2000)});setTimeout(f,5000)})()`,
          }}
        />
      </head>
      <body className={`${openSans.className} antialiased`}>
        {children}
        {/* the year in the footer by the visitor's clock, before the page paints (components/Year.tsx) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var y=String(new Date().getFullYear());document.querySelectorAll("[data-year]").forEach(function(e){if(e.textContent!==y)e.textContent=y})})()`,
          }}
        />
        <BgRelease />
        <Analytics />
      </body>
    </html>
  );
}
