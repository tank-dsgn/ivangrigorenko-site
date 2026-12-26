export type Lang = "ru" | "en";

import assetMap from "@/lib/asset-map.json";

/**
 * Assets from the original site live in /public/a under their Figma Sites hash.
 * Heavy PNGs were converted to WebP; a map holds the substitution, so the code
 * keeps the original name from the export everywhere.
 */
export const asset = (hash: string) =>
  `/a/${(assetMap as Record<string, string>)[hash] ?? hash}`;

export const EMAIL = "Ivan.Grigorenko.dsgn@gmail.com";

export const mailtoHref = (lang: Lang) =>
  "mailto:ivan.grigorenko.dsgn@gmail.com" +
  "?subject=Let's%20Work%20Together" +
  "&body=Hi%20Ivan,%0A%0AI%20just%20checked%20your%20portfolio%20and%20really%20liked%20your%20work." +
  "%0AI'm%20interested%20in%20collaborating%20with%20you.%0A%0ARegards,%0A[Your%20Name]";

/**
 * The contact icons share one style: a filled 32px circle with the mark knocked
 * out. The original mixed them up — the Behance wordmark, LinkedIn's square,
 * Dribbble's outlined ball — and they were brought into line on 2026-10-05 at
 * Ivan's request. The marks come from the original icons; files are in
 * public/icons.
 */
export const socials = [
  { name: "Behance", href: "https://www.behance.net/ivangrigorenko", icon: "/icons/behance.svg", w: 32, h: 32 },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/ivan-grigorenko-1382b0156/", icon: "/icons/linkedin.svg", w: 32, h: 32 },
  { name: "Dribbble", href: "https://dribbble.com/ivangrigorenko", icon: "/icons/dribbble.svg", w: 32, h: 32 },
  { name: "GitHub", href: "https://github.com/tank-dsgn", icon: "/icons/github.svg", w: 32, h: 32 },
  { name: "Telegram", href: "https://t.me/ivan_grigorenko", icon: "/icons/telegram.svg", w: 32, h: 32 },
];

/** Home is /home-ru in Russian and the site root in English */
export const homeHref = (lang: Lang) => (lang === "ru" ? "/home-ru" : "/");
export const aboutHref = (lang: Lang) => (lang === "ru" ? "/about-ru" : "/about-en");

export const t = {
  ru: {
    nav: { work: "Проекты", about: "Обо мне" },
    footer: {
      title: "Свяжитесь со мной",
      subtitle: "Открыт к новым проектам и сотрудничеству",
      copyright: "© 2026 Иван Григоренко. Все права защищены",
    },
    menuOpen: "Открыть меню",
    menuClose: "Закрыть меню",
    toHome: "На главную",
  },
  en: {
    nav: { work: "Work", about: "About" },
    footer: {
      title: "Let’s connect",
      subtitle: "Open to new projects and collaborations",
      copyright: "© 2026 Ivan Grigorenko. All rights reserved",
    },
    menuOpen: "Open menu",
    menuClose: "Close menu",
    toHome: "Go to homepage",
  },
} as const;
