"use client";

/*
 * Кейс Dr. Mikulich, десктоп (от 1280), не при prefers-reduced-motion. Иван, 12.12.2026.
 * Работает поверх сгенерированной разметки (generated/mikulich-*): ничего в ней не
 * переставляет, только навешивает стили, слои и canvas. Движение — из трейлера карточки
 * (Animation/mikulich/02-trailer/mik-trailer.html).
 *
 *  1. Герой — на прибытии (после полёта из карточки), один раз: подпись поднимается из
 *     маски; камера ныряет в просвет-силуэт между D и M (×24 за 1,3 с, как в трейлере),
 *     в просвете оживает операционная (ролик Seedance), ролик отыгрывает, камера
 *     отъезжает обратно — герой остаётся в исходном виде.
 *  2. Метафоры, Эскизы, Финальная концепция — «липкие сцены», как Final screens в
 *     EazyChange и сцены VV: секция встаёт под шапкой, страница едет дальше по её
 *     «комнате», и сколько проехал — столько сыграла сцена (назад — обратно). Следующая
 *     секция наезжает на вставшую.
 *     - Метафоры: на обеих карточках одновременно прорисовываются белый контур силуэта и
 *       инициалы DM (линия бежит от начала штриха к концу, все штрихи вместе).
 *     - Эскизы: 9 вариантов из трейлера в стиле сайта (серые линии без карточек, сетка 3×3
 *       в порядке трейлера); курсор трейлера без плашек Figma: наводится на девушку с
 *       подписью → круглую эмблему → DM с подписью, наведённый вариант темнеет и
 *       приподнимается; на последнем — клик, остальные гаснут.
 *     - Финальная концепция: построение, как в начале трейлера: сетка, метки 1x / X,
 *       обводка DM, заливка, затем имя и подпись поднимаются из маски.
 *  3. Заключение въезжает справа, как в EazyChange и Autotor.
 * Типографика и «Использование в контексте» — без изменений (Иван, 12.12).
 */
import { useEffect } from "react";
import { LOGO, LOGO_W, SIL_L, SIL_R, WAIST } from "@/lib/mikulich/logo";
import { holdPage, jumpTo } from "@/components/SmoothScroll";

const HEAD = 80;
const P = "/proto/mikulich/";
const VIDEO = "/video/case/mikulich-or.mp4";
const STILL = "/proto/mikulich/hero-frame.webp";   // первый кадр ролика — фон героя до запуска
const STILL_END = "/proto/mikulich/hero-frame-end.webp";   // последний кадр — фон героя после возврата
const REST = 0.8;   // тон поверх фона героя в покое, как в макете

const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smooth = (x: number) => x * x * (3 - 2 * x);
const eOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// трейлер: cubic-bezier(.3, 0, .05, 1) — мягкий старт, быстрый ход, долгое торможение
const curEase = (x: number) => {
  let lo = 0, hi = 1, u = x;
  for (let k = 0; k < 24; k++) { u = (lo + hi) / 2; const bx = 3 * u * (1 - u) ** 2 * 0.3 + 3 * u * u * (1 - u) * 0.05 + u ** 3; if (bx < x) lo = u; else hi = u; }
  return 3 * u * u * (1 - u) + u ** 3;
};

const NAMES: Record<string, string[]> = {
  metafor: ["метафоры", "metaphors"],
  sketch: ["эскизы", "sketches"],
  final: ["финальная концепция", "final concept"],
  conclusion: ["заключение", "conclusion"],
  context: ["использование в контексте", "use in context"],
};

// до запуска сценария подпись героя спрятана, иначе мелькнёт перед появлением из маски.
// Если скрипт не запустится, подпись покажется сама через 4 с
const PRE = `@media (min-width: 1280px) and (prefers-reduced-motion: no-preference) {
  [data-hero-title] { clip-path: inset(0 0 100% 0); animation: mks-title-late 0s 4s forwards; }
}
@keyframes mks-title-late { to { clip-path: none; } }`;

/** строка текста поднимается из своей маски: k 0 — спрятана ниже, 1 — на месте */
const maskIn = (el: HTMLElement | null | undefined, k: number) => {
  if (!el) return;
  const e = eOut(k);
  el.style.clipPath = e >= 1 ? "none" : `inset(-20% -5% ${(100 * (1 - e)).toFixed(1)}% -5%)`;
  el.style.translate = e >= 1 ? "" : `0 ${(28 * (1 - e)).toFixed(1)}px`;
};

/** точки контура SVG-пути в единицах логотипа */
const samplePath = (d: string, n: number): [number, number][] => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d); svg.appendChild(p); document.body.appendChild(svg);
  const L = p.getTotalLength(), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const q = p.getPointAtLength((L * i) / n); out.push([q.x, q.y]); }
  svg.remove();
  return out;
};

/** линия, которая «рисуется»: PNG, где R — когда пиксель появляется (0…254), A — прозрачность линии */
type Stroke = { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; idx: Uint32Array; t: Float32Array; a: Uint8Array; last: number };
const loadStroke = (src: string): Promise<Stroke | null> =>
  new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      if (!ctx) return res(null);
      ctx.drawImage(im, 0, 0);
      const src = ctx.getImageData(0, 0, cv.width, cv.height).data;
      const idx: number[] = [], t: number[] = [], a: number[] = [];
      for (let i = 0; i < src.length; i += 4) if (src[i + 3] > 0 && src[i] < 255) { idx.push(i); t.push(src[i] / 254); a.push(src[i + 3]); }
      const img = ctx.createImageData(cv.width, cv.height);
      for (const i of idx) { img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = 0; }
      ctx.putImageData(img, 0, 0);
      res({ cv, ctx, img, idx: Uint32Array.from(idx), t: Float32Array.from(t), a: Uint8Array.from(a), last: -1 });
    };
    im.onerror = () => res(null);
    im.src = src;
  });
/** k 0…1 — сколько линии нарисовано; F — мягкость кончика */
const paintStroke = (s: Stroke, k: number, F = 0.05) => {
  if (Math.abs(k - s.last) < 1e-4) return;
  s.last = k;
  const h = k * (1 + F), d = s.img.data;
  for (let j = 0; j < s.idx.length; j++) d[s.idx[j] + 3] = s.a[j] * cl((h - s.t[j]) / F);
  s.ctx.putImageData(s.img, 0, 0);
};

