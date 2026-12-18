/*
 * EazyChange на телефоне и планшете (< 1280, 17.12): те сцены десктопа, которым на узком
 * экране нужна своя раскладка. Правило Ивана: никакая анимация не держит прокрутку,
 * на тач-экранах прокрутка нативная — поэтому ничего не прилипает и колесо не трогается:
 * сцены либо идут за положением страницы (и отматываются назад сами), либо, дойдя до места,
 * доигрывают сами по времени. Анимируются только transform, opacity, clip-path и цвет текста.
 */

type Ctx = {
  head: number;                       // высота шапки
  onScroll: (() => void)[];
  cleanups: (() => void)[];
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * «Основной поток»: на десктопе — таймлайн с iPhone. Здесь шаги стоят столбиком, как в Figma:
 * шаг загорается, когда поднимается к нижней трети экрана, стрелка к следующему дорисовывается
 * сверху вниз. Целиком по положению страницы: прокрутили вверх — шаги гаснут обратно.
 */
export function mountTouchFlow(box: HTMLElement, ctx: Ctx) {
  const steps = [...box.children].filter((c) => c.tagName !== "SPAN") as HTMLElement[];
  const arrows = [...box.children].filter((c) => c.tagName === "SPAN") as HTMLElement[];
  if (steps.length < 2) return;
  box.querySelectorAll(".ss-text, .ss-head, .ss-media").forEach((e) => e.classList.remove("ss-text", "ss-head", "ss-media"));
  const DIM = 0.28;
  steps.forEach((s) => { s.style.willChange = "opacity, translate"; });
  ctx.cleanups.push(() => {
    steps.forEach((s) => { s.style.opacity = ""; s.style.translate = ""; s.style.willChange = ""; });
    arrows.forEach((a) => { a.style.opacity = ""; a.style.clipPath = ""; });
  });
  const paint = () => {
    const H = innerHeight;
    // линия загорания — 70 % высоты экрана; шаг разгорается за 12 % экрана
    const line = H * 0.7, run = H * 0.12;
    steps.forEach((s) => {
      const r = s.getBoundingClientRect();
      const l = io(clamp((line - (r.top + r.height / 2)) / run + 0.5));
      s.style.opacity = String(DIM + (1 - DIM) * l);
      s.style.translate = `0 ${((1 - l) * 10).toFixed(1)}px`;
    });
    // стрелка: повёрнутый на 90° отрезок — его «длина» идёт вниз; открывается следом за шагом над ней
    arrows.forEach((a) => {
      const r = a.getBoundingClientRect();
      const q = clamp((line + run * 0.5 - r.top) / (run * 0.8));
      a.style.opacity = String(DIM + (1 - DIM) * q);
      a.style.clipPath = q < 1 ? `inset(-8px ${((1 - q) * 100).toFixed(1)}% -8px 0)` : "";
    });
  };
  paint();
  ctx.onScroll.push(paint);
}

/**
 * Обложка «Финальные экраны»: на десктопе тёмный фон сжимается в экран ноутбука, пока страница
 * стоит. Здесь ноутбук с надписью — одна картинка; тёмный фон (тот же, что на десктопе) лежит под
 * ней и, когда ноутбук доходит до середины экрана, сам стягивается в крышку (0,9 с), текст темнеет.
 * Прокрутили обратно выше — разворачивается назад. Прокрутку не держит.
 */
export function mountTouchCover(cover: HTMLElement, ctx: Ctx) {
  const lap = [...cover.querySelectorAll<HTMLElement>("div")].find((d) => d.style.aspectRatio && d.style.backgroundImage.includes("url("));
  const texts = [...cover.querySelectorAll<HTMLElement>("p, h1, h2, h3")];
  if (!lap || !texts.length) return;
  texts.forEach((p) => p.classList.remove("ss-text", "ss-head"));
  lap.classList.remove("ss-media");
  // крышка ноутбука внутри картинки 1399×836 (доли), без подставки
  const LID = { l: 138 / 1399, r: 1258 / 1399, t: 2 / 836, b: 780 / 836 };
  const prevPos = cover.style.position;
  if (getComputedStyle(cover).position === "static") cover.style.position = "relative";
  const dark = document.createElement("div");
  Object.assign(dark.style, {
    position: "absolute", inset: "0", pointerEvents: "none", zIndex: "0",
    background: "linear-gradient(rgba(4,6,26,.5), rgba(4,6,26,.5)), url(/proto/eazychange/final-cover-bg.webp) center / cover no-repeat #0a0b2c",
  });
  cover.prepend(dark);
  const lifted: HTMLElement[] = [];
  [...cover.children].forEach((c) => {
    const e = c as HTMLElement;
    if (e !== dark && getComputedStyle(e).position === "static") { e.style.position = "relative"; e.style.zIndex = "1"; lifted.push(e); }
  });
  const rgb = (c: string) => (c.match(/[\d.]+/g) || ["0", "0", "0"]).slice(0, 3).map(Number);
  const orig = texts.map((p) => rgb(getComputedStyle(p).color));
  lap.style.transformOrigin = "50% 0%";
  const GROW = 0.08;   // ноутбук крупнее, пока фон тёмный (на десктопе 0,15 — там больше места)
  const paint = (c: number) => {
    lap.style.scale = String(1 + GROW * (1 - c));
    const C = cover.getBoundingClientRect(), I = lap.getBoundingClientRect();
    const L = I.left - C.left + I.width * LID.l, R = C.right - (I.left + I.width * LID.r);
    const T = I.top - C.top + I.height * LID.t, B = C.bottom - (I.top + I.height * LID.b);
    const rad = I.width * 0.022;
    dark.style.clipPath = `inset(${T * c}px ${R * c}px ${B * c}px ${L * c}px round ${rad * c}px)`;
    // строка темнеет, когда верхний край тёмного фона проходит по ней
    texts.forEach((p, i) => {
      const r = p.getBoundingClientRect(), top = r.top - C.top, h = r.height || 1;
      const tc = clamp((T * c - top) / h);
      p.style.color = `rgb(${orig[i].map((v) => Math.round(255 + (v - 255) * tc)).join(",")})`;
    });
  };
  const PLAY = 0.9;
  let cv = 0, want = 0, loop = 0, last = 0;
  const step = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    cv = clamp(cv + Math.sign(want - cv) * dt / PLAY);
    paint(io(cv));
    loop = cv !== want ? requestAnimationFrame(step) : 0;
  };
  const go = (w: number) => {
    want = w;
    if (cv !== want && !loop) { last = performance.now(); loop = requestAnimationFrame(step); }
  };
  // открыли страницу ниже обложки — она уже в обычном виде
  const first = lap.getBoundingClientRect();
  if (first.top + first.height / 2 < innerHeight * 0.55) { cv = want = 1; }
  paint(io(cv));
  ctx.onScroll.push(() => {
    const r = lap.getBoundingClientRect(), H = innerHeight;
    if (r.top + r.height / 2 < H * 0.6) go(1);          // ноутбук дошёл до середины — стягивается
    else if (r.top > H * 0.92) go(0);                   // ушёл за нижний край — к следующему разу тёмный
    else if (!loop) paint(io(cv));                      // ширина окна могла поменяться
  });
  const onResize = () => paint(io(cv));
  addEventListener("resize", onResize);
  ctx.cleanups.push(() => {
    cancelAnimationFrame(loop);
    removeEventListener("resize", onResize);
    dark.remove();
    lifted.forEach((e) => { e.style.position = ""; e.style.zIndex = ""; });
    texts.forEach((p) => { p.style.color = ""; });
    lap.style.scale = ""; lap.style.transformOrigin = "";
    cover.style.position = prevPos;
  });
}
