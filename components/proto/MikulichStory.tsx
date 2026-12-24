"use client";

/*
 * Кейс Dr. Mikulich, десктоп (от 1280), не при prefers-reduced-motion. Иван, 12.12.2026.
 * Работает поверх сгенерированной разметки (generated/mikulich-*): ничего в ней не
 * переставляет, только навешивает стили, слои и canvas. Движение — из трейлера карточки
 * (Animation/mikulich/02-trailer/mik-trailer.html).
 *
 *  1. Герой — на прибытии (после полёта из карточки), один раз: подпись на месте; камера ныряет в просвет-силуэт между D и M (×24 за 1,3 с, как в трейлере),
 *     в просвете оживает операционная (ролик Seedance), ролик отыгрывает, камера
 *     отъезжает обратно — герой остаётся в исходном виде.
 *     Начали скроллить вниз — всё сразу встаёт в исходный вид; вернулись к герою — играет снова
 *     с начала (Иван, 23.12; lib/heroWatch).
 *  2. Метафоры, Эскизы, Финальная концепция — «липкие сцены», как Final screens в
 *     EazyChange и сцены VV: секция встаёт под шапкой, страница едет дальше по её
 *     «комнате», и сколько проехал — столько сыграла сцена (назад — обратно). Следующая
 *     секция наезжает на вставшую.
 *     - Метафоры: на обеих карточках одновременно прорисовываются белый контур силуэта и
 *       инициалы DM (линия бежит от начала штриха к концу, все штрихи вместе).
 *     - Эскизы: 9 вариантов проступают по рядам, восемь бледнеют, выбранный — в рамке.
 *     - Финальная концепция: построение, как в начале трейлера: сетка, метки 1x / X,
 *       обводка DM, заливка, затем имя и подпись поднимаются из маски.
 *  3. Заключение въезжает справа, как в EazyChange и Autotor.
 * Типографика и «Использование в контексте» — без изменений (Иван, 12.12).
 */
import { useEffect, useState } from "react";
import { setClip } from "@/lib/clip";
import { TEXT_IN, TEXT_OUT, textIn, textOut } from "@/lib/heroText";
import { onReturn, onScrollAway } from "@/lib/heroWatch";
import { LOGO, LOGO_W, SIL_L, SIL_R, WAIST } from "@/lib/mikulich/logo";

/** ширина окна: d — десктоп от 1280, t — планшет 800–1279, m — телефон */
type Mode = "d" | "t" | "m";
const modeNow = (): Mode => (innerWidth >= 1280 ? "d" : innerWidth >= 800 ? "t" : "m");
const P = "/proto/mikulich/";
const VIDEO = "/video/case/mikulich-or.mp4";
const STILL = "/proto/mikulich/hero-frame.webp";   // первый кадр ролика — фон героя до запуска
const STILL_END = "/proto/mikulich/hero-frame-end.webp";   // последний кадр — фон героя после возврата
const REST = 0.8;   // тон поверх фона героя в покое, как в макете

const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smooth = (x: number) => x * x * (3 - 2 * x);
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const NAMES: Record<string, string[]> = {
  metafor: ["метафоры", "metaphors"],
  sketch: ["эскизы", "sketches"],
  final: ["финальная концепция", "final concept"],
  conclusion: ["заключение", "conclusion"],
  context: ["использование в контексте", "use in context"],
};

/** подпись героя: k 0 — нет, 1 — на месте. Иван, 22.12: выезд из-под маски читался как грань — теперь
 *  мягко растворяется. 23.12: точно как в Ostral, одно правило на все кейсы (lib/heroText) */