/** ролик визитки с кнопкой Play перед визитками; d — десктоп, t — планшет, m — телефон */
const mountPlayer = (ctx: HTMLElement, mode: "d" | "t" | "m"): (() => void) => {
  const D = mode === "d", M = mode === "m";
  const cardsLabel = [...ctx.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => getComputedStyle(p).textTransform === "uppercase");
  const cardsGroup = cardsLabel?.parentElement;
  if (!cardsLabel || !cardsGroup) return () => {};
  const ru = location.pathname.endsWith("-ru");
  const ASPECT = 2192 / 1600;
  const group = document.createElement("div");
  Object.assign(group.style, { alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "12px" });
  const box = document.createElement("div");
  Object.assign(box.style, { position: "relative", alignSelf: "stretch", aspectRatio: String(ASPECT), borderRadius: D ? "24px" : M ? "12px" : "16px", overflow: "hidden", background: "#0a1a1f" });
  const video = document.createElement("video");
  Object.assign(video, { muted: true, playsInline: true, preload: "none", poster: P + "cards-poster.webp" });
  video.setAttribute("aria-label", ru ? "Ролик: визитка Dr. Mikulich" : "Clip: Dr. Mikulich business card");
  Object.assign(video.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", display: "block", cursor: "pointer" });
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", ru ? "Смотреть ролик" : "Play the clip");
  btn.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.14v13.72a1 1 0 0 0 1.53.85l10.8-6.86a1 1 0 0 0 0-1.7L9.03 4.29A1 1 0 0 0 7.5 5.14z" fill="currentColor"/></svg>';
  // Иван, 20.12: на телефоне, планшете и любом тач-экране наведения нет — Play сразу как в ховере
  // десктопа: индиго и индиговая тень
  const HOT = { color: "var(--color-accent, #4f46e5)", boxShadow: "0 16px 44px -8px rgba(79,70,229,.5)" };
  const CALM = { color: "var(--color-muted, #64748b)", boxShadow: "0 14px 40px -10px rgba(13,18,46,.45)" };
  const rest = !D || matchMedia("(hover: none)").matches ? HOT : CALM;
  Object.assign(btn.style, {
    position: "absolute", left: "50%", top: "50%", translate: "-50% -50%", width: M ? "56px" : "72px", height: M ? "56px" : "72px", borderRadius: "50%",
    display: "flex", alignItems: "center", justifyContent: "center", padding: "0", cursor: "pointer", zIndex: "2",
    background: "rgba(255,255,255,.92)", border: "none",
    ...rest, backdropFilter: "blur(6px)", transition: "opacity .3s, scale .25s, box-shadow .25s, color .2s",
  });
  btn.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") Object.assign(btn.style, HOT, { scale: "1.08" }); });
  btn.addEventListener("pointerleave", () => Object.assign(btn.style, rest, { scale: "1" }));
  const showBtn = (on: boolean) => { btn.style.opacity = on ? "1" : "0"; btn.style.pointerEvents = on ? "auto" : "none"; btn.tabIndex = on ? 0 : -1; };
  const start = () => {
    if (!video.src) video.src = "/video/case/mikulich-cards.mp4";
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => showBtn(true));
    showBtn(false);
  };
  let back = 0;
  btn.addEventListener("click", start);
  video.addEventListener("click", () => { if (video.paused) start(); else video.pause(); });
  video.addEventListener("pause", () => { if (!video.ended) showBtn(true); });
  // конец (Иван, 16.12): ролик обрезан на круглом знаке, без тёмного хвоста — сразу кадр покоя с Play
  video.addEventListener("ended", () => { back = window.setTimeout(() => { video.load(); showBtn(true); }, 0); });
  video.addEventListener("play", () => clearTimeout(back));
  const nearBy = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { video.preload = "auto"; if (!video.src) video.src = "/video/case/mikulich-cards.mp4"; nearBy.disconnect(); }
  }, { rootMargin: "100% 0px" });
  nearBy.observe(box);
  // Иван, 16.12: светлый финал ролика сливался со страницей — тонкая рамка цвета проекта поверх видео
  const frame = document.createElement("div");
  Object.assign(frame.style, { position: "absolute", inset: "0", borderRadius: "inherit", border: "1px solid rgba(120, 147, 168, .45)", pointerEvents: "none", zIndex: "1" });
  Object.assign(box.style, { boxShadow: "0 12px 32px -12px rgba(120, 147, 168, .35)" });
  box.append(video, frame, btn);
  group.append(box);   // Иван, 15.12: подпись над роликом не нужна
  // телефон и планшет: ролик целиком помещается в окно (под шапкой 56 px)
  if (!D) Object.assign(box.style, { width: "100%", maxWidth: `calc((100svh - 120px) * ${ASPECT.toFixed(4)})`, alignSelf: "center" });
  cardsGroup.before(group);
  return () => { nearBy.disconnect(); clearTimeout(back); video.pause(); video.removeAttribute("src"); group.remove(); };
};

