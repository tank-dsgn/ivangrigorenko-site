/**
 * The search-result title and description of each page (SEO, 17.12).
 *
 * Every page used to share the title "IvanGrigorenko" and one English
 * description, the Russian pages too. Now each page has its own, in its own
 * language, so the snippet in Google and Yandex says what the page is and the
 * site is found by name. The descriptions are the pages' own Overview text,
 * shortened to about 160 characters: the length a snippet shows.
 *
 * The same pair goes to the link preview (Open Graph, Twitter) through
 * lib/metadata.ts. A page missing here keeps the old shared title.
 */
export type PageSeo = { title: string; description: string };

const RU_CASE = "кейс Ивана Григоренко";
const EN_CASE = "Ivan Grigorenko Case Study";

export const seo: Record<string, PageSeo> = {
  "/home-ru": {
    title: "Иван Григоренко — UX/UI дизайнер, портфолио",
    description:
      "Иван Григоренко, UX/UI дизайнер. Проектирую веб, десктоп и мобильные интерфейсы. Дизайн-системы, токены, Design QA, кликабельные прототипы в коде.",
  },
  "/": {
    title: "Ivan Grigorenko — UX/UI Designer Portfolio",
    description:
      "Ivan Grigorenko, UX/UI designer. I design web, desktop and mobile interfaces. Design systems, tokens, Design QA, clickable prototypes in code.",
  },
  "/about-ru": {
    title: "Обо мне — Иван Григоренко, UX/UI дизайнер",
    description:
      "Иван Григоренко, UX/UI дизайнер. Веб, десктоп и мобильные интерфейсы, дизайн-системы, прототипы в коде. Fintech, Crypto, E-commerce, B2B SaaS, B2C, EdTech.",
  },
  "/about-en": {
    title: "About — Ivan Grigorenko, UX/UI Designer",
    description:
      "Ivan Grigorenko, UX/UI designer. Web, desktop and mobile interfaces, design systems, prototypes in code. Fintech, Crypto, E-commerce, B2B SaaS, B2C, EdTech.",
  },
  "/autotor-ru": {
    title: `Autotor.pl: платные функции — ${RU_CASE}`,
    description:
      "Autotor.pl, польская платформа продажи автомобилей. Новый раздел платных функций для продвижения объявлений: анализ конкурентов, бизнес-логика, сценарии оплаты.",
  },
  "/autotor-en": {
    title: `Autotor.pl: Paid Features — ${EN_CASE}`,
    description:
      "Autotor.pl, a Polish car marketplace. A new paid features section to help users promote listings: competitor analysis, business logic and payment flows.",
  },
  "/eazychange-ru": {
    title: `Eazychange: платформа криптообмена — ${RU_CASE}`,
    description:
      "Быстрая, прозрачная и понятная платформа криптообмена, простая даже для новичков. Исследование, персоны, дизайн-система, логотип и ребрендинг.",
  },
  "/eazychange-en": {
    title: `Eazychange: Crypto Exchange — ${EN_CASE}`,
    description:
      "A fast, transparent and intuitive crypto exchange platform, easy even for beginners. Research, personas, design system, logo and rebranding.",
  },
  "/pot-ru": {
    title: `Pot: мобильное приложение iOS — ${RU_CASE}`,
    description:
      "Приложение для iOS: распознаёт растения по камере, следит за их состоянием и даёт советы по уходу. Персоны, сценарии, дизайн-система, прототипы, AI-помощник.",
  },
  "/pot-en": {
    title: `Pot: iOS Mobile App — ${EN_CASE}`,
    description:
      "An iOS app that identifies plants with the camera, monitors their condition and gives care tips. Personas, scenarios, design system, prototypes, AI assistant.",
  },
  "/ostral-ru": {
    title: `Ostral: веб-платформа инспекций — ${RU_CASE}`,
    description:
      "Веб-платформа для управления инспекциями и контроля рисков на нефтеперерабатывающих объектах. Тысячи дефектов на карте, аналитика рисков, сложные таблицы.",
  },
  "/ostral-en": {
    title: `Ostral: Inspection Web Platform — ${EN_CASE}`,
    description:
      "A web platform for inspection programs and risk monitoring at oil refining facilities. Thousands of geolocated findings, risk analytics, complex tables.",
  },
  "/vv-ru": {
    title: `VV Foundations: дизайн-система — ${RU_CASE}`,
    description:
      "Внутренняя дизайн-система студии: примитивы, семантические токены, компоненты и библиотека иконок. Единая основа интерфейсов в разных продуктах.",
  },
  "/vv-en": {
    title: `VV Foundations: Design System — ${EN_CASE}`,
    description:
      "An internal studio design system: primitives, semantic tokens, components and an icon library. A shared foundation for interfaces across products.",
  },
  "/mikulich-ru": {
    title: `Логотип для хирурга Дмитрия Микулича — ${RU_CASE}`,
    description:
      "Фирменный знак для хирурга Дмитрия Микулича, эксперта в реконструктивной и эстетической пластике. Опрос аудитории, визуальные метафоры, эскизы, финальная концепция.",
  },
  "/mikulich-en": {
    title: `Logo for Surgeon Dzmitry Mikulich — ${EN_CASE}`,
    description:
      "A brand mark for surgeon Dzmitry Mikulich, an expert in reconstructive and aesthetic surgery. Audience research, visual metaphors, sketches, final concept.",
  },
};