const fade = (el: HTMLElement | null | undefined, k: number, leaving = false) => {
  if (!el) return;
  Object.assign(el.style, k >= 1 ? { opacity: "", translate: "" } : leaving ? textOut(1 - k) : textIn(k));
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

// файлы концепций по клеткам (клетка = кадр 312 × 176 со знаком по центру)
const ORDER = [2, 1, 3, 4, 7, 6, 8, 5, 9];
const DM_OUT: Record<number, [number, number, number]> = { 7: [309, 80, 0.8466], 8: [53.8, 194.5, 0.5347], 9: [386, 196, 0.5247] };
const BOX: Record<number, [number, number, number, number]> = {
  1: [119, 93, 904, 412], 2: [138, 128, 886, 383], 3: [206, 128, 816, 383], 4: [133, 128, 890, 383], 5: [107, 27, 917, 453],
  6: [65, 87, 955, 422], 7: [98, 80, 926, 426], 8: [54, 194, 966, 317], 9: [305, 48, 718, 454],
};
const CW = 312, CH = 176, BW = 264, BH = 124, AREA = 264 * 104;
/** эскиз n, вписанный в кадр CW × CH; цвет линий — currentColor */
const conceptArt = (n: number) => {
  const [x0, y0, x1, y1] = BOX[n], w = x1 - x0, h = y1 - y0;
  const k = Math.min(BW / w, BH / h, Math.sqrt(AREA / (w * h)));
  const art = document.createElement("div");
  Object.assign(art.style, { position: "absolute", left: "0", top: "0", width: "1024px", height: "512px", transformOrigin: "0 0",
    transform: `translate(${(CW / 2 - k * (x0 + w / 2)).toFixed(1)}px, ${(CH / 2 - k * (y0 + h / 2)).toFixed(1)}px) scale(${k.toFixed(4)})` });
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
  return art;
};
/** выделение, как в Figma: белая плашка, пунктир цвета проекта, квадратики по углам.
 *  Возвращает draw(k): 0 — ничего, 1 — рамка обведена целиком (по часовой от левого верхнего угла) */
const selection = (el: HTMLElement) => {
  const bg = document.createElement("div"), line = document.createElement("div");
  Object.assign(bg.style, { position: "absolute", inset: "0", background: "#fff" });
  Object.assign(line.style, { position: "absolute", inset: "0", border: "1px dashed #7893a8", boxSizing: "border-box" });
  el.append(bg, line);
  const marks = ([["left", "top"], ["right", "top"], ["right", "bottom"], ["left", "bottom"]] as const).map(([hx, vy]) => {
    const hd = document.createElement("div");
    Object.assign(hd.style, { position: "absolute", [hx]: "-5px", [vy]: "-5px", width: "9px", height: "9px",
      background: "#fff", border: "1px solid #7893a8", boxSizing: "border-box" });
    el.appendChild(hd);
    return hd;
  });
  return (k: number) => {
    const w = el.offsetWidth || 1, h = el.offsetHeight || 1, P2 = 2 * (w + h);
    bg.style.opacity = String(sm(0, 0.5, k));
    // где сейчас карандаш: точка на периметре → угол от центра, по нему открываем обводку
    const d = cl(k) * P2;
    const [x, y] = d <= w ? [d, 0] : d <= w + h ? [w, d - w] : d <= 2 * w + h ? [2 * w + h - d, h] : [0, P2 - d];
    const ang = (px: number, py: number) => (Math.atan2(px - w / 2, h / 2 - py) * 180) / Math.PI;
    const a0 = ang(0, 0), a = k >= 1 ? 360 : (ang(x, y) - a0 + 360) % 360;
    const m = k >= 1 ? "" : `conic-gradient(from ${a0.toFixed(2)}deg, #000 ${a.toFixed(2)}deg, transparent ${a.toFixed(2)}deg)`;
    line.style.maskImage = m; line.style.webkitMaskImage = m;
    marks.forEach((e, i) => {
      const at = [0, w, w + h, 2 * w + h][i] / P2;
      e.style.scale = String(sm(at, at + 0.08, k));
    });
  };
};

/** ролик визитки с кнопкой Play перед визитками; d — десктоп, t — планшет, m — телефон */
const mountPlayer = (ctx: HTMLElement, mode: Mode): (() => void) => {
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
    if (!video.src) setClip(video, "/video/case/mikulich-cards.mp4");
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
    if (es.some((e) => e.isIntersecting)) { video.preload = "auto"; if (!video.src) setClip(video, "/video/case/mikulich-cards.mp4"); nearBy.disconnect(); }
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
  // Иван, 17.12: телефон и планшет — та же история, что на десктопе. Сцены перестраиваются,
  // когда окно переходит через 800 или 1280
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => {
    const upd = () => setMode(modeNow());
    upd();
    const qs = [matchMedia("(min-width: 800px)"), matchMedia("(min-width: 1280px)")];
    qs.forEach((q) => q.addEventListener("change", upd));
    return () => qs.forEach((q) => q.removeEventListener("change", upd));
  }, []);

  useEffect(() => {
    if (!mode) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const D = mode === "d", M = mode === "m";
    const HEAD = D ? 80 : 56;
    // телефон с экономией трафика: ролик героя не грузим
    const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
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
      if (title) cleanups.push(() => { title.style.opacity = ""; title.style.translate = ""; });
      if (root && logo && photo && !saveData) {
        const win = document.createElement("div");   // окно в операционную: сначала по форме просвета, потом на весь кадр
        Object.assign(win.style, { position: "absolute", inset: "0", opacity: "0", pointerEvents: "none", overflow: "hidden" });
        const video = document.createElement("video");
        Object.assign(video, { muted: true, playsInline: true, preload: "auto" });
        video.setAttribute("aria-hidden", "true");
        Object.assign(video.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
        setClip(video, VIDEO);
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
        // телефон и планшет: PAUSE — маленькая пауза, логотип и подпись спокойно видны, потом камера пошла
        // (Иван, 24.12, iPhone: 0.6 после посадки было долго, совсем без паузы — резко). Та же при возврате
        const PAUSE = 0.4;
        const DIVE0 = D ? 1.1 : PAUSE, ZD = 1.3, SMAX = 24, BACK0 = DIVE0 + 3.2, ZB = 0.85, FADE = 0.25;   // Иван, 16.12: возврат чуть быстрее (было 1.2 и 0.3)
        // подпись (Иван, 22.12, все ширины): на входе она на месте; камера пошла в знак — подпись
        // растворяется; знак вернулся и встал — проявляется снова.
        // DIVE0 1.1 (было 0.55) — чтобы на входе её успели прочитать. Телефон и планшет: гаснет вместе с
        // началом движения, не раньше
        const TOUT = D ? DIVE0 - 0.25 : DIVE0, ODUR = TEXT_OUT / 1000, TIN = BACK0 + ZB, TDUR = TEXT_IN / 1000;
        const END = Math.max(BACK0 + ZB + FADE, TIN + TDUR);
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
          fade(title, t < TIN ? 1 - cl((t - TOUT) / ODUR) : (t - TIN) / TDUR, t < TIN);
          if (t >= DIVE0 - 0.05 && video.paused && !video.ended && t < BACK0) { if (D || t - DIVE0 > 0.3) video.currentTime = Math.max(0, t - DIVE0); video.play().catch(() => {}); }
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
          unwatch();
          cancelAnimationFrame(loop);
          video.pause();
          win.style.opacity = "0"; win.style.clipPath = ""; tone.style.opacity = String(REST);
          logo.style.scale = ""; logo.style.transformOrigin = ""; logo.style.visibility = "";
          fade(title, 1);
        };
        cleanups.push(() => { cancelAnimationFrame(loop); video.pause(); video.removeAttribute("src"); logo.style.scale = ""; logo.style.transformOrigin = ""; logo.style.visibility = ""; });

        // начали скроллить вниз: знак, подпись и первый кадр на месте сразу, больше не играет
        let left = false, unwatch = () => {};
        const first = () => { if (still && ended) still.style.backgroundImage = `url(${STILL})`; ended = false; };
        const watch = () => { unwatch(); unwatch = onScrollAway(() => {
          left = started = true;
          first();
          finish();
          back.arm();
        }); };
        watch();
        const back = onReturn(hero, () => {
          left = false; started = true;
          first();
          video.load();   // не перемотка: на iPhone она после конца запускала ролик сама
          prime();
          watch();
          cancelAnimationFrame(loop);
          t0 = performance.now(); loop = requestAnimationFrame(frame);
        }, () => { finish(); first(); });
        cleanups.push(() => { unwatch(); back.off(); });

        // прибытие: полёт из карточки приземлился и ролик готов (или прошло 1,5 с). Телефон и планшет:
        // посадку не ждём, начинаем, как только кейс проступил из полёта (card-in, lib/caseMotion)
        const landed = () => new Promise<void>((res) => {
          const r = document.documentElement;
          const here = () => !r.classList.contains("card-dive") || (!D && r.classList.contains("card-in"));
          if (here()) return res();
          const mo = new MutationObserver(() => { if (here()) { mo.disconnect(); res(); } });
          mo.observe(r, { attributes: true, attributeFilter: ["class"] });
          cleanups.push(() => mo.disconnect());
        });
        // телефон и планшет: ролик не ждём — под ним его же первый кадр, камера уже идёт в знак, пока он
        // догружается (iPhone сам заранее видео не грузит, и ожидание всегда длилось все 1,5 с).
        // Загрузку начинаем пробным запуском: пошло — сразу на паузу, до наезда
        const prime = () => { if (!D) video.play().then(() => { if (left || !loop || performance.now() - t0 < (DIVE0 - 0.05) * 1000) video.pause(); }).catch(() => {}); };
        prime();
        const ready = !D ? Promise.resolve() : new Promise<void>((res) => {
          if (video.readyState >= 3) return res();
          video.addEventListener("canplaythrough", () => res(), { once: true });
          setTimeout(res, 1500);
        });
        Promise.all([landed(), ready]).then(() => {
          if (dead || started) return;
          started = true;
          if (scrollY > 40) { unwatch(); fade(title, 1); return; }   // открыли ниже героя — сразу исходный вид
          t0 = performance.now();
          loop = requestAnimationFrame(frame);
        });
      } else fade(title, 1);
    }

    // ── 2. Липкие сцены ──────────────────────────────────────────────────
    // Секция встаёт под шапкой (sticky); под ней страница едет ещё `screens` экранов; сколько
    // проехал — столько сыграла сцена. Колесо никто не держит, назад отматывается само,
    // клавиши и полоса прокрутки — так же. Следующая секция наезжает поверх вставшей (`over`).
    type Room = { sec: HTMLElement; wrap: HTMLElement; extra: () => number; draw: (p: number) => void; cur: number; toEnd: boolean };
    const rooms: Room[] = [];
    // высокая секция встаёт, когда её низ дошёл до низа окна, но заголовок остаётся виден
    // toEnd (Иван, 22.12, метафоры): встаёт только когда низ секции дошёл до низа окна, при любой высоте окна
    const stickOf = (sec: HTMLElement, toEnd = false) => Math.round(Math.min(HEAD, Math.max(vh() - sec.offsetHeight, toEnd ? -Infinity : HEAD - 90)));
    // телефон и планшет (Иван, 22.12): секция встаёт под шапкой целиком, с заголовком и текстом, и ждёт
    // `screens` экранов прокрутки, пока сцена играет. Встаёт вместе со всем, что ниже: под ней не пустота,
    // а продолжение, которое ждёт своей очереди. atEnd — встать, когда низ секции дошёл до низа окна
    // (если секция выше окна). Всё на sticky: прокрутка своя, нативная, назад отматывается само
    const probe = added(document.createElement("div"));   // высота окна без адресной строки — не скачет по ходу
    Object.assign(probe.style, { position: "fixed", top: "0", width: "0", height: "100svh", visibility: "hidden", pointerEvents: "none" });
    document.body.appendChild(probe);
    const svh = () => probe.offsetHeight || vh();
    type Stop = { wrap: HTMLElement; extra: () => number; top: () => number; draw: (p: number) => void; cur: number };
    const stops: Stop[] = [];
    const stop = (sec: HTMLElement, screens: number, atEnd: boolean, draw: (p: number) => void) => {
      const wrap = document.createElement("div"), body = document.createElement("div"), gap = document.createElement("div");
      sec.before(wrap);
      // только секции кейса: «Наверх», полоса чтения и прочие React-узлы остаются на своих местах
      for (let n: Element | null = sec; n?.classList.contains("figma-page");) { const next: Element | null = n.nextElementSibling; body.appendChild(n); n = next; }
      wrap.append(body, gap);
      cleanups.push(() => { wrap.before(...body.childNodes); wrap.remove(); });
      const extra = () => Math.round(svh() * screens);
      const top = () => (atEnd ? Math.min(HEAD, svh() - sec.offsetHeight) : HEAD);
      // 23.12: на телефоне шапка уезжает вверх, и над стоящей секцией видна полоска 56 px — там
      // продолжается фон самой секции (тёмная «Финальная концепция»), а не белая пустота
      const inked = [sec, ...sec.querySelectorAll<HTMLElement>("div")].find((e) => e.offsetWidth >= innerWidth - 2 && !/^rgba\(.*, 0\)$/.test(getComputedStyle(e).backgroundColor));
      const ink = inked && inked.getBoundingClientRect().top - sec.getBoundingClientRect().top < 2 ? getComputedStyle(inked).backgroundColor : "";
      if (ink) Object.assign(wrap.style, { backgroundImage: `linear-gradient(${ink}, ${ink})`, backgroundRepeat: "no-repeat" });
      const size = () => { body.style.top = `${top()}px`; gap.style.height = `${extra()}px`; if (ink) wrap.style.backgroundSize = `100% ${extra() + HEAD}px`; };
      body.style.position = "sticky";
      size();
      const ro = new ResizeObserver(size); ro.observe(sec); ro.observe(probe);
      cleanups.push(() => ro.disconnect());
      stops.push({ wrap, extra, top, draw, cur: -1 });
    };
    onFrame.push(() => {
      for (const r of stops) {
        const p = cl((r.top() - r.wrap.getBoundingClientRect().top) / r.extra());
        if (Math.abs(p - r.cur) > 1e-4) { r.cur = p; r.draw(p); }
      }
    });
    const pin = (sec: HTMLElement | undefined, screens: number, draw: (p: number) => void, over = 0, toEnd = false) => {   // Иван, 15.12: без наезда секций друг на друга
      if (!sec) return null;
      const wrap = document.createElement("div"), next = sections[sections.indexOf(sec) + 1] ?? null;
      sec.before(wrap); wrap.appendChild(sec); wrap.dataset.pin = "1";
      if (sec.style.marginTop) { wrap.style.marginTop = sec.style.marginTop; sec.style.marginTop = ""; }   // наезд предыдущей — на обёртку
      cleanups.push(() => { wrap.before(sec); wrap.remove(); });
      const extra = () => Math.round(vh() * screens), ov = () => Math.round(vh() * over);
      const size = () => {
        sec.style.top = `${stickOf(sec, toEnd)}px`;
        wrap.style.height = `${sec.offsetHeight + extra() + ov()}px`;
        const nt = next && (next.parentElement?.dataset.pin ? next.parentElement : next);
        if (nt && ov()) nt.style.marginTop = `${-ov()}px`;
      };
      setStyle(sec, { position: "sticky" });
      size();
      const ro = new ResizeObserver(size); ro.observe(sec);
      addEventListener("resize", size);
      cleanups.push(() => { ro.disconnect(); removeEventListener("resize", size); });
      const room: Room = { sec, wrap, extra, draw, cur: -1, toEnd };
      rooms.push(room);
      return room;
    };
    onFrame.push(() => {
      for (const r of rooms) {
        const wt = r.wrap.getBoundingClientRect().top, sk = stickOf(r.sec, r.toEnd);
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
        { img: met.querySelector<HTMLImageElement>("img[src*='mikulich-silhouette-']"), photo: P + "silhouette-photo.webp", base: P + "silhouette-base.webp", line: P + "silhouette-line.png" },
        { img: met.querySelector<HTMLImageElement>("img[src*='mikulich-initials-']"), photo: P + "initials-photo.webp", base: P + "initials-base.webp", line: P + "initials-line.png" },
      ];
      const strokes: (Stroke | null)[] = [null, null];
      const dims: (HTMLImageElement | null)[] = [null, null];
      const prog = [0, 0];
      // Иван, 16.12: на входе — исходные фото; секция встала — они затемняются, и уже потом рисуется обводка
      // Иван, 21.12, телефон и планшет: карточка встала — сначала цветное фото (первые 18 %),
      // потом затемнение и прорисовка
      // Иван, 22.12, десктоп: докрутили до низа секции — ещё чуть-чуть цветное фото (12 %), потом затемнение
      const [D0, D1, S0, S1] = D ? [0.12, 0.22, 0.24, 0.9] : [0.18, 0.34, 0.36, 0.92];
      const drawOne = (i: number, p: number) => {
        prog[i] = p;
        const d = dims[i], s = strokes[i];
        if (d) d.style.opacity = String(sm(D0, D1, p));
        if (s) paintStroke(s, io(cl((p - S0) / (S1 - S0))));
      };
      const draw = (p: number) => { drawOne(0, p); drawOne(1, p); };
      cards.forEach((c, i) => {
        const img = c.img;
        // на десктопе карточка — абсолютный блок; на телефоне и планшете слой кладём в родителя картинки
        const box = (D ? img?.offsetParent : img?.parentElement) as HTMLElement | null;
        if (!img || !box) return;
        if (!D && getComputedStyle(box).position === "static") setStyle(box, { position: "relative" });
        loadStroke(c.line).then((s) => {
          if (!s || dead) return;
          const pre = new Image(); pre.src = c.photo; new Image().src = c.base;
          pre.decode().catch(() => {}).then(() => {
            if (dead) return;
            // object-fit: на телефоне карточка квадратная, кадр 880 × 964 вписывается так же, как фото
            Object.assign(s.cv.style, { position: "absolute", pointerEvents: "none", objectFit: "cover" });
            if (!D) setStyle(img, { objectFit: "cover" });
            // затемнённый кадр — отдельным слоем поверх исходного фото, прозрачность по скроллу
            const dim = document.createElement("img");
            dim.src = c.base; dim.alt = ""; dim.setAttribute("aria-hidden", "true");
            const ci = getComputedStyle(img);
            Object.assign(dim.style, { position: "absolute", pointerEvents: "none", opacity: "0", objectFit: D ? ci.objectFit : "cover", objectPosition: ci.objectPosition, borderRadius: ci.borderRadius, maxWidth: "none" });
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
            s.last = -1; drawOne(i, prog[i]);
          });
        });
      });
      // Иван, 22.12: запас прокрутки как у финальной концепции — два резких скролла пролетали секцию
      if (D) pin(met, 2.6, draw, 0, true);
      // планшет: карточки в ряд — играют обе
      else if (!M) stop(met, 1.3, true, draw);
      // телефон: сначала секция стоит под шапкой и играет девушка; потом доезжаем до низа секции —
      // девушка ещё видна сверху, и играет доктор
      else { stop(met, 1.1, false, (p) => drawOne(0, p)); stop(met, 1.1, true, (p) => drawOne(1, p)); }
    }

    // ── 2б. Эскизы: 9 вариантов, отбор ───────────────────────────────────
    // Иван, 15.12 (макет в Figma 70:3266): раскладка и размеры логотипов — как в макете
    // Иван, 22.12: отбор по скроллу. Низ секции дошёл до низа окна — она
    // стоит и ждёт, пока отбор доиграет (на десктопе тоже). Эскизы проступают ряд за рядом слева направо,
    // как из-под карандаша; когда видны все девять, восемь бледнеют, а у выбранного обводится рамка.
    // Назад — отматывается. Итог тот же, что был без анимации
    type Cell = { el: HTMLElement; col: number; chosen: boolean };
    const sketchScene = (cells: Cell[], frame: (k: number) => void, room: HTMLElement) => {
      const REST_C = [115, 123, 127], DARK_C = [6, 24, 30];
      const ink = (h: number) => `rgb(${REST_C.map((v, i) => Math.round(v + (DARK_C[i] - v) * h)).join(", ")})`;
      const cur = cells.map(() => -1); let pick = -1, loop = 0, last = 0;
      const goal = cells.map(() => 0); let pickGoal = 0;
      // Иван, 24.12: на телефоне один свайп проигрывает весь отбор, и рамка с увеличением вспыхивали. Там
      // отбор идёт пружиной без отскока: мягко трогается и мягко встаёт, предельная скорость — как на десктопе
      let vel = 0;
      const soft = () => innerWidth < 600, W0 = 5.5;
      const paint = () => {
        cells.forEach((c, i) => {
          const k = cur[i], e = -12 + 112 * k;   // мягкий край 12 % ширины
          const m = k >= 1 ? "" : `linear-gradient(90deg, #000 ${e.toFixed(1)}%, transparent ${(e + 12).toFixed(1)}%)`;
          c.el.style.maskImage = m; c.el.style.webkitMaskImage = m;
          c.el.style.color = ink(c.chosen ? 0.55 + 0.45 * pick : 0.55 * (1 - pick));
        });
        frame(soft() ? pick : cl((pick - 0.15) / 0.85));
      };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000), f = 1 - Math.exp(-dt / 0.16); last = now;
        let rest = true;
        const go = (v: number, to: number) => { const n = v + (to - v) * f; if (Math.abs(to - n) < 0.002) return to; rest = false; return n; };
        cells.forEach((_, i) => { cur[i] = go(cur[i], goal[i]); });
        // рамка ждёт, пока проступят все: после резкого скролла порядок тот же
        const to = Math.min(...cur) > 0.9 ? pickGoal : Math.min(pickGoal, pick);
        if (soft()) {
          const x = pick - to, t = vel + W0 * x, e = Math.exp(-W0 * dt);
          pick = to + (x + t * dt) * e; vel = (vel - W0 * t * dt) * e;
          if (pick <= 0 || pick >= 1) { pick = cl(pick); vel = 0; }
          if (Math.abs(pick - to) < 0.002 && Math.abs(vel) < 0.02) { pick = to; vel = 0; } else rest = false;
        } else pick = go(pick, to);
        if (pick !== pickGoal) rest = false;
        paint();
        loop = rest ? 0 : requestAnimationFrame(step);
      };
      let held = 0;
      const hold = (p: number) => { held = p; };
      if (D) pin(room, 2.6, hold, 0, true);   // Иван, 22.12: запас как у метафор и финальной концепции
      else stop(room, 1.2, true, hold);
      onFrame.push(() => {
        const H = vh(), tops = cells.map((c) => c.el.getBoundingClientRect().top);
        cells.forEach((c, i) => { goal[i] = Math.max(cl((0.98 * H - tops[i] - c.col * 0.04 * H) / (0.12 * H)), cl(held / 0.06)); });
        pickGoal = cl((held - 0.08) / 0.5);
        if (pick < 0) { goal.forEach((g, i) => { cur[i] = g; }); pick = pickGoal; paint(); return; }
        if (!loop && (pick !== pickGoal || cur.some((v, i) => v !== goal[i]))) { last = performance.now(); loop = requestAnimationFrame(step); }
      });
      cleanups.push(() => cancelAnimationFrame(loop));
    };
    const sk = find("sketch");
    const skBox = sk && D ? [...sk.querySelectorAll<HTMLElement>("div")].find((d) => d.style.flexDirection === "column" && d.style.gap === "80px") : null;
    // телефон и планшет (Иван, 17.12): те же 9 эскизов, что на десктопе, сеткой по ширине — на планшете
    // 3 × 3 с выбранным в центре, на телефоне по два в ряд и выбранный последним, крупно. Как на
    // десктопе — без анимации, сразу итог: выбранный тёмный, на плашке выделения
    const pic = sk && !D ? sk.querySelector<HTMLElement>("div[style*='8a24d2f566bd']") : null;
    const skOld = pic && (M ? pic.parentElement : pic.parentElement?.parentElement);
    if (sk && skOld) {
      setStyle(skOld, { display: "none" });
      const CHOSEN = 7;
      // Иван, 21.12: на телефоне выбранный — посередине, между четырьмя сверху и четырьмя снизу
      const others = ORDER.filter((n) => n !== CHOSEN);
      const order = M ? [...others.slice(0, 4), CHOSEN, ...others.slice(4)] : ORDER;
      const grid = document.createElement("div");
      Object.assign(grid.style, { alignSelf: "stretch", width: "100%", maxWidth: M ? "480px" : "860px", margin: "0 auto",
        display: "grid", gridTemplateColumns: M ? "1fr 1fr" : "1fr 1fr 1fr", columnGap: M ? "12px" : "24px", rowGap: M ? "20px" : "28px" });
      const inners: { el: HTMLElement; chosen: boolean }[] = [], scene: Cell[] = [];
      let frame: (k: number) => void = () => {};
      order.forEach((n, i) => {
        const chosen = n === CHOSEN;
        const cell = document.createElement("div");
        Object.assign(cell.style, { position: "relative", aspectRatio: `${CW} / ${CH}` });
        if (chosen && M) Object.assign(cell.style, { gridColumn: "1 / -1" });   // Иван, 22.12: выбранный — во всю ширину, вровень с боковыми отступами
        if (chosen) {
          const plate = document.createElement("div");
          Object.assign(plate.style, { position: "absolute", inset: M ? "0" : "-2px -6px", pointerEvents: "none" });
          const outline = selection(plate);
          // на телефоне выбранный ещё и подрастает до полной ширины
          frame = (k) => { outline(k); if (M) cell.style.scale = String(0.8 + 0.2 * smooth(k)); };
          cell.appendChild(plate);
        }
        const inner = document.createElement("div");
        Object.assign(inner.style, { position: "absolute", left: "0", top: "0", width: `${CW}px`, height: `${CH}px`, transformOrigin: "0 0" });
        inner.appendChild(conceptArt(n));
        cell.appendChild(inner); inners.push({ el: inner, chosen });
        grid.appendChild(cell);
        // на телефоне выбранный занимает свой ряд — пятый по счёту
        scene.push({ el: inner, col: M ? (chosen ? 0 : (i > 4 ? i - 1 : i) % 2) : i % 3, chosen });
      });
      skOld.after(added(grid));
      // Иван, 22.12: от 560 до 799 (768) варианты крупнее, поля вокруг них меньше, и всё вместе с заголовком —
      // в один экран: ширину сетки G считаем от свободной высоты (высота сетки ≈ 1.179 G + 52)
      const fit = () => {
        const avail = (grid.parentElement as HTMLElement).clientWidth, big = M && innerWidth >= 560;
        if (M) {
          const free = svh() - HEAD - (sk.offsetHeight - grid.offsetHeight);
          Object.assign(grid.style, { maxWidth: big ? `${Math.floor(Math.min(avail, Math.max(480, (free - 52) / 1.179)))}px` : "480px",
            columnGap: big ? "24px" : "12px", rowGap: big ? "18px" : "20px" });
        }
        inners.forEach(({ el, chosen }) => {
          const cell = el.parentElement as HTMLElement, ch = big ? (chosen ? 140 : 128) : CH;
          Object.assign(cell.style, { aspectRatio: `${CW} / ${ch}` });
          if (M && chosen) Object.assign(cell.style, { width: big ? "80%" : "100%", justifySelf: "center" });
          const k = cell.offsetWidth / CW;
          el.style.transform = `translate(0, ${(-k * (CH - ch) / 2).toFixed(2)}px) scale(${k.toFixed(4)})`;
        });
      };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(sk); ro.observe(probe); cleanups.push(() => ro.disconnect());
      sketchScene(scene, frame, sk);
    }
    if (sk && skBox) {
      const rootSk = sk.firstElementChild as HTMLElement;
      setStyle(rootSk, { height: "auto", padding: "80px 128px 88px 128px" });
      setStyle(skBox, { display: "none" });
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
      // плашка выбранного эскиза: белая, рамка выделения как в Figma. Иван, 16.12: прямоугольник без
      // скругления и тени. 0.973 — масштаб выбранного со знаком, согласован 15.12
      const [vx, vy, vw, vh2] = VIS[C], SC = 0.973;
      const pw = Math.max(332, vw + 24), ph = Math.max(178, vh2 + 4);
      const plate = document.createElement("div");
      Object.assign(plate.style, { position: "absolute", left: `${vx + vw / 2 - pw / 2}px`, top: `${vy + vh2 / 2 - ph / 2}px`,
        width: `${pw}px`, height: `${ph}px`, pointerEvents: "none", transform: `scale(${SC})` });
      grid.appendChild(plate);
      const scene = ORDER.map((n, i): Cell => {
        const [px, py, ps] = PLACE[i], c = document.createElement("div");
        Object.assign(c.style, { position: "absolute", left: `${px}px`, top: `${py}px`, width: `${CW}px`, height: `${CH}px`,
          transformOrigin: i === C ? `${vx + vw / 2 - px}px ${vy + vh2 / 2 - py}px` : "0 0", transform: `scale(${i === C ? ps * SC : ps})` });
        c.appendChild(conceptArt(n));
        grid.appendChild(c);
        return { el: c, col: i % 3, chosen: i === C };
      });
      skBox.after(added(grid));
      sketchScene(scene, selection(plate), sk);
    }

    // ── 2в. Финальная концепция: построение, как в начале трейлера ────────
    const fin = find("final");
    // телефон и планшет: картинка концепции — блок с фоном c58881…
    const finBox = D ? fin?.querySelector<HTMLElement>("[data-lightbox] > div") : fin?.querySelector<HTMLElement>("div[style*='c58881612f8b']");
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
      // телефон (Иван, 23.12): знак как можно крупнее — имя почти во всю ширину экрана, линии сетки уходят
      // за края; метки 1x по бокам на экран уже не помещаются, их срезаем, верхние остаются
      const slot = finBox.parentElement as HTMLElement;
      if (mode === "m") setStyle(slot, { alignSelf: "center", flexShrink: "0", width: "max(100%, min(calc((100vw - 28px) / 0.872), 620px))", borderRadius: "0" });
      const fitStroke = () => { lab.el.style.clipPath = finBox.offsetWidth > innerWidth ? "inset(0 6.2%)" : ""; const k = finBox.offsetWidth / IW * 2.219; outl.forEach((o) => o.e.setAttribute("stroke-width", String(1.6 / k))); };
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
      if (D) pin(fin, 2.6, draw);
      // Иван, 22.12: секция встаёт под шапкой, заголовок и текст остаются, под ними строится знак
      else stop(fin, 2, true, draw);
    }

    // ── 2г. Использование в контексте: ролик визитки из трейлера по кнопке ──
    // Иван, 15.12: перед визитками и формой — блок с Play, как трейлер в Autotor. Кадр покоя —
    // тёмный знак DM; нажал — визитка, QR, переход к Инстаграму и до конца трейлера (13 с); в конце
    // 0,4 с на последнем кадре и обратно к кадру покоя с Play
    const ctx = find("context");
    if (ctx) cleanups.push(mountPlayer(ctx, mode));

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
            const fade = W < 600 ? "linear-gradient(#000 40%, transparent 86%)" : "";
            sv.style.maskImage = fade; sv.style.setProperty("-webkit-mask-image", fade);
            const el = (tag: string, at: Record<string, string | number>, parent: Element = sv) => {
              const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, String(v))); parent.appendChild(e); return e;
            };
            // Иван, 22.12: рисунок прижат к верхнему краю секции — линия над грудью в макете кончается ровно там,
            // дорисовывать её не надо. Телефон: пропорции как на десктопе, чуть правее, книзу растворяется
            const phone = W < 600, k = H / 520, kr = phone ? (H * 0.88) / 597 : k, dy = D ? 0 : -3 * kr;
            const rr = root.getBoundingClientRect();
            const ls = texts.filter((t) => t.offsetHeight).map((t) => t.getBoundingClientRect().left - rr.left);
            const tl = ls.length ? Math.min(...ls) : 339.5 * k;
            const dash = { fill: "none", stroke: phone ? "#a3b3c1" : "#788591", "stroke-opacity": phone ? 0.42 : 0.33, "stroke-linecap": "round",
              "stroke-width": (1.8 / k).toFixed(3), "stroke-dasharray": `${(9 / k).toFixed(2)} ${(7 / k).toFixed(2)}` };
            const put = (list: V[], at: string, extra: Record<string, string | number> = {}) => {
              const g = el("g", { transform: at, ...extra });
              list.forEach(([m, d]) => el("path", { d, transform: `matrix(${m.join(" ")})`, ...dash }, g));
            };
            // Иван, 21.12: на узком телефоне — только пунктирный силуэт со стрелками; от 600 — весь рисунок, как на десктопе
            if (!phone) put(LEFT, `translate(${(tl - 297 * k).toFixed(1)} 0) scale(${k.toFixed(4)})`, { opacity: 0.64 });   // Иван, 16.12: центр круга с крестом — на левом крае текста
            const right = `translate(${(W - (phone ? 1672 : 1703) * kr).toFixed(1)} ${dy.toFixed(1)}) scale(${kr.toFixed(4)})`;
            put(RIGHT, right);
            const ga = el("g", { transform: right });
            ARROWS.forEach(([m, c, L, bd, h1, h2, a1, a2], i) => el("path", { d: arrowPath(L, bd, h1, h2, a1, a2, i + 1), transform: `matrix(${m.join(" ")})`,
              fill: phone ? "rgba(163, 179, 193, .5)" : `rgb(${c})`, stroke: "none" }, ga));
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
        // на телефоне и планшете полоса въезжает быстрее — к 40 % окна, чтобы текст не читался обрезанным
        target = cl((vh() - concl.getBoundingClientRect().top) / (vh() * (D ? 0.6 : 0.4)));
        if (cur < 0) { cur = target; paint(); return; }
        if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
      });
      cleanups.push(() => cancelAnimationFrame(loop));
    }

    kick();
    return () => cleanups.reverse().forEach((f) => f());
  }, [mode]);

  return null;
}