export default function MikulichStory() {
  // Иван, 20.12: плеер работает и на телефоне с планшетом; остальные сцены ниже 1280 пока не играют
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let off = () => {};
    const build = () => {
      off(); off = () => {};
      if (innerWidth >= 1280) return;
      const ctx = [...document.querySelectorAll<HTMLElement>(".figma-page")].find((e) => e.offsetParent && NAMES.context.some((n) => e.innerText.trim().toLowerCase().startsWith(n)));
      if (ctx) off = mountPlayer(ctx, innerWidth >= 800 ? "t" : "m");
    };
    build();
    const qs = [matchMedia("(min-width: 800px)"), matchMedia("(min-width: 1280px)")];
    qs.forEach((q) => q.addEventListener("change", build));
    return () => { qs.forEach((q) => q.removeEventListener("change", build)); off(); };
  }, []);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (innerWidth < 1280) return;
    const cleanups: (() => void)[] = [];
    let dead = false;
    cleanups.push(() => { dead = true; });

    const sections = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((e) => e.offsetParent);
    const find = (key: string) => sections.find((s) => { const t = (s.innerText || "").trim().toLowerCase(); return NAMES[key].some((n) => t.startsWith(n)); });
    const vh = () => innerHeight;
    const restore: [HTMLElement, string][] = [];
    const setStyle = (el: HTMLElement, css: Partial<CSSStyleDeclaration>) => { restore.push([el, el.getAttribute("style") || ""]); Object.assign(el.style, css); };
    cleanups.push(() => restore.reverse().forEach(([el, s]) => el.setAttribute("style", s)));
    const added = <T extends Element>(el: T) => { cleanups.push(() => el.remove()); return el; };
    const pageBg = (e: HTMLElement) => {
      const r = e.firstElementChild as HTMLElement | null; const c = r ? getComputedStyle(r).backgroundColor : "";
      return c && c !== "rgba(0, 0, 0, 0)" ? c : "#fff";
    };
    const hero = sections[0];
    if (!hero) return;

    // ── общий цикл ───────────────────────────────────────────────────────
    const onFrame: (() => void)[] = [];
    let raf = 0;
    const tick = () => { raf = 0; onFrame.forEach((f) => f()); };
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick, { passive: true });
    cleanups.push(() => { removeEventListener("scroll", kick); removeEventListener("resize", kick); cancelAnimationFrame(raf); });

    // секции после героя едут поверх тех, что встали
    const mainEl = hero.parentElement!;
    setStyle(mainEl, { overflowX: "clip" });   // уехавшая за край полоса не даёт горизонтальной прокрутки
    sections.forEach((s, i) => { if (i) setStyle(s, { position: "relative", zIndex: String(i + 1), background: pageBg(s) }); });

    // ── 1. Герой ─────────────────────────────────────────────────────────
    {
      const root = hero.firstElementChild as HTMLElement | null;
      const logo = hero.querySelector<HTMLElement>("[data-hero-logo]");
      const title = hero.querySelector<HTMLElement>("[data-hero-title]");
      const photo = root?.firstElementChild as HTMLElement | null;
      if (root && logo && photo) {
        const win = document.createElement("div");   // окно в операционную: сначала по форме просвета, потом на весь кадр
        Object.assign(win.style, { position: "absolute", inset: "0", opacity: "0", pointerEvents: "none", overflow: "hidden" });
        const video = document.createElement("video");
        Object.assign(video, { muted: true, playsInline: true, preload: "auto" });
        video.setAttribute("aria-hidden", "true");
        Object.assign(video.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
        video.src = VIDEO;
        video.poster = STILL;
        const tone = document.createElement("div");
        Object.assign(tone.style, { position: "absolute", inset: "0", background: "rgb(24, 41, 52)", opacity: String(REST) });
        win.append(video, tone);
        photo.after(added(win));
        // Иван, 15.12: фото героя было другим кадром и другим кадрированием — на старте ролика
        // и на возврате всё прыгало. Теперь фон героя — первый кадр ролика, вписанный так же
        // (cover на весь блок), а ролик туда-обратно кончается этим же кадром
        const still = photo.firstElementChild as HTMLElement | null;
        if (still) setStyle(still, { left: "0", right: "0", top: "0", bottom: "0", transform: "none", aspectRatio: "auto", backgroundImage: `url(${STILL})`, backgroundSize: "cover", backgroundPosition: "center" });

        const SIL = [...samplePath(SIL_L, 90), ...samplePath(SIL_R, 90).reverse()];
        // секунды от начала: подпись, наезд в просвет, ролик, отъезд обратно
        // ролик 4 с играет целиком, как в трейлере: лампа, доктор поворачивается и возвращается
        // к работе. Отъезд начинается под его конец, а фон героя к этому времени уже его последний кадр
        const DIVE0 = 0.55, ZD = 1.3, SMAX = 24, BACK0 = DIVE0 + 3.2, ZB = 0.85, FADE = 0.25;   // Иван, 16.12: возврат чуть быстрее (было 1.2 и 0.3)
        const END = BACK0 + ZB + FADE;
        let t0 = 0, loop = 0, started = false, ended = false;
        new Image().src = STILL_END;
        const geo = () => {
          const k = logo.offsetWidth / LOGO_W, L = logo.offsetLeft, T = logo.offsetTop;
          return { k, L, T, wx: L + WAIST[0] * k, wy: T + WAIST[1] * k };
        };
        const at = (s: number) => {
          const { k, L, T, wx, wy } = geo();
          logo.style.transformOrigin = `${WAIST[0] * k}px ${WAIST[1] * k}px`;
          logo.style.scale = s === 1 ? "" : String(s);
          win.style.clipPath = "polygon(" + SIL.map(([x, y]) => `${(wx + (L + x * k - wx) * s).toFixed(1)}px ${(wy + (T + y * k - wy) * s).toFixed(1)}px`).join(",") + ")";
        };
        const frame = (now: number) => {
          const t = (now - t0) / 1000;
          maskIn(title, t / 0.7);
          if (t >= DIVE0 - 0.05 && video.paused && !video.ended && t < BACK0) { video.currentTime = Math.max(0, t - DIVE0); video.play().catch(() => {}); }
          if (t < DIVE0) { at(1); win.style.opacity = "0"; }
          else if (t < BACK0) {
            const p = cl((t - DIVE0) / ZD), s = Math.pow(SMAX, smooth(p));   // наезд с одинаковой «скоростью приближения»
            // Иван, 15.12: окно по форме просвета обрезалось краем знака сверху и снизу и давало
            // полоски. Теперь операционная оживает на весь кадр, логотип — цельный знак поверх,
            // и камера ныряет в его просвет
            win.style.opacity = String(cl((t - DIVE0) / 0.2));   // тот же кадр и тот же тон — подмена не видна
            tone.style.opacity = String(REST - (REST - 0.12) * smooth(cl((t - DIVE0) / (ZD + 0.4))));   // тон над роликом уходит до 12 %
            if (p < 1) { logo.style.visibility = ""; at(s); }
            else logo.style.visibility = "hidden";
            win.style.clipPath = "none";
          } else {
            if (still && !ended) { ended = true; still.style.backgroundImage = `url(${STILL_END})`; }
            const q = cl((t - BACK0) / ZB), s = Math.pow(SMAX, smooth(1 - q));
            logo.style.visibility = "";
            tone.style.opacity = String(0.12 + (REST - 0.12) * smooth(q));
            // обратно — ролик на весь кадр, логотип цельный поверх него: в просвете тот же фон, что вокруг
            at(s); win.style.clipPath = "none";
            win.style.opacity = String(1 - cl((t - BACK0 - ZB) / FADE));
          }
          if (t < END && !dead) loop = requestAnimationFrame(frame);
          else finish();
        };
        const finish = () => {
          cancelAnimationFrame(loop);
          video.pause();
          win.style.opacity = "0"; win.style.clipPath = ""; tone.style.opacity = String(REST);
          logo.style.scale = ""; logo.style.transformOrigin = ""; logo.style.visibility = "";
          maskIn(title, 1);
        };
        cleanups.push(() => { cancelAnimationFrame(loop); video.pause(); video.removeAttribute("src"); logo.style.scale = ""; logo.style.transformOrigin = ""; logo.style.visibility = ""; if (title) { title.style.clipPath = ""; title.style.translate = ""; } });

        // прибытие: полёт из карточки приземлился и ролик готов (или прошло 1,5 с)
        const landed = () => new Promise<void>((res) => {
          const r = document.documentElement;
          if (!r.classList.contains("card-dive")) return res();
          const mo = new MutationObserver(() => { if (!r.classList.contains("card-dive")) { mo.disconnect(); res(); } });
          mo.observe(r, { attributes: true, attributeFilter: ["class"] });
          cleanups.push(() => mo.disconnect());
        });
        const ready = new Promise<void>((res) => {
          if (video.readyState >= 3) return res();
          video.addEventListener("canplaythrough", () => res(), { once: true });
          setTimeout(res, 1500);
        });
        Promise.all([landed(), ready]).then(() => {
          if (dead || started) return;
          started = true;
          if (scrollY > 40) { maskIn(title, 1); return; }   // открыли ниже героя — сразу исходный вид
          t0 = performance.now();
          loop = requestAnimationFrame(frame);
        });
      } else maskIn(title, 1);
    }

    // ── 2. Липкие сцены ──────────────────────────────────────────────────
    // Секция встаёт под шапкой (sticky); под ней страница едет ещё `screens` экранов; сколько
    // проехал — столько сыграла сцена. Колесо никто не держит, назад отматывается само,
    // клавиши и полоса прокрутки — так же. Следующая секция наезжает поверх вставшей (`over`).
    type Room = { sec: HTMLElement; wrap: HTMLElement; extra: () => number; draw: (p: number) => void; cur: number };
    const rooms: Room[] = [];
    // высокая секция встаёт, когда её низ дошёл до низа окна, но заголовок остаётся виден
    const stickOf = (sec: HTMLElement) => Math.round(cl(vh() - sec.offsetHeight, HEAD - 90, HEAD));
    const pin = (sec: HTMLElement | undefined, screens: number, draw: (p: number) => void, over = 0) => {   // Иван, 15.12: без наезда секций друг на друга
      if (!sec) return null;
      const wrap = document.createElement("div"), next = sections[sections.indexOf(sec) + 1] ?? null;
      sec.before(wrap); wrap.appendChild(sec); wrap.dataset.pin = "1";
      if (sec.style.marginTop) { wrap.style.marginTop = sec.style.marginTop; sec.style.marginTop = ""; }   // наезд предыдущей — на обёртку
      cleanups.push(() => { wrap.before(sec); wrap.remove(); });
      const extra = () => Math.round(vh() * screens), ov = () => Math.round(vh() * over);
      const size = () => {
        sec.style.top = `${stickOf(sec)}px`;
        wrap.style.height = `${sec.offsetHeight + extra() + ov()}px`;
        const nt = next && (next.parentElement?.dataset.pin ? next.parentElement : next);
        if (nt && ov()) nt.style.marginTop = `${-ov()}px`;
      };
      setStyle(sec, { position: "sticky" });
      size();
      const ro = new ResizeObserver(size); ro.observe(sec);
      addEventListener("resize", size);
      cleanups.push(() => { ro.disconnect(); removeEventListener("resize", size); });
      const room: Room = { sec, wrap, extra, draw, cur: -1 };
      rooms.push(room);
      return room;
    };
    onFrame.push(() => {
      for (const r of rooms) {
        const wt = r.wrap.getBoundingClientRect().top, sk = stickOf(r.sec);
        const p = cl((sk - wt) / r.extra());
        const b = r.sec.getBoundingClientRect();
        if (b.bottom < -50 || b.top > vh() + 50) continue;   // за краем экрана — не рисуем
        if (Math.abs(p - r.cur) > 1e-4) { r.cur = p; r.draw(p); }
      }
    });

    // ── 2а. Метафоры: контур силуэта и инициалы прорисовываются одновременно ──
    const met = find("metafor");
    if (met) {
      const cards = [
        { img: met.querySelector<HTMLImageElement>("img[src*='mikulich-silhouette-desktop']"), photo: P + "silhouette-photo.webp", base: P + "silhouette-base.webp", line: P + "silhouette-line.png" },
        { img: met.querySelector<HTMLImageElement>("img[src*='mikulich-initials-desktop']"), photo: P + "initials-photo.webp", base: P + "initials-base.webp", line: P + "initials-line.png" },
      ];
      const strokes: (Stroke | null)[] = [null, null];
      const dims: (HTMLImageElement | null)[] = [null, null];
      let prog = 0;
      const draw = (p: number) => {
        prog = p;
        // Иван, 16.12: на входе — исходные фото; как секция встала, они затемняются (0–10 % комнаты),
        // и уже потом рисуется обводка (от 12 % до 88 %)
        const dk = sm(0, 0.1, p);
        dims.forEach((d) => d && (d.style.opacity = String(dk)));
        const k = io(cl((p - 0.12) / 0.76));
        strokes.forEach((s) => s && paintStroke(s, k));
      };
      cards.forEach((c, i) => {
        const img = c.img, box = img?.offsetParent as HTMLElement | null;
        if (!img || !box) return;
        loadStroke(c.line).then((s) => {
          if (!s || dead) return;
          const pre = new Image(); pre.src = c.photo; new Image().src = c.base;
          pre.decode().catch(() => {}).then(() => {
            if (dead) return;
            Object.assign(s.cv.style, { position: "absolute", pointerEvents: "none" });
            // затемнённый кадр — отдельным слоем поверх исходного фото, прозрачность по скроллу
            const dim = document.createElement("img");
            dim.src = c.base; dim.alt = ""; dim.setAttribute("aria-hidden", "true");
            const ci = getComputedStyle(img);
            Object.assign(dim.style, { position: "absolute", pointerEvents: "none", opacity: "0", objectFit: ci.objectFit, objectPosition: ci.objectPosition, borderRadius: ci.borderRadius, maxWidth: "none" });
            // картинка во флекс-колонке: её место относительно рамки считаем по экрану
            const fitAll = () => {
              const bi = img.getBoundingClientRect(), bb = box.getBoundingClientRect();
              const at = { left: `${bi.left - bb.left}px`, top: `${bi.top - bb.top}px`, width: `${bi.width}px`, height: `${bi.height}px` };
              Object.assign(s.cv.style, at); Object.assign(dim.style, at);
            };
            box.appendChild(added(dim));
            box.appendChild(added(s.cv));
            fitAll();
            const ro = new ResizeObserver(fitAll); ro.observe(img); cleanups.push(() => ro.disconnect());
            // исходное фото без затемнения и без линии — на входе в секцию
            const src0 = img.getAttribute("src") || "";
            img.setAttribute("src", c.photo);
            cleanups.push(() => img.setAttribute("src", src0));
            dims[i] = dim;
            strokes[i] = s;
            s.last = -1; draw(prog);
          });
        });
      });
      pin(met, 1.3, draw);
    }

    // ── 2б. Эскизы: 9 вариантов, курсор выбирает ─────────────────────────
    // Иван, 15.12 (вечер, макет в Figma 70:3266): раскладка и размеры логотипов — как в макете.
    // Докатились — секция сама встаёт под шапку; влетает курсор из трейлера, наводится на 2
    // варианта (под ними плашка, как у выбранного в макете), потом на центральный, жмёт — он
    // прожимается и летит на камеру, а страница сама уезжает к следующей секции. После сцены
    // и без анимации — сразу итог: центральный на плашке
    const sk = find("sketch");
    const skBox = sk && [...sk.querySelectorAll<HTMLElement>("div")].find((d) => d.style.flexDirection === "column" && d.style.gap === "80px");
    if (sk && skBox) {
      const rootSk = sk.firstElementChild as HTMLElement;
      setStyle(rootSk, { height: "auto", padding: "80px 128px 88px 128px" });
      setStyle(skBox, { display: "none" });
      // файлы концепций по клеткам (клетка = кадр 312 × 176 со знаком по центру)
      const ORDER = [2, 1, 3, 4, 7, 6, 8, 5, 9];
      const DM_OUT: Record<number, [number, number, number]> = { 7: [309, 80, 0.8466], 8: [53.8, 194.5, 0.5347], 9: [386, 196, 0.5247] };
      const BOX: Record<number, [number, number, number, number]> = {
        1: [119, 93, 904, 412], 2: [138, 128, 886, 383], 3: [206, 128, 816, 383], 4: [133, 128, 890, 383], 5: [107, 27, 917, 453],
        6: [65, 87, 955, 422], 7: [98, 80, 926, 426], 8: [54, 194, 966, 317], 9: [305, 48, 718, 454],
      };
      const CW = 312, CH = 176, BW = 264, BH = 124, AREA = 264 * 104;
      // из макета: где стоит кадр клетки [x, y, масштаб] и видимая рамка знака [x, y, w, h] — в сетке 1024 × 603
      const PLACE: [number, number, number][] = [
        [-1, 208, 1], [0.1, 435, 0.993], [750, 11, 0.872], [-1, 0, 1], [347 + 9, 208, 1],
        [720.2, 428.5, 1.063], [338.1, -9.5, 1.125], [705.7, 192.1, 1.156], [278.9, 393.5, 1.471],
      ];
      const VIS: [number, number, number, number][] = [
        [-1, 208, 312, 176], [16, 457, 278, 131.1], [750, 11, 272, 153.4], [-1, 0, 312, 176], [347, 208, 330, 176],
        [734, 452, 304, 140.3], [359, 55, 305.2, 67], [745, 221, 282, 149.1], [401, 417, 222.1, 211.8],
      ];
      const GW = 1024, GH = 632, C = 4;   // 632: круглый знак снизу выходит за 603 макета
      const grid = document.createElement("div");
      Object.assign(grid.style, { position: "relative", width: `${GW}px`, height: `${GH}px`, marginTop: "-16px" });   // верхний ряд в макете начинается с отступом
      const plates: HTMLElement[] = [];
      const cells = ORDER.map((n, i) => {
        // плашка выбранного эскиза: белая, рамка выделения как в Figma
        const [vx, vy, vw, vh2] = VIS[i];
        const pw = Math.max(332, vw + 24), ph = Math.max(178, vh2 + 4);
        const plate = document.createElement("div");
        Object.assign(plate.style, {
          position: "absolute", left: `${vx + vw / 2 - pw / 2}px`, top: `${vy + vh2 / 2 - ph / 2}px`, width: `${pw}px`, height: `${ph}px`,
          // Иван, 16.12: выделение как в Figma — прямоугольник без скругления и тени, пунктир цвета проекта, квадратики по углам
          background: "#fff", border: "1px dashed #7893a8", boxSizing: "border-box", opacity: "0", pointerEvents: "none",
        });
        [["left", "top"], ["right", "top"], ["left", "bottom"], ["right", "bottom"]].forEach(([hx, vy2]) => {
          const hd = document.createElement("div");
          Object.assign(hd.style, { position: "absolute", [hx]: "-5px", [vy2]: "-5px", width: "9px", height: "9px",
            background: "#fff", border: "1px solid #7893a8", boxSizing: "border-box" });
          plate.appendChild(hd);
        });
        grid.appendChild(plate); plates.push(plate);
        const [px, py, ps] = PLACE[i];
        const c = document.createElement("div");
        Object.assign(c.style, { position: "absolute", left: `${px}px`, top: `${py}px`, width: `${CW}px`, height: `${CH}px`, transformOrigin: "0 0", transform: `scale(${ps})`, color: "rgb(115, 123, 127)" });
        const [x0, y0, x1, y1] = BOX[n], w = x1 - x0, h = y1 - y0;
        const k = Math.min(BW / w, BH / h, Math.sqrt(AREA / (w * h)));
        const art = document.createElement("div");
        Object.assign(art.style, { position: "absolute", left: "0", top: "0", width: "1024px", height: "512px", transformOrigin: "0 0",
          transform: `translate(${(CW / 2 - k * (x0 + w / 2)).toFixed(1)}px, ${(CH / 2 - k * (y0 + h / 2)).toFixed(1)}px) scale(${k.toFixed(4)})` });
        c.appendChild(art);
        const ink = document.createElement("div");
        const m = `url(${P}concept-${n}.png) center / 100% 100% no-repeat`;
        Object.assign(ink.style, { position: "absolute", inset: "0", background: "currentColor", mask: m, WebkitMask: m });
        art.appendChild(ink);
        const dm = DM_OUT[n];
        if (dm) {
          const NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg");
          sv.setAttribute("viewBox", "0 0 1024 512");
          sv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible";
          const g = document.createElementNS(NS, "g");
          g.setAttribute("transform", `translate(${dm[0]} ${dm[1]}) scale(${dm[2]})`);
          LOGO.forEach((p) => {
            const e = document.createElementNS(NS, "path");
            e.setAttribute("d", p.d); e.setAttribute("fill", "none"); e.setAttribute("stroke", "currentColor");
            e.setAttribute("stroke-width", String(1.1 / k / dm[2])); e.setAttribute("stroke-linejoin", "round");
            g.appendChild(e);
          });
          sv.appendChild(g); art.appendChild(sv);
        }
        grid.appendChild(c);
        return c;
      });
      const cur = document.createElement("img");
      cur.src = P + "cursor.png"; cur.alt = ""; cur.setAttribute("aria-hidden", "true");
      Object.assign(cur.style, { position: "absolute", left: "0", top: "0", width: "30px", height: "auto", pointerEvents: "none", zIndex: "6", opacity: "0", filter: "drop-shadow(0 6px 9px rgba(70, 50, 190, .28))", transformOrigin: "4.3px 4.3px", willChange: "transform, opacity" });
      skBox.after(added(grid));

      const REST = [115, 123, 127], DARK = [6, 24, 30];
      const mix = (h: number) => `rgb(${REST.map((v, i) => Math.round(v + (DARK[i] - v) * h)).join(", ")})`;
      const pt = (i: number, fx: number, fy: number): [number, number] => { const [x, y, w, h] = VIS[i]; return [x + w * fx, y + h * fy]; };
      // курсор: справа снизу → правый средний → верхний средний → центральный (секунды)
      const A = 7, B = 6;
      const KEYS: [number, number, [number, number], [number, number]][] = [
        [0.05, 0.6, [GW + 90, GH + 60], pt(A, 0.55, 0.6)],
        [0.6, 0.95, pt(A, 0.55, 0.6), pt(A, 0.64, 0.52)],
        [0.95, 1.5, pt(A, 0.64, 0.52), pt(B, 0.5, 0.62)],
        [1.5, 1.85, pt(B, 0.5, 0.62), pt(B, 0.62, 0.55)],
        [1.85, 2.4, pt(B, 0.62, 0.55), pt(C, 0.6, 0.7)],
      ];
      const HOV: [number, number, number][] = [[A, 0.5, 1.1], [B, 1.4, 2.0], [C, 2.3, 99]];
      const CLICK = 2.55, FLY = 3.0, FLY_D = 0.95, END = FLY + FLY_D;
      let fly = { dx: 0, dy: 0 };
      const draw = (t: number) => {
        let x = KEYS[0][2][0], y = KEYS[0][2][1];
        for (const [a, b, f, to] of KEYS) {
          if (t < a) break;
          const u = curEase(cl((t - a) / (b - a)));
          x = f[0] + (to[0] - f[0]) * u; y = f[1] + (to[1] - f[1]) * u;
        }
        const press = Math.sin(Math.PI * cl((t - CLICK) / 0.18));
        cur.style.opacity = String(sm(0.0, 0.2, t) * (1 - sm(2.75, 2.95, t)));
        cur.style.transform = `translate(${(x - 4.3).toFixed(1)}px, ${(y - 4.3).toFixed(1)}px) scale(${1 - 0.16 * press})`;
        const f = io(cl((t - FLY) / FLY_D));
        cells.forEach((c, i) => {
          let h = 0;
          for (const [kk, a, b] of HOV) if (kk === i) h = Math.max(h, sm(a, a + 0.15, t) * (1 - sm(b, b + 0.15, t)));
          c.style.color = mix(h);
          const pl = plates[i];
          pl.style.opacity = String(h);
          if (i === C) {
            // нажатие: плашка со знаком прожимается; потом летят на камеру — к центру экрана и крупно
            const sc = (1 - 0.035 * press) * (1 + 3.2 * f * f);
            const tr = f ? `translate(${(fly.dx * f).toFixed(1)}px, ${(fly.dy * f).toFixed(1)}px) ` : "";
            const o = String(1 - sm(0.55, 1, f));
            pl.style.transform = `${tr}scale(${sc})`; pl.style.opacity = String(h * Number(o));
            c.style.transform = `${tr}scale(${PLACE[i][2] * sc})`; c.style.opacity = o;
            c.style.zIndex = pl.style.zIndex = f ? "5" : "";
          }
        });
      };
      // покой — итог сцены: центральный на плашке, как в макете
      const rest = () => { draw(2.6); cur.style.opacity = "0"; };
      // масштаб клетки центрального — от её левого верхнего угла; плашки — от центра
      cells[C].style.transformOrigin = "0 0";
      {
        // чтобы клетка и плашка летели вместе, клетке задаём ту же точку опоры, что и плашке
        const [vx, vy, vw, vh2] = VIS[C];
        const [px, py] = PLACE[C];
        cells[C].style.transformOrigin = `${vx + vw / 2 - px}px ${vy + vh2 / 2 - py}px`;
      }
      // Иван, 15.12 (вечер): анимацию убрали — обычный скролл, сразу итог как в макете
      rest();
    }

    // ── 2в. Финальная концепция: построение, как в начале трейлера ────────
    const fin = find("final");
    const finBox = fin?.querySelector<HTMLElement>("[data-lightbox] > div");
    if (fin && finBox) {
      const IW = 3000, IH = 1239;
      if (getComputedStyle(finBox).position === "static") setStyle(finBox, { position: "relative" });
      const stage = document.createElement("div");
      Object.assign(stage.style, { position: "absolute", inset: "0", background: "#06181e", pointerEvents: "none" });
      const layer = (name: string, wrapClip?: string) => {
        const im = document.createElement("img");
        im.src = `${P}final-${name}.png`; im.alt = ""; im.decoding = "async";
        Object.assign(im.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", maxWidth: "none" });
        if (!wrapClip) { stage.appendChild(im); return { el: im, box: im }; }
        const w = document.createElement("div");   // маска стоит, строка поднимается внутри неё
        Object.assign(w.style, { position: "absolute", inset: "0", clipPath: wrapClip });
        w.appendChild(im); stage.appendChild(w);
        return { el: im, box: w };
      };
      // сетка — вектором, сплошным пунктиром (в растре под буквами были дыры; Иван, 15.12).
      // Координаты и штрих сняты с картинки 3000 × 1239: штрих 20, просвет 22, толщина 3
      const NS0 = "http://www.w3.org/2000/svg";
      const guides = (lines: [number, number, number, number][], offset = 0) => {
        const sv = document.createElementNS(NS0, "svg");
        sv.setAttribute("viewBox", `0 0 ${IW} ${IH}`); sv.setAttribute("preserveAspectRatio", "none");
        sv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible";
        for (const [x1, y1, x2, y2] of lines) {
          const l = document.createElementNS(NS0, "line");
          Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => l.setAttribute(k, String(v)));
          l.setAttribute("stroke", "rgba(191, 197, 202, .45)"); l.setAttribute("stroke-width", "3");
          l.setAttribute("stroke-dasharray", "20 22"); l.setAttribute("stroke-dashoffset", String(offset));
          sv.appendChild(l);
        }
        stage.appendChild(sv);
        return { el: sv as unknown as HTMLElement };
      };
      const gh = guides([148, 649, 796, 939, 1016, 1090].map((y) => [44, y, 2956, y] as [number, number, number, number]), 10);
      const gv = guides([[192, 0, 192, 1237], [2808, 0, 2808, 1237], ...[1013, 1155, 1827, 1968].map((x) => [x, 3, x, 1237] as [number, number, number, number])]);
      const SL = 0.4575;   // наклон диагоналей X
      // Иван, 16.12: внутренние вертикали и диагонали — до нижней границы, как крайние вертикали
      const gd = guides([[1342, 0, 1342 + SL * 1237, 1237], [1513, 0, 1513 + SL * 1237, 1237]]);
      const lab = layer("labels"), dmFill = layer("dm");
      const name = layer("name"), sub = layer("sub");
      // строка прописывается слева направо: мягкий край маски бежит по её ширине
      const write = (el: HTMLElement, x0: number, x1: number, k: number) => {
        if (k >= 1) { el.style.maskImage = ""; el.style.webkitMaskImage = ""; el.style.opacity = "1"; return; }
        const e = ((x0 + (x1 - x0 + 60) * k) / IW) * 100, soft = 2.2;
        const m = `linear-gradient(90deg, #000 ${(e - soft).toFixed(2)}%, transparent ${e.toFixed(2)}%)`;
        el.style.maskImage = m; el.style.webkitMaskImage = m; el.style.opacity = k > 0 ? "1" : "0";
      };
      // обводка DM — по контурам логотипа поверх растра: 961; 145, ×2,219 (рамка DM на картинке 3000 × 1239)
      const NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg");
      sv.setAttribute("viewBox", `0 0 ${IW} ${IH}`);
      sv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible";
      const g = document.createElementNS(NS, "g");
      g.setAttribute("transform", "translate(961 145) scale(2.219)");
      sv.appendChild(g); stage.appendChild(sv);
      const outl: { e: SVGPathElement; L: number }[] = [];
      LOGO.forEach((p) => p.d.split(/(?=M)/).forEach((d) => {
        const e = document.createElementNS(NS, "path");
        e.setAttribute("d", d); e.setAttribute("fill", "none"); e.setAttribute("stroke", "#e2e8f0");
        e.setAttribute("stroke-linejoin", "round"); e.setAttribute("stroke-linecap", "round");
        g.appendChild(e);
        outl.push({ e, L: 0 });
      }));
      finBox.appendChild(added(stage));
      outl.forEach((o) => { o.L = o.e.getTotalLength(); o.e.style.strokeDasharray = `${o.L} ${o.L}`; });
      const fitStroke = () => { const k = finBox.offsetWidth / IW * 2.219; outl.forEach((o) => o.e.setAttribute("stroke-width", String(1.6 / k))); };
      fitStroke();
      const draw = (p: number) => {
        // Сцена укладывается в первые 80 % комнаты, остальное — запас: готовый знак стоит (Иван, 15.12).
        // Сетка: горизонтали слева направо, вертикали сверху вниз, диагонали X следом
        const h = io(cl(p / 0.2)), v = io(cl((p - 0.03) / 0.2)), d = io(cl((p - 0.1) / 0.19));
        gh.el.style.clipPath = `inset(0 ${(100 * (1 - h)).toFixed(2)}% 0 0)`;
        gv.el.style.clipPath = `inset(0 0 ${(100 * (1 - v)).toFixed(2)}% 0)`;
        gd.el.style.clipPath = `inset(0 0 ${(100 * (1 - d)).toFixed(2)}% 0)`;
        lab.el.style.opacity = String(sm(0.13, 0.27, p));
        // по готовой сетке рисуется обводка DM, затем знак заливается, обводка гаснет
        const o = io(cl((p - 0.24) / 0.26));
        outl.forEach((q) => { q.e.style.strokeDashoffset = String(q.L * (1 - o)); });
        sv.style.opacity = String(1 - sm(0.54, 0.65, p));
        dmFill.el.style.opacity = String(sm(0.44, 0.59, p));
        // имя, потом подпись прописываются слева направо
        write(name.el, 171, 2810, cl((p - 0.56) / 0.14));
        write(sub.el, 326, 2684, cl((p - 0.66) / 0.13));
      };
      draw(0);
      addEventListener("resize", fitStroke); cleanups.push(() => removeEventListener("resize", fitStroke));
      pin(fin, 2.6, draw);
    }

    // ── 2г. Использование в контексте: ролик визитки из трейлера по кнопке ──
    // Иван, 15.12: перед визитками и формой — блок с Play, как трейлер в Autotor. Кадр покоя —
    // тёмный знак DM; нажал — визитка, QR, переход к Инстаграму и до конца трейлера (13 с); в конце
    // 0,4 с на последнем кадре и обратно к кадру покоя с Play
    const ctx = find("context");
    if (ctx) cleanups.push(mountPlayer(ctx, "d"));

    // ── 3. Заключение въезжает справа ────────────────────────────────────
    const concl = find("conclusion");
    if (concl) {
      // Фон (Иван, 15.12, финал — макет Figma 78:3492, 1703 × 520): разметка как у хирурга —
      // слева прицел (две окружности, косой крест, горизонталь и вертикаль через центр, всё
      // приглушено), справа две линии силуэта. Один пунктир 9/7. Масштаб — по высоте секции,
      // прицел привязан к левому краю текста, силуэт — к правому краю секции
      {
        const root = concl.firstElementChild as HTMLElement | null;
        if (root) {
          setStyle(root, { position: "relative", isolation: "isolate" });
          [...root.children].forEach((k) => setStyle(k as HTMLElement, { position: "relative", zIndex: "1" }));
          const texts = [...root.querySelectorAll<HTMLElement>("h1, h2, h3, p")];
          const NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg");
          sv.setAttribute("aria-hidden", "true");
          sv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:hidden";
          root.append(added(sv));   // в конце: текст секции по-прежнему начинается с заголовка
          // [матрица из макета (координаты фрейма), путь]; в макете текст начинается с x = 339.5.
          // Иван, 16.12 (макет 84:3107): от прицела осталась дуга большой окружности и одна диагональ,
          // у силуэта — маленькие стрелки, как маркер хирурга
          type V = [number[], string];
          const ARC = (() => {   // дуга окружности (297; 262), r 218, от 125.5° до 333° через лево и верх
            const pts: string[] = [];
            for (let i = 0; i <= 60; i++) { const t = ((125.5 + (333 - 125.5) * i / 60) * Math.PI) / 180; pts.push(`${(297 + 218 * Math.cos(t)).toFixed(1)} ${(262 + 218 * Math.sin(t)).toFixed(1)}`); }
            return "M " + pts.join(" L ");
          })();
          const LEFT: V[] = [
            [[1, 0, 0, 1, 0, 0], ARC],
            [[0.866, -0.5, 0.5, 0.866, -5.131, 198.257], "M 376.753 415.759 L 84.353 0 M 460.561 102.983 L 0 314.809"],
          ];
          const RIGHT: V[] = [
            [[1, 0, 0, 1, 1409.1001, 2.9004], "M 63.118 0 C 30.218 20.403 0.568 20.403 0.568 20.403 C 0.568 20.403 -2.705 54.632 6.459 73.076 C 19.544 99.413 38.844 102.338 38.844 102.338 C 38.844 102.338 26.417 137.088 38.844 171.402 C 65.817 245.878 89.249 281.66 110.255 313.732 C 121.356 330.678 131.776 346.587 141.679 366.621 C 141.679 366.621 111.06 431.682 98.086 472.367 C 92.528 489.804 89.39 503.161 86.339 516.147 C 84.411 524.358 82.515 532.422 80.067 541.278"],
            [[1, 0, 0, 1, 1605.2, -49.7002], "M 59.472 0 C 26.491 76.66 -18.798 206.633 8.263 253.699 C 20.815 275.53 43.72 293.273 66.755 311.115 C 101.62 338.121 136.777 365.356 136.777 407.326 C 136.777 448.836 127.096 466.122 109.264 493.693 L 154.505 596.69"],
          ];
          // стрелки: место и наклон — из макета; сама стрелка у каждой своя (длина, изгиб, «усы»),
          // чтобы не выглядели штампом. [матрица, цвет, длина, изгиб, ус1, ус2, угол1, угол2]
          const ARROWS: [number[], string, number, number, number, number, number, number][] = [
            [[0.953, -0.303, 0.303, 0.953, 1475, 331.882], "93,113,128", 1.0, 1.0, 7, 6, 34, 30],
            [[0.919, 0.394, -0.394, 0.919, 1483.201, 408], "107,128,144", 0.9, 1.35, 6, 7.5, 28, 38],
            [[0.757, 0.653, -0.653, 0.757, 1463.145, 483.212], "114,135,152", 1.1, 0.7, 8, 5.5, 36, 26],
            [[0.981, -0.195, 0.195, 0.981, 1421, 235.063], "93,113,128", 0.95, 1.2, 6.5, 6.5, 30, 40],
            [[0.991, 0.133, -0.133, 0.991, 1356.101, 20], "93,113,128", 1.12, 0.85, 7.5, 6, 38, 30],
            [[0.981, -0.195, 0.195, 0.981, 1395, 125.063], "93,113,128", 0.86, 1.5, 5.5, 7, 26, 34],
            [[-0.938, -0.345, 0.345, -0.938, 1651.403, 148.749], "93,113,128", 1.05, 0.9, 7, 8, 32, 27],
            [[-0.931, -0.366, 0.366, -0.931, 1671.224, 56.748], "93,113,128", 0.92, 1.25, 8, 6, 40, 31],
            [[-0.779, 0.628, -0.628, -0.779, 1695.389, 223.012], "93,113,128", 1.0, 0.65, 6, 6.5, 29, 36],
          ];
          // Иван, 16.12: стрелки «от руки», как маркер хирурга на коже: мазок с нажимом (тоньше на концах),
          // лёгкое дрожание линии, «усы» — два отдельных коротких штриха, не всегда сходятся точно в острие
          const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
          const stroke = (pts: [number, number][], w: number, r: () => number) => {
            // контур мазка: ширина по нажиму sin(πt)^0.6, плюс шум
            const n = pts.length, L: string[] = [], R: string[] = [];
            pts.forEach(([x, y], i) => {
              const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n - 1, i + 1)];
              const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
              const t = i / (n - 1), hw = (w / 2) * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.6)) * (0.85 + 0.3 * r());
              L.push(`${(x + nx * hw).toFixed(2)} ${(y + ny * hw).toFixed(2)}`); R.unshift(`${(x - nx * hw).toFixed(2)} ${(y - ny * hw).toFixed(2)}`);
            });
            return `M ${L.join(" L ")} L ${R.join(" L ")} Z`;
          };
          const arrowPath = (L: number, bend: number, h1: number, h2: number, a1: number, a2: number, seed: number) => {
            const r = rnd(seed * 7919 + 13);
            const ex = 26 * L, ey = 0, sx = 0, sy = 15.74;
            const cx = 9 * L, cy = 15.74 - 13.5 * bend;
            // тело: кривая с дрожанием, конец чуть проскакивает острие
            const body: [number, number][] = [];
            const wob = 0.35 + 0.35 * r(), ph = r() * 6.28;
            for (let i = 0; i <= 18; i++) {
              const t = (i / 18) * 1.04, u = 1 - t;
              let x = u * u * sx + 2 * u * t * cx + t * t * ex, y = u * u * sy + 2 * u * t * cy + t * t * ey;
              x += Math.sin(t * 9 + ph) * wob * 0.4; y += Math.cos(t * 7 + ph) * wob;
              body.push([x, y]);
            }
            const tx = ex - cx, ty = ey - cy, tl = Math.hypot(tx, ty), ux = tx / tl, uy = ty / tl;
            // усы: каждый — свой короткий мазок от острия назад, слегка изогнут, начало сдвинуто от острия
            const wing = (len: number, ang: number, side: number) => {
              const rr = ((ang * Math.PI) / 180) * side, c = Math.cos(rr), s2 = Math.sin(rr);
              const bx = -(ux * c - uy * s2), by = -(ux * s2 + uy * c);
              const ox = (r() - 0.5) * 1.6, oy = (r() - 0.5) * 1.6, ln = len * (1.15 + 0.35 * r()), bow = (r() - 0.3) * 1.4;
              const p: [number, number][] = [];
              for (let i = 0; i <= 8; i++) {
                const t = i / 8;
                p.push([ex + ox + bx * ln * t - by * bow * Math.sin(Math.PI * t), ey + oy + by * ln * t + bx * bow * Math.sin(Math.PI * t)]);
              }
              return stroke(p, 1.5, r);
            };
            return [stroke(body, 1.75, r), wing(h1, a1, 1), wing(h2, a2, -1)].join(" ");
          };
          const build = () => {
            const W = root.offsetWidth, H = root.offsetHeight;
            if (!W || !H) return;
            sv.setAttribute("viewBox", `0 0 ${W} ${H}`);
            sv.replaceChildren();
            const el = (tag: string, at: Record<string, string | number>, parent: Element = sv) => {
              const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, String(v))); parent.appendChild(e); return e;
            };
            const k = H / 520;
            const rr = root.getBoundingClientRect();
            const ls = texts.filter((t) => t.offsetHeight).map((t) => t.getBoundingClientRect().left - rr.left);
            const tl = ls.length ? Math.min(...ls) : 339.5 * k;
            const dash = { fill: "none", stroke: "#788591", "stroke-opacity": 0.33, "stroke-linecap": "round",
              "stroke-width": (1.8 / k).toFixed(3), "stroke-dasharray": `${(9 / k).toFixed(2)} ${(7 / k).toFixed(2)}` };
            const put = (list: V[], x: number, extra: Record<string, string | number> = {}) => {
              const g = el("g", { transform: `translate(${x.toFixed(1)} 0) scale(${k.toFixed(4)})`, ...extra });
              list.forEach(([m, d]) => el("path", { d, transform: `matrix(${m.join(" ")})`, ...dash }, g));
            };
            put(LEFT, tl - 297 * k, { opacity: 0.64 });   // Иван, 16.12: центр круга с крестом — на левом крае текста
            put(RIGHT, W - 1703 * k);
            const ga = el("g", { transform: `translate(${(W - 1703 * k).toFixed(1)} 0) scale(${k.toFixed(4)})` });
            ARROWS.forEach(([m, c, L, bd, h1, h2, a1, a2], i) => el("path", { d: arrowPath(L, bd, h1, h2, a1, a2, i + 1), transform: `matrix(${m.join(" ")})`,
              fill: `rgb(${c})`, stroke: "none" }, ga));
          };
          build();
          const ro = new ResizeObserver(build); ro.observe(root);
          cleanups.push(() => ro.disconnect());
        }
      }
      setStyle(concl, { willChange: "translate" });
      let cur = -1, target = 0, last = 0, loop = 0;
      const paint = () => { concl.style.translate = `${(1 - io(cur)) * 100}% 0`; };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(target - cur) < 0.001) cur = target;
        paint();
        loop = cur === target ? 0 : requestAnimationFrame(step);
      };
      onFrame.push(() => {
        // 0 — верх полосы у нижнего края окна, 1 — поднялась на 60 % окна
        target = cl((vh() - concl.getBoundingClientRect().top) / (vh() * 0.6));
        if (cur < 0) { cur = target; paint(); return; }
        if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
      });
      cleanups.push(() => cancelAnimationFrame(loop));
    }

    kick();
    return () => cleanups.reverse().forEach((f) => f());
  }, []);

  return <style>{PRE}</style>;
}
