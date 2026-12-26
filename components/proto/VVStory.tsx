"use client";

/*
 * ПРОБА (локально, 11.12.2026, по просьбе Ивана): сценарий страницы VV Foundations.
 * Работает поверх сгенерированной разметки — ничего в ней не переставляет, только
 * навешивает стили, пару canvas и анимации. Только десктоп (от 1280), не при
 * prefers-reduced-motion. Движение взято из трейлера карточки VV (Animation/vv).
 *
 *  1. Герой: кит оживает, как в начале трейлера; надпись загорается неоновой вывеской,
 *     подпись поднимается из маски. Один скролл вниз — герой уезжает вверх (надписи гаснут),
 *     Обзор доезжает до шапки. Скролл вверх от Обзора — обратно к герою.
 *  2. Описание задачи (слева) и Заключение (справа) выезжают сбоку; пока выезжают, на полосе
 *     рисуются линии кита, потом кит дышит. Текст не трогаем. Колесо над полосой медленнее.
 *  3. Сцены: Архитектура токенов, Применение токенов, Библиотека иконок. Секция встаёт под
 *     шапкой и стоит, пока прокрутка идёт по её «комнате»; анимация — функция от места в
 *     комнате, поэтому играет и вперёд, и назад. Один жест колесом проводит всю сцену:
 *     страница сама доезжает до конца комнаты (или до начала — вверх), как Final screens
 *     в EazyChange. Следующая секция наезжает на вставшую.
 * Остальные секции — обычная прокрутка.
 *
 * Телефон и планшет (< 1280, 17.12): то же самое, только скролл нативный — колесо никто не
 * фильтрует и страницу никто не довозит. Герой, полосы, три «липкие сцены» (короче: экран-полтора
 * пути, а не три). Пирамида и выноски берут разметку десктопа (она есть в странице, просто скрыта)
 * и ставят её уменьшенной на место плоской картинки из макета телефона/планшета. Секция выше
 * экрана не залипает — играет по положению на экране. Сменился брейкпоинт — сценарий
 * пересобирается заново.
 */
import { useEffect, useState } from "react";
import { glideTo, holdPage, jumpTo, scrollTarget, setWheelFilter } from "@/components/SmoothScroll";
import { makeWhale, type Box } from "@/lib/vv/whale";
import { TEXT_IN, TEXT_OUT, textIn, textOut } from "@/lib/heroText";
import { onReturn, onScrollAway } from "@/lib/heroWatch";

let HEAD = 80;   // высота шапки: 80 на десктопе, 56 на телефоне и планшете
const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const eOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
const back = (x: number) => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (i: number) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const sine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

const NAMES: Record<string, string[]> = {
  problem: ["описание задачи", "problem statement"],
  arch: ["архитектура токен", "vv foundations token architecture"],
  usage: ["применение токенов", "token usage"],
  icons: ["библиотека иконок", "icon library"],
  conclusion: ["заключение", "conclusion"],
};

// до запуска сценария надпись героя не показываем, иначе она мелькнёт и погаснет перед
// неоновым зажиганием. Если скрипт не запустится, надпись появится сама через 2,5 с
// герой в разметке — три варианта подряд: телефон, планшет, десктоп
const PRE = `@media (prefers-reduced-motion: no-preference) {
  @keyframes vvs-show { to { opacity: 1; } }
  html:not(.vvs) main > .figma-page:is(:nth-of-type(1), :nth-of-type(2), :nth-of-type(3)) :is(p, h1) { opacity: 0; animation: vvs-show .3s 2.5s forwards; }
}
/* телефон, планшет (Иван, 22.12: «скачок картинки» при загрузке): плоская картинка кита из макета
   крупнее и стоит иначе, чем живой кит. До запуска сценария её не показываем — первым сразу
   проявляется живой. Сценарий не запустился — картинка появится сама */
@media (max-width: 1279.98px) and (prefers-reduced-motion: no-preference) {
  html:not(.vvs) main > .figma-page:is(:nth-of-type(1), :nth-of-type(2)) span:has(> svg image) { opacity: 0; animation: vvs-show .3s 2.5s forwards; }
}`;

/** Стили до запуска сценария. Ставится перед секциями, чтобы успеть до первой отрисовки героя */
export function VVHeroPre() {
  return <style>{PRE}</style>;
}

const bpOf = () => (innerWidth < 640 ? 0 : innerWidth < 800 ? 0.5 : innerWidth < 1280 ? 1 : 2);   // 0.5 — планшет 768: вёрстка телефонная, места больше

/** a line of text rising out of its own mask: k 0 — hidden below, 1 — in place */
const maskIn = (el: HTMLElement | null | undefined, k: number) => {
  if (!el) return;
  const e = eOut(k);
  el.style.clipPath = e >= 1 ? "" : `inset(-20% -5% ${(100 * (1 - e)).toFixed(1)}% -5%)`;
  el.style.translate = e >= 1 ? "" : `0 ${(28 * (1 - e)).toFixed(1)}px`;
};

/** where the reader left the page (phones, tablets): Back near the bottom needs it, see fingerScene */
let leftY = 0;

export default function VVStory() {
  // сценарий собран под разметку своего брейкпоинта; окно перешло через 800 или 1280 — собрать заново
  const [bp, setBp] = useState(-1);
  useEffect(() => {
    const on = () => setBp(bpOf());
    on(); addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  useEffect(() => {
    if (bp < 0) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const TOUCH = bp < 2, PHONE = bp < 1, SMALL = bp === 0;   // SMALL — телефон, без планшета 768
    HEAD = TOUCH ? 56 : 80;
    const cleanups: (() => void)[] = [];
    let dead = false;
    cleanups.push(() => { dead = true; });
    // телефон, планшет, «Назад»: браузер уже поставил страницу на место. Пока сцены меняют её длину, он не должен
    // сдвигать её следом; а если место было у самого низа и ещё не помещалось — fingerScene доводит до него сама
    const html = document.documentElement, y0 = scrollY, short = y0 > 0 && y0 >= html.scrollHeight - innerHeight - 2;
    if (TOUCH) {
      html.style.overflowAnchor = "none";
      let frames = 0, id = 0;
      const settle = () => { if (++frames < 4) id = requestAnimationFrame(settle); else html.style.overflowAnchor = ""; };
      id = requestAnimationFrame(settle);
      cleanups.push(() => { cancelAnimationFrame(id); html.style.overflowAnchor = ""; });
    }
    // скрипт пришёл позже 2.5 с, и надпись героя уже показалась сама (VVHeroPre): она остаётся на месте,
    // не гаснет и не загорается второй раз (22.12, так же в Pot и Autotor)
    const seen = [...document.querySelectorAll<HTMLElement>("main > .figma-page h1, main > .figma-page p")].find((e) => e.offsetParent);
    const late = !document.documentElement.classList.contains("vvs") && performance.now() > 2500 && !!seen
      && seen.getAnimations().some((a) => (a as CSSAnimation).animationName === "vvs-show") && Number(getComputedStyle(seen).opacity) > 0;
    document.documentElement.classList.add("vvs");
    cleanups.push(() => document.documentElement.classList.remove("vvs"));

    const sections = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((e) => e.offsetParent);
    const find = (key: string) => sections.find((s) => { const t = (s.innerText || "").trim().toLowerCase(); return NAMES[key].some((n) => t.startsWith(n)); });
    // на телефоне высота окна прыгает, когда прячется адресная строка: пути сцен от этого не должны
    // меняться, поэтому высоту берём заново только при смене ширины (поворот)
    let VH = innerHeight, VW = innerWidth;
    const vh = () => { if (!TOUCH) return innerHeight; if (innerWidth !== VW) { VW = innerWidth; VH = innerHeight; } return VH; };
    const top = (el: Element) => el.getBoundingClientRect().top;
    const pageTop = (el: Element) => el.getBoundingClientRect().top + scrollY;
    const hero = sections[0], overview = sections[1];
    const problem = find("problem"), arch = find("arch"), usage = find("usage"), icons = find("icons"), conclusion = find("conclusion");
    if (!hero || !overview) return;
    const restore: [HTMLElement, string][] = [];
    const setStyle = (el: HTMLElement, css: Partial<CSSStyleDeclaration>) => { restore.push([el, el.getAttribute("style") || ""]); Object.assign(el.style, css); };
    cleanups.push(() => restore.reverse().forEach(([el, s]) => el.setAttribute("style", s)));
    const pageBg = (e: HTMLElement) => { const r = e.firstElementChild as HTMLElement | null; const c = r ? getComputedStyle(r).backgroundColor : ""; return c && c !== "rgba(0, 0, 0, 0)" ? c : "#fff"; };
    const added = (el: Element) => { cleanups.push(() => el.remove()); return el; };
    // каждая секция в разметке — три варианта подряд (телефон, планшет, десктоп); десктопный
    // скрыт, но лежит в странице — с него на телефоне и планшете берём пирамиду и выноски
    const allPages = [...document.querySelectorAll<HTMLElement>("main > .figma-page")];
    const deskOf = (sec: HTMLElement | undefined) => { const i = sec ? allPages.indexOf(sec) : -1; return i < 0 ? undefined : allPages[i - (i % 3) + 2]; };
    // десктопный блок w×h ставится уменьшенным на место плоской картинки slot (не крупнее 1:1);
    // возвращает текущий масштаб
    // fit — телефон: l…r — какая часть блока по ширине видна (во всю ширину места), up и under — запас сверху и снизу, px
    const mount = (slot: HTMLElement, clone: HTMLElement, w: number, h: number, { l = 0, r = w, up = 0, under = 0 } = {}) => {
      setStyle(slot, { aspectRatio: "auto", width: "100%", maxWidth: `${w}px`, position: "relative", overflow: "visible", backgroundImage: "none", alignSelf: "center" });
      [...slot.children].forEach((c) => setStyle(c as HTMLElement, { display: "none" }));
      Object.assign(clone.style, { position: "absolute", left: "50%", top: `${up}px`, width: `${w}px`, height: `${h}px`, margin: "0", transformOrigin: "50% 0" });
      clone.querySelectorAll("img").forEach((im) => { im.loading = "eager"; });
      slot.appendChild(added(clone));
      let k = 1;
      const fit = () => {
        k = Math.min(1, slot.clientWidth / (r - l));
        clone.style.transform = `translateX(calc(-50% + ${((w - l - r) / 2) * k}px)) scale(${k})`;
        slot.style.height = `${Math.round(h * k) + up + under}px`;
      };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(slot.parentElement!); cleanups.push(() => ro.disconnect());
      return () => k;
    };

    // ── общий цикл ───────────────────────────────────────────────────────
    const onFrame: ((now: number) => boolean)[] = [];   // вернула true — нужен следующий кадр
    let raf = 0;
    const tick = (now: number) => {
      raf = 0;
      let more = false;
      for (const f of onFrame) if (f(now)) more = true;
      if (more && !dead) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick, { passive: true });
    cleanups.push(() => { removeEventListener("scroll", kick); removeEventListener("resize", kick); cancelAnimationFrame(raf); });

    // все секции после героя едут поверх тех, что встали
    const mainEl = hero.parentElement!;
    setStyle(mainEl, { overflowX: "clip" });           // уехавшие за край полосы не дают горизонтальной прокрутки
    sections.forEach((s, i) => setStyle(s, { position: "relative", zIndex: String(i + 1), background: pageBg(s) }));

    // ── 1. Герой ─────────────────────────────────────────────────────────
    const heroRoot = hero.firstElementChild as HTMLElement;
    const whaleSpan = [...heroRoot.querySelectorAll<HTMLElement>("span")].find((s) => s.querySelector("svg image"));
    const ps = [...heroRoot.querySelectorAll<HTMLElement>("p, h1, h2, h3")];
    const titleBox = ps[0]?.parentElement as HTMLElement | undefined;     // VV + Foundations
    const subtitle = ps.find((p) => p.parentElement !== titleBox);
    const heroText = titleBox?.parentElement as HTMLElement | undefined;
    const letters: HTMLElement[] = [];
    if (titleBox) {
      ps.filter((p) => p.parentElement === titleBox).forEach((p) => {
        setStyle(p, { whiteSpace: "nowrap" });   // буквы по отдельности не должны переносить слово (телефон)
        const txt = p.textContent || ""; const orig = p.innerHTML;
        p.textContent = "";
        [...txt].forEach((ch) => { const s = document.createElement("span"); s.textContent = ch; s.style.display = "inline-block"; if (!late) s.style.opacity = "0"; p.appendChild(s); letters.push(s); });
        cleanups.push(() => { p.innerHTML = orig; });
      });
    }
    if (subtitle) setStyle(subtitle, late ? {} : { opacity: "0" });
    if (heroText) setStyle(heroText, { overflow: "visible" });   // блок из макета режет по краю: подпись, пока поднимается на место, теряла низ букв
    let whale: ReturnType<typeof makeWhale> | null = null;
    let heroStill = false, stillAt = 0;   // вступление прервано прокруткой: кит и надпись стоят; stillAt — на каком кадре кит
    if (whaleSpan) {
      const wcv = document.createElement("canvas");
      // холст проявляется поверх неподвижной картинки кита, потом картинку прячем
      Object.assign(wcv.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none", opacity: "0", transition: "opacity .35s ease-out" });
      (heroRoot.firstElementChild as HTMLElement).after(added(wcv));
      requestAnimationFrame(() => { wcv.style.opacity = "1"; });
      whale = makeWhale(wcv);
      const fit = () => {
        const r = heroRoot.getBoundingClientRect(), b = whaleSpan.getBoundingClientRect();
        whale!.size(r.width, r.height, { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height });
        if (heroStill) whale!.paint(stillAt);   // смена размера стирает холст, а кадры уже не идут
      };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(heroRoot); cleanups.push(() => ro.disconnect());
      // телефон, планшет: картинка не совпадает с живым китом — прячем сразу, без наложения
      if (TOUCH) setStyle(whaleSpan, { visibility: "hidden" });
      else {
        const hideAt = window.setTimeout(() => setStyle(whaleSpan, { visibility: "hidden" }), 400);
        cleanups.push(() => clearTimeout(hideAt));
      }
    }
    let t0 = performance.now() - (late ? 2200 : 0);   // надпись уже горит — вступление играет один кит, с конца
    // вернулись к герою — вступление играет заново, как в трейлере: кит вздрагивает, надпись загорается
    // Иван, 23.12: начали скроллить вниз — вступление сразу прерывается: кит как до касания,
    // надпись и подпись на месте (дальше они гаснут вместе с уходящим героем, как и раньше)
    let unwatch = () => {};
    let again = false;   // повтор: подпись сейчас стоит и сначала растворяется
    let lastTw = 0;   // последний нарисованный кадр кита
    const watchHero = () => {
      unwatch();
      unwatch = onScrollAway(() => {
        heroStill = true;
        // надпись уже горит, кит только дотягивается до покоя — замирает где есть: возврат к первому
        // кадру был бы рывком
        const t = (performance.now() - t0) / 1000;
        stillAt = t < 3.5 ? 0 : lastTw;
        whale?.paint(stillAt);
        letters.forEach((l) => { l.style.opacity = "1"; l.style.textShadow = ""; });
        if (titleBox) { titleBox.style.translate = ""; titleBox.style.filter = ""; }
        if (subtitle) { subtitle.style.opacity = ""; subtitle.style.translate = ""; }
        back.arm();
      });
    };
    watchHero();
    // доехали до героя и остановились (Иван, 23.12: одно правило на все кейсы)
    const back = onReturn(hero, () => replayHero());
    cleanups.push(() => { unwatch(); back.off(); });
    const replayHero = () => {
      heroStill = false; t0 = performance.now();
      watchHero();
      letters.forEach((l) => { l.style.opacity = "0"; l.style.textShadow = ""; });
      again = true;
      kick();
    };
    const NEON: [number, number][] = [[0, 0], [0.06, 1], [0.1, 0.08], [0.17, 0.7], [0.21, 0.04], [0.3, 1], [0.36, 0.35], [0.42, 1], [0.55, 0.75], [0.6, 1]];
    onFrame.push((now) => {
      const t = (now - t0) / 1000;
      const visible = hero.getBoundingClientRect().bottom > HEAD + 2;
      // Иван, 12.12 (видео 14.52): кит играет только вступление и замирает — без постоянного «дыхания»
      // и волн света. Время после вступления плавно тормозит до остановки, без рывка
      const tw = t < 2.2 ? t : 2.2 + 1.2 * (1 - Math.exp(-(t - 2.2) / 1.2));
      if (t >= 9) unwatch();   // кит встал сам: прокрутка его уже не трогает
      if (!heroStill && whale && visible && t < 9) { lastTw = tw; whale.paint(tw); }
      // надпись: неоновая вывеска, буквы зажигаются сами, с неровными вспышками и ореолом
      const x = t + 0.25, glowEnd = 1 - sm(1.12, 1.45, x);
      if (!heroStill && x < 2) letters.forEach((s, i) => {
        const t1 = 0.8 + rnd(i) * 0.22, dur = 0.3 + rnd(i + 41) * 0.12, u = (x - t1) / dur;
        let o = 0; if (u >= 1) o = 1; else if (u >= 0) for (const [tt, vv] of NEON) if (u >= tt) o = vv;
        const g = o * (0.55 + 0.45 * (u > 0 && u < 1 ? 1 : glowEnd)) * Math.max(glowEnd, u < 1 ? 1 : 0);
        s.style.opacity = o.toFixed(3);
        s.style.textShadow = g > 0.01 ? `0 0 ${6 * g}px rgba(255,255,255,${0.9 * g}), 0 0 ${18 * g}px rgba(157,180,255,${0.8 * g}), 0 0 ${42 * g}px rgba(55,109,249,${0.75 * g})` : "";
      });
      if (!heroStill && titleBox && x < 2) {
        const gq = Math.floor(x * 30), active = x > 0.8 && x < 1.15;
        const jit = active && rnd(gq) > 0.6 ? (rnd(gq + 7) - 0.5) * 6 : 0, ca = active && rnd(gq + 3) > 0.7;
        titleBox.style.translate = jit ? `${jit.toFixed(1)}px 0` : "";
        titleBox.style.filter = ca ? "drop-shadow(2px 0 0 rgba(255,60,120,.55)) drop-shadow(-2px 0 0 rgba(60,180,255,.55))" : "";
      }
      // подпись — как в Ostral: растворяется и проявляется, без маски (Иван, 23.12; lib/heroText)
      if (!heroStill && subtitle && t < 2.2) Object.assign(subtitle.style, again && t < 1.35 ? textOut((t * 1000) / TEXT_OUT) : textIn(((t - 1.35) * 1000) / TEXT_IN));
      // герой уезжает вверх, надпись и подпись плавно гаснут чуть быстрее него
      if (heroText) {
        const y = Math.max(0, scrollY), k = cl(y / (hero.offsetHeight * 0.55));
        heroText.style.translate = `0 ${(-y * 0.35).toFixed(1)}px`;
        heroText.style.opacity = String(1 - io(k));
      }
      return visible && !heroStill && t < 9;   // кит играет вступление и замирает; дальше кадры не нужны
    });

    // ── 2. Полосы въезжают сбоку, на них рисуются линии кита ────────────
    const bands: HTMLElement[] = [];
    const stops: HTMLElement[] = [];      // секции, которые доезжают до шапки, если колесо остановилось на полпути
    const slowEls: HTMLElement[] = [];    // над ними колесо медленнее, как в EazyChange
    for (const [sec, side] of [[problem, -1], [conclusion, 1]] as const) {
      if (!sec) continue;
      bands.push(sec);
      const prev = sections[sections.indexOf(sec) - 1];
      // место полосы, пока она не доехала, — фон секции над ней
      if (prev) {
        const slot = document.createElement("div");
        // обе полосы въезжают по тёмному — заезд почти не заметен (Иван, 11.12: «на белом сильно заметно»)
        void pageBg;
        Object.assign(slot.style, { position: "absolute", left: "0", right: "0", top: TOUCH ? "calc(100% - 1px)" : "100%", background: "#1f0e3f", pointerEvents: "none" });
        const fit = () => { slot.style.height = `${sec.offsetHeight}px`; };
        fit(); prev.appendChild(added(slot));
        const ro = new ResizeObserver(fit); ro.observe(sec); cleanups.push(() => ro.disconnect());
      }
      setStyle(sec, { willChange: "transform" });
      const root = sec.firstElementChild as HTMLElement;
      const text = root.firstElementChild as HTMLElement;
      setStyle(text, { position: "relative", zIndex: "2" });
      // как в EazyChange: полоса идёт обычной прокруткой и выезжает сбоку по мере появления —
      // без прилипания и без доводки (Иван, 11.12: «шесть скроллов, коряво»)
      slowEls.push(sec);
      // фон чуть темнее — линии кита не бросаются в глаза
      const shade = document.createElement("div");
      Object.assign(shade.style, { position: "absolute", inset: "0", background: "rgba(8,3,26,.28)", pointerEvents: "none", zIndex: "1" });
      root.prepend(added(shade));
      const cv = document.createElement("canvas");
      // холст над затемнением: фон темнее, а свет по струнам — яркий; текст всё равно выше
      Object.assign(cv.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "1" });
      if (side < 0) cv.style.transform = "scaleX(-1)";
      shade.after(added(cv));
      // Заключение продолжает тёмную тему иконок над ним: сверху тот же цвет (#1f0e3f),
      // ниже плавно переходит в свой фон — без шва (Иван, 11.12)
      if (side > 0) {
        const join = document.createElement("div");
        Object.assign(join.style, { position: "absolute", left: "0", right: "0", top: "0", height: "70%", pointerEvents: "none", zIndex: "1",
          background: "linear-gradient(#1f0e3f 0%, rgba(31,14,63,.85) 30%, rgba(31,14,63,0) 100%)" });
        cv.after(added(join));
      }
      const w = makeWhale(cv);
      const fit = () => {
        const W = root.offsetWidth, H = root.offsetHeight, s = W / 1440;
        // кит героя, сдвинутый так, чтобы тело проходило через полосу; на Заключении — зеркально
        // Иван, 11.12: кит Заключения — «то, что надо»; на Описании задачи тот же кит, зеркально
        // телефон, планшет: полоса узкая и высокая — кит в том же масштабе по обеим осям, крупнее
        const t = TOUCH ? Math.max(s, 0.42) * 1.25 : 1;
        const hb = SMALL && side < 0 && whaleSpan ? whaleSpan.getBoundingClientRect() : null, hr = heroRoot.getBoundingClientRect();
        // телефон, «Описание задачи»: кит как в герое, линиями на всю полосу — без яркого пятна за текстом (Иван, 22.12)
        const q = H / (hr.height || 1);
        const b: Box = hb ? { x: (hb.left - hr.left) * q, y: (hb.top - hr.top) * q, w: hb.width * q, h: hb.height * q } : TOUCH ? { x: W + 1185 * t * 0.75, y: -1520 * t + H * 0.15, w: -2784 * t, h: 2985 * t } : { x: W + 1185 * s, y: -1310 - 210, w: -2784 * s, h: 2985 };
        w.size(W, H, b);
      };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(root); cleanups.push(() => ro.disconnect());
      let cur = -1, last = 0, drawn = -1;
      onFrame.push((now) => {
        // 0 — верх полосы у нижнего края окна, 1 — поднялась до 40 % высоты окна
        const target = cl((vh() - top(sec)) / (vh() * 0.6));
        if (cur < 0) cur = target;
        const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(target - cur) < 0.001) cur = target;
        sec.style.translate = `${side * (1 - io(cur)) * 100}% 0`;
        // линии кита рисуются, пока полоса выезжает, и стираются, когда уезжает обратно; потом стоят
        const rv = cl((cur - 0.15) / 0.85);
        // по струнам бежит свет — «связи играют», пока полоса проходит через экран: от появления
        // снизу до ухода под шапку; вперёд при скролле вниз, назад при скролле вверх
        const r = sec.getBoundingClientRect();
        const pass = cl((vh() - r.top) / (vh() - HEAD + r.height));
        const key = cur * 1000 + pass;
        if (r.bottom > HEAD && r.top < vh() && Math.abs(key - drawn) > 0.002) {
          drawn = key;
          // волна в 1,7 раза быстрее прохода полосы — успевает за прокруткой (Иван, 11.12)
          const q = cl(pass * 1.7);
          w.paint(4, { reveal: rv, touch: false, alpha: 0.42, wave: 0.1 + q * 0.9, waveGain: 4.5 * Math.sin(Math.PI * q) });
        }
        return cur !== target;
      });
    }

    // ── 3. Сцены, как Final screens в EazyChange: секция доезжает до шапки, страница встаёт,
    // сцена играет сама (по времени) и только потом пускает дальше. Вверх — так же: страница
    // встаёт на том же месте, сцена играет назад, потом едет выше ──
    type Scene = { sec: HTMLElement; cv: number; want: number; lead: number; scrub?: boolean; hold?: boolean; stick?: { wrap: HTMLElement; extra: () => number }; dirty?: boolean; lock?: boolean; done?: () => void; rate?: number; mid?: number; midAt?: number; midGest?: number; span?: number; go: (w: number) => void; redraw: () => void };
    const scenes: Scene[] = [];
    // высокая секция встаёт, когда её низ дошёл до низа окна, но заголовок остаётся виден
    const stickOf = (sec: HTMLElement) => Math.round(cl(vh() - sec.offsetHeight, HEAD - 90, HEAD));
    const edgeOf = (sec: HTMLElement) => Math.round(pageTop(sec) - stickOf(sec));
    // lead — какая часть сцены играет по скроллу, пока секция подъезжает к шапке (заголовок, начало
    // появления), чтобы на подъезде не было пустого экрана; остальное доигрывает, когда встала
    const addScene = (sec: HTMLElement | undefined, play: number, draw: (p: number) => void, lead = 0.15) => {
      if (!sec) return null;
      let loop = 0, last = 0;
      const sc: Scene = {
        sec, cv: 0, want: 0, lead,
        go: (w) => { sc.want = w; if (sc.cv !== w && !loop) { last = performance.now(); loop = requestAnimationFrame(step); } },
        redraw: () => draw(sc.cv),
      };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        if (sc.hold) {   // сцена под колесом: догоняет его мягко, без постоянной скорости — медленный скролл ведёт её точно
          // Иван, 12.12: резкий скролл не проматывает сцену мгновенно — у неё предел скорости
          // (вся сцена не быстрее ~2.2 с), медленный скролл по-прежнему ведёт её точно
          const dv = (sc.want - sc.cv) * (1 - Math.exp(-dt / 0.14)), vmax = dt / 2.2;
          sc.cv += Math.max(-vmax, Math.min(vmax, dv));
          if (Math.abs(sc.cv - sc.want) < 0.0015) sc.cv = sc.want;
        } else {
          sc.cv = cl(sc.cv + Math.sign(sc.want - sc.cv) * dt / play * (sc.rate ?? 1) * (sc.want < sc.cv ? 1.6 : 1));   // назад — быстрее
          if (Math.abs(sc.cv - sc.want) < 0.004) sc.cv = sc.want;
        }
        if (sc.mid !== undefined) sc.midAt = sc.cv === sc.mid ? sc.midAt || now : 0;   // когда встала на середине
        // секция за краем экрана — не рисуем (кнопка «вверх» пролетает мимо всех сцен — без лагов, Иван 12.12);
        // дорисуем, когда покажется
        const r = sc.sec.getBoundingClientRect();
        if (r.bottom < -50 || r.top > innerHeight + 50) sc.dirty = true; else { sc.dirty = false; draw(sc.cv); }
        loop = sc.cv === sc.want ? 0 : requestAnimationFrame(step);
        if (!loop) sc.done?.();
      };
      cleanups.push(() => cancelAnimationFrame(loop));
      if (scrollY >= edgeOf(sec) - 2) sc.cv = sc.want = 1;     // открыли страницу ниже сцены — она уже сыграна
      draw(sc.cv);
      scenes.push(sc); stops.push(sec); slowEls.push(sec);
      return sc;
    };
    // ── «Липкая сцена» (Иван, 12.12; как на oryzo.ai) ───────────────────────────
    // Удержание длиной секции, а не перехватом колеса: секция стоит под шапкой (sticky), под ней
    // страница честно едет ещё `screens` экранов; сколько проехал — столько сыграла сцена.
    // Колесо никто не держит, назад отматывается само, клавиши и полоса прокрутки — так же.
    // Внахлёст: следующая секция наезжает поверх сыгранной сцены, пока та ещё стоит
    const pinScene = (sc: Scene, screens: number, over = 0.55) => {
      const sec = sc.sec;
      const wrap = document.createElement("div"), next = sections[sections.indexOf(sec) + 1] ?? null;
      sec.before(wrap); wrap.appendChild(sec); wrap.dataset.pin = "1";
      if (sec.style.marginTop) { wrap.style.marginTop = sec.style.marginTop; sec.style.marginTop = ""; }   // наезд предыдущей — на обёртку
      cleanups.push(() => { wrap.before(sec); wrap.remove(); });
      const extra = () => Math.round(vh() * screens), ov = () => Math.round(vh() * over);
      const size = () => {
        sec.style.top = `${stickOf(sec)}px`;
        wrap.style.height = `${sec.offsetHeight + extra() + ov()}px`;
        const nt = next && (next.parentElement?.dataset.pin ? next.parentElement : next);
        if (nt) nt.style.marginTop = `${-ov()}px`;
      };
      setStyle(sec, { position: "sticky" });
      if (next) setStyle(next, { position: "relative", zIndex: String((Number(getComputedStyle(sec).zIndex) || 0) + 1) });
      size(); addEventListener("resize", size); cleanups.push(() => removeEventListener("resize", size));
      sc.hold = false; sc.stick = { wrap, extra };
      const si = stops.indexOf(sec); if (si >= 0) stops.splice(si, 1);
      const li = slowEls.indexOf(sec); if (li >= 0) slowEls.splice(li, 1);
    };
    // сцена по скроллу доигрывает, когда секция встала (высокая — когда её низ дошёл до низа окна)
    // десктоп: доигрывает, когда секция встала; телефон, планшет: когда секция посередине экрана
    // под шапкой (высокая — когда её низ дошёл до низа окна)
    const stopAt = new Map<HTMLElement, () => number>();   // секция со своими отступами встаёт на своём месте
    const scrubEnd = (sec: HTMLElement) => stopAt.has(sec) ? stopAt.get(sec)!() : TOUCH
      ? Math.round(sec.offsetHeight <= vh() - HEAD ? HEAD + (vh() - HEAD - sec.offsetHeight) / 2 : vh() - sec.offsetHeight)
      : Math.min(HEAD, vh() - sec.offsetHeight);
    // ── Телефон, планшет: сцена держит страницу (Иван, 22.12; так же устроены EazyChange и Ostral) ──
    // Доехали до секции сверху — прокрутка выключается: это гасит инерцию, и сильный свайп секцию
    // не проскакивает. Сцена играет сама (auto) или по свайпу (Иконки: тёмная тема). Пока играет, свайп вниз
    // её ускоряет — каждый свайп виден; доиграла — страница сразу свободна, следующий свайп листает как обычно
    // (Иван, 23.12, iPhone: после Архитектуры токенов нужен был лишний свайп). Вверх — то же самое
    // назад: страница встаёт на том же месте, сцена играет обратно, следующий свайп везёт выше (Иван, 22.12)
    const lockScene = (sc: Scene, auto: boolean) => {
      const sec = sc.sec;
      sc.lock = true;
      let locked = false, from = scrollY, run = false;   // run — сцена пошла, доиграет — отпустит страницу
      const lockY = () => Math.round(pageTop(sec) - scrubEnd(sec));
      // остановленный Lenis не видит, что страницу сдвинула инерция, и считает её уже на месте — ставим и сами
      const put = () => { const L = lockY(); jumpTo(L); if (Math.abs(scrollY - L) > 1) window.scrollTo({ top: L, behavior: "instant" }); from = scrollY; };
      const free = (dir: number) => {
        if (!locked) return;
        locked = run = false; sc.rate = 1;
        removeEventListener("touchmove", onMove);
        holdPage(false);
        from = scrollY;
        if (dir) glideTo(scrollY + dir * (vh() - HEAD) * 0.5, 0.6);
      };
      const act = (dir: number) => {
        const end = dir > 0 ? 1 : sc.lead;   // начало сцены — заголовок и текст уже на месте
        if (sc.want !== end) { run = true; sc.rate = 1; sc.go(end); }
        // остался самый конец, на глаз сцена уже сыграна — свайп не пропадает, везёт дальше
        else if (Math.abs(sc.cv - end) > 0.2 * (1 - sc.lead)) sc.rate = 2.5;
        else free(dir);
      };
      sc.done = () => { if (run) free(0); };
      let t0: { x: number; y: number; done: boolean } | null = null;
      const onStart = (e: TouchEvent) => {
        if (!locked || e.touches.length !== 1) { t0 = null; return; }
        t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false };
      };
      function onMove(e: TouchEvent) {
        if (e.touches.length !== 1) return;            // два пальца — масштаб, не трогаем
        if (e.cancelable) e.preventDefault();
        if (!t0 || t0.done) return;
        const dy = t0.y - e.touches[0].clientY;
        if (Math.abs(dy) < 24) return;
        t0.done = true; act(Math.sign(dy));
      }
      // колесо (планшет с мышью, узкое окно): новый жест — одно действие
      let lastEvt = 0, lastAct = 0;
      const onWheel = (e: WheelEvent) => {
        if (!locked || e.ctrlKey) return;
        if (e.cancelable) e.preventDefault();
        const now = performance.now(), fresh = now - lastEvt > 160; lastEvt = now;
        if (Math.abs(e.deltaY) < 2 || (!fresh && now - lastAct < 900)) return;
        lastAct = now; act(Math.sign(e.deltaY));
      };
      const onKey = (e: KeyboardEvent) => {
        if (!locked || e.metaKey || e.ctrlKey || e.altKey) return;
        const d = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) || e.key === " " ? -1 : 0;
        if (!d || (e.key === " " && (e.target as Element | null)?.closest?.("a, button"))) return;
        e.preventDefault(); if (!e.repeat) act(d);
      };
      // кнопка «наверх» и ссылки сами везут страницу — сцена её отпускает
      const onClick = (e: MouseEvent) => { if ((e.target as Element | null)?.closest?.("a[href], .back-to-top")) free(0); };
      const onResize = () => { if (locked) put(); };
      addEventListener("touchstart", onStart, { passive: true });
      addEventListener("wheel", onWheel, { passive: false });
      addEventListener("keydown", onKey); addEventListener("resize", onResize);
      document.addEventListener("click", onClick, true);
      cleanups.push(() => {
        free(0);
        removeEventListener("touchstart", onStart); removeEventListener("wheel", onWheel);
        removeEventListener("keydown", onKey); removeEventListener("resize", onResize);
        document.removeEventListener("click", onClick, true);
      });
      onFrame.push(() => {
        const y = scrollY, was = from, L = lockY(); from = y;
        if (locked) { if (Math.abs(y - L) > 1) put(); return false; }
        const t = top(sec);
        if (t > vh()) { if (sc.cv || sc.want) { sc.want = sc.cv = 0; sc.dirty = true; } return false; }
        // страницу везут кодом (ссылка, восстановили место) — мимо, без остановки
        const carried = Math.abs(y - was) > vh() * 1.2 || Math.abs(scrollTarget() - y) > vh() * 0.8;
        const down = was < L && y >= L, up = was > L && y <= L;
        if ((down || up) && !carried) {
          if (down && !auto) sc.go(sc.lead);   // влетели с разгона — начало сцены доигрывает само
          locked = true; sc.rate = 1; t0 = null; lastEvt = performance.now();
          holdPage(true); put();
          addEventListener("touchmove", onMove, { passive: false });
          if (auto) { run = true; sc.go(down ? 1 : sc.lead); if (sc.cv === sc.want) free(0); } else if (up) sc.go(1);
          return false;
        }
        if (y > L + vh() * 0.3) sc.go(1);
        // подъезжает — по скроллу выходит начало сцены (заголовок, текст)
        else if (y < L) sc.go(sc.lead * cl((vh() * 0.9 - t) / (vh() * 0.9 - scrubEnd(sec))));
        return false;
      });
    };
    // ── Телефон, планшет: сцена за пальцем (Иван, 23.12, iPhone: пирамида играла по таймеру — на медленных
    // коротких свайпах разлеталась со своей скоростью, на быстрых проскакивала, а текст оставался один) ──
    // Секция встаёт на своём месте вместе со всем, что ниже (sticky, как в Mikulich), и ждёт `screens` экранов:
    // сколько проехал палец — столько сыграла сцена, вверх так же назад. Прокрутка родная, её никто не держит,
    // поэтому и лишнего свайпа в конце нет. На подъезде выходит начало: от seen (верх картинки показался снизу)
    // до sc.lead (секция встала)
    const fingerScene = (sc: Scene, screens: number, picTop: () => number, seen: number) => {
      const sec = sc.sec, wrap = document.createElement("div"), body = document.createElement("div"), gap = document.createElement("div");
      sc.lock = true;   // общий цикл сцен её не трогает
      wrap.dataset.through = "1";                // KeepPlace смотрит на секции внутри, а не на обёртку
      sec.before(wrap);
      for (let n: Element | null = sec; n?.classList.contains("figma-page");) { const next: Element | null = n.nextElementSibling; body.appendChild(n); n = next; }
      wrap.append(body, gap);
      cleanups.push(() => { wrap.before(...body.childNodes); wrap.remove(); });
      Object.assign(body.style, { position: "sticky", zIndex: sec.style.zIndex });
      const extra = () => Math.round(vh() * screens);
      const size = () => { body.style.top = `${scrubEnd(sec)}px`; gap.style.height = `${extra()}px`; kick(); };
      size();
      if (short && leftY > y0) { jumpTo(leftY); window.scrollTo({ top: leftY, behavior: "instant" }); }   // Lenis ещё не знает новой длины
      const ro = new ResizeObserver(size); ro.observe(sec); addEventListener("resize", size);
      cleanups.push(() => { ro.disconnect(); removeEventListener("resize", size); });
      let last = 0;
      onFrame.push((now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (wrap.isConnected) leftY = scrollY;
        const wt = top(wrap), st = scrubEnd(sec), in0 = vh() - picTop();
        const w = wt <= st ? sc.lead + (1 - sc.lead) * cl((st - wt) / extra())
          : wt < in0 ? seen + (sc.lead - seen) * cl((in0 - wt) / Math.max(1, in0 - st))
          : seen * cl((vh() - wt) / Math.max(1, vh() - in0));
        sc.want = w;
        const b = sec.getBoundingClientRect();
        if (b.bottom < -50 || b.top > innerHeight + 50) { sc.cv = w; sc.dirty = true; return false; }   // за краем экрана не рисуем
        // чуть сглажено: между двумя положениями пальца движение без ступенек
        const cv = sc.dirty || Math.abs(w - sc.cv) < 0.0008 ? w : sc.cv + (w - sc.cv) * (1 - Math.exp(-dt / 0.06));
        if (sc.dirty || cv !== sc.cv) { sc.dirty = false; sc.cv = cv; sc.redraw(); }
        return sc.cv !== w;
      });
      kick();
    };
    // чуть больше воздуха у трёх сцен: сверху, снизу и между текстом и картинкой (Иван, 22.12)
    const air = (sec: HTMLElement, textBlock: HTMLElement | null | undefined) => {
      const root = sec.firstElementChild as HTMLElement, col = textBlock?.parentElement, pad = PHONE ? "48px" : "64px";
      setStyle(root, { paddingTop: pad, paddingBottom: pad });
      if (col && col !== root) setStyle(col, { gap: `${(parseFloat(getComputedStyle(col).rowGap) || 0) + 16}px` });
      else if (col) root.style.gap = `${(parseFloat(getComputedStyle(root).rowGap) || 0) + 16}px`;
    };
    // Телефон (Иван, 24.12): у «Архитектуры», «Применения токенов» и «Библиотеки иконок» большие отступы сверху и
    // снизу, у всех трёх одинаковые: 96, а если самый высокий блок так не помещается на экран с панелями
    // браузера (svh) — меньше, но не меньше места под шапку. Высота блока — по содержимому, не во весь экран.
    // size — подгонка содержимого самой секции, идёт до отступов; done — после них
    const AIR = 96;
    const roomy: { root: HTMLElement; col: HTMLElement; size?: () => void; done?: () => void; tail?: (px: number) => void }[] = [];
    let pad = AIR;
    const fitRoomy = () => {
      const d = document.createElement("div");
      Object.assign(d.style, { position: "fixed", top: "0", width: "0", height: "100svh", visibility: "hidden" });
      document.body.appendChild(d); const low = Math.min(d.offsetHeight || vh(), vh());
      d.style.height = "100lvh"; const high = Math.max(d.offsetHeight, vh()); d.remove();   // экран без панелей браузера
      roomy.forEach((r) => r.size?.());
      pad = Math.floor(cl((low - Math.max(...roomy.map((r) => r.col.offsetHeight))) / 2, HEAD + 8, AIR));
      roomy.forEach((r) => { r.root.style.paddingTop = r.root.style.paddingBottom = `${pad}px`; r.tail?.(Math.max(0, high - r.col.offsetHeight - pad * 2)); r.done?.(); });
    };
    // pinned — страница под секцией едет, пока та стоит (sticky): над ней не должно открываться пустое место
    const makeRoomy = (sec: HTMLElement, col: HTMLElement, { size, done, pinned }: { size?: () => void; done?: () => void; pinned?: boolean } = {}) => {
      const root = sec.firstElementChild as HTMLElement;
      setStyle(root, {});
      if (vh() < 620) {
        // низкий экран (iPhone SE): содержимое до самого низа — плотнее, и кнопка «наверх» не ложится на подписи
        setStyle(col, { gap: "24px" });
        const up = document.querySelector<HTMLElement>(".back-to-top");
        let off = false;
        const hide = () => {
          const r = sec.getBoundingClientRect(), on = r.top < vh() * 0.5 && r.bottom > vh() * 0.8;
          if (up && on !== off) { off = on; up.style.visibility = on ? "hidden" : ""; }
        };
        addEventListener("scroll", hide, { passive: true });
        cleanups.push(() => { removeEventListener("scroll", hide); if (up && off) up.style.visibility = ""; });
      }
      // Секция стоит, а экран выше неё: снизу светлой полосой выглядывала следующая. Фон продлён под неё до низа
      // экрана (он выступает за секцию, высота самой секции прежняя), а она ждёт за краем и, когда страница поехала,
      // догоняет своё место
      let tail = 0;
      const next = pinned ? sections[sections.indexOf(sec) + 1] ?? null : null;
      const catchUp = () => {
        if (!next) return;
        const gone = Math.max(0, stopAt.get(sec)!() - top(sec));
        const y = tail * (1 - cl(gone / Math.max(1, tail * 3)));
        next.style.translate = y > 0 ? `0 ${y.toFixed(1)}px` : "";
      };
      const setTail = next ? (px: number) => { tail = px; root.style.paddingBottom = `${pad + px}px`; sec.style.height = `${col.offsetHeight + pad * 2}px`; catchUp(); } : undefined;
      if (next) { setStyle(sec, {}); setStyle(next, {}); onFrame.push(() => { catchUp(); return false; }); }
      // встаёт посередине экрана; выше экрана — так, чтобы было видно всё содержимое
      stopAt.set(sec, () => {
        const free = vh() - sec.offsetHeight;
        return free >= 0 ? (pinned ? 0 : Math.round(free / 2)) : Math.min(0, vh() - pad - col.offsetHeight - 16);
      });
      if (!roomy.length) {
        addEventListener("resize", fitRoomy); cleanups.push(() => removeEventListener("resize", fitRoomy));
        document.fonts?.ready.then(() => { if (!dead) fitRoomy(); });   // со своим шрифтом текст выше, плашки шире
      }
      roomy.push({ root, col, size, done, tail: setTail });
      fitRoomy();
    };
    let prevY = scrollY, wheelDir = 1, exitBusy = 0;
    // вверх: сцена разобралась целиком (и текст, и фон) — секция сама уезжает вниз, к предыдущей
    let exitRaf = 0;
    const exitUp = (sc: Scene) => {
      cancelAnimationFrame(exitRaf);
      const tick = () => {
        if (wheelDir > 0 || sc.want !== 0) return;
        if (sc.cv === 0) { exitBusy = performance.now() + 700; glideTo(edgeOf(sc.sec) - (vh() - stickOf(sc.sec)), 0.6, false); return; }
        exitRaf = requestAnimationFrame(tick);
      };
      exitRaf = requestAnimationFrame(tick);
    };
    cleanups.push(() => cancelAnimationFrame(exitRaf));
    onFrame.push(() => {
      const down = scrollY > prevY + 0.5; prevY = scrollY;
      for (const sc of scenes) {
        const t = top(sc.sec), st = stickOf(sc.sec);
        if (sc.dirty && t < vh() + 50 && t + sc.sec.offsetHeight > -50) { sc.dirty = false; sc.redraw(); }
        // доехала до шапки сверху вниз или её проскочили — играет. На самом месте при движении
        // вверх не трогаем: там колесо проигрывает её назад
        // Иван, 11.12: как Final screens в EazyChange, но без задержек — секция поднялась больше чем
        // на половину экрана, и сцена играет вся сразу: текст, фон, картинка вместе; к моменту, когда
        // она встаёт под шапку, всё уже на месте. Назад — только когда секция ушла почти за низ экрана
        // (запас, чтобы мелкое движение тачпада не откатывало сцену)
        void down; void st;
        if (sc.lock) continue;           // телефон, планшет — ведёт lockScene
        if (sc.stick) {   // прогресс = доля проеханной лишней высоты; сглаживает сам скролл (Lenis)
          const wt = top(sc.stick.wrap), sk = stickOf(sc.sec);
          const w = wt > sk ? sc.lead * cl((vh() * 0.85 - wt) / (vh() * 0.85 - sk)) : sc.lead + (1 - sc.lead) * cl((sk - wt) / sc.stick.extra());
          if (Math.abs(w - sc.cv) > 1e-4) { sc.cv = sc.want = w; sc.redraw(); }
          continue;
        }
        if (sc.hold) {   // встала под шапкой при движении вниз — играет; ушла ниже места — назад (колесо — ниже)
          // на подъезде по скроллу уже идут текст и фон (первая часть сцены, lead) — пустого фона нет;
          // встала — сразу вкатывается 3D (Иван, 11.12)
          // Иван, 12.12 (видео): сцена под контролем колеса. На подъезде её начало (текст, фон) идёт
          // по положению секции; встала под шапкой — дальше её ведёт колесо (см. фильтр колеса ниже)
          const tg = t - (scrollTarget() - scrollY);       // где секция будет, когда страница доедет
          if (tg < st - 80) sc.go(1);                      // проскочили (клавиши, полоса прокрутки) — сыграна
          // Иван, 12.12 (видео 10.47): текст и картинка — одна линия времени. Секция подъезжает — сцена
          // идёт ровно по скроллу (текст, следом уже начинается картинка), встала — дальше тем же темпом
          // её ведёт колесо. Без пауз между текстом и картинкой
          else if (tg > st + 2) sc.go(sc.lead * cl((vh() * 0.85 - t) / (vh() * 0.85 - st)));
          continue;
        }
        if (sc.scrub) { const e = scrubEnd(sc.sec); sc.go(io(cl((vh() * 0.85 - t) / (vh() * 0.85 - e)))); continue; }   // по скроллу, сглажено временем
        if (t < vh() * 0.55) sc.go(1);
        else if (t > vh() * 0.9) sc.go(0);
      }
      return false;
    });

    // ── 3а. Архитектура токенов — 3D-пирамида ────────────────────────────
    if (arch) {
      const rawOf = (s: HTMLElement | undefined) => s && [...s.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => p.textContent?.trim() === "Raw value");
      const boxOf = (s: HTMLElement | undefined) => rawOf(s)?.parentElement?.parentElement?.parentElement as HTMLElement | undefined;    // 757 × 366
      let box = TOUCH ? undefined : boxOf(arch), zk = () => 1;
      if (TOUCH) {
        // телефон, планшет: на месте плоской картинки пирамиды — десктопный блок, уменьшенный
        const bd = boxOf(deskOf(arch));
        const slot = [...arch.querySelectorAll<HTMLElement>("div")].find((d) => d.style.aspectRatio && d.querySelector("img"));
        if (bd && slot) { box = bd.cloneNode(true) as HTMLElement; zk = mount(slot, box, 757, 366, SMALL ? (vh() < 620 ? { up: 16, under: 30 } : { up: 40, under: 27 }) : {}); }
      }
      const root = arch.firstElementChild as HTMLElement;
      if (box) {
        const picSpan = box.firstElementChild as HTMLElement;
        const groups = [...box.children].filter((c) => c.tagName === "DIV") as HTMLElement[];    // Raw, Primitive, Semantic
        const arrow = box.lastElementChild as HTMLElement;
        const col = [...root.children].find((c) => c.contains(box!)) as HTMLElement;
        const textBlock = col.firstElementChild as HTMLElement;
        const [title, desc] = [...textBlock.querySelectorAll<HTMLElement>("p, h1, h2, h3")];
        [title, desc].forEach((e) => e && setStyle(e, {}));
        if (TOUCH) air(arch, textBlock);
        if (SMALL) makeRoomy(arch, col, { pinned: true });
        // линии кита на фоне — 62 отдельных контура; по ним проходит волна света
        // фон оживает одним мягким пятном света, которое проходит по линиям кита за сцену.
        // Раньше мигали сами 62 контура — каждый на всю секцию, видеокарта не успевала (Иван, 11.12: лаги)
        const glow = document.createElement("div");
        Object.assign(glow.style, { position: "absolute", left: "0", top: "0", width: "70%", height: "120%", pointerEvents: "none", willChange: "transform, opacity", opacity: "0",
          background: "radial-gradient(closest-side, rgba(167,139,250,.22), rgba(124,77,255,.08) 55%, rgba(124,77,255,0))" });
        col.before(added(glow));
        const gl = document.createElement("canvas"), ov = document.createElement("canvas");
        for (const c of [gl, ov]) { Object.assign(c.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none" }); col.before(added(c)); }
        // телефон: пирамида крупнее и левее, подписи — под своими пунктирами, где слева уже пусто:
        // так между строками есть воздух и на пирамиду они не заходят (Иван, 22.12: «слипшее всё»)
        const small = TOUCH && zk() < 0.7;
        setStyle(picSpan, { visibility: "hidden", ...(small ? { scale: vh() >= 620 ? "1.17 1.25" : innerWidth < 360 ? "1.17 1.22" : "1.17 1.15", transformOrigin: "0 100%", translate: "-10px 0" } : {}) });
        setStyle(arrow, { visibility: "hidden" });
        const parts = groups.map((g) => {
          setStyle(g, {});
          const chipP = g.querySelector<HTMLElement>("div > div > p")!, nameP = [...g.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => p !== chipP)!, line = g.querySelector<HTMLElement>(":scope > span")!;
          const code = chipP.textContent || "";
          cleanups.push(() => { chipP.textContent = code; });
          if (TOUCH) setStyle(line, { visibility: "hidden" });
          return { g, chip: chipP.parentElement as HTMLElement, chipP, nameP, line, code };
        });
        type Pyr = { fit: (w: number, h: number, b: { x: number; y: number; w: number; h: number }) => void; paint: (s: number) => void; marks: () => { right: [number, number][]; apex: [number, number]; left: [number, number] }; dispose: () => void };
        let pyr: Pyr | null = null;
        let LAND = [0, 0, 0], END = 3;
        const octx = ov.getContext("2d")!;
        const dash = (x0: number, y0: number, x1: number, y1: number, k: number) => {
          if (k <= 0) return;
          octx.save(); octx.setLineDash(TOUCH ? [4, 4] : [6, 7]); octx.strokeStyle = TOUCH ? "rgba(165,180,252,.85)" : "rgba(214,206,255,.75)"; octx.lineWidth = TOUCH ? 1 : 1.4;
          octx.beginPath(); octx.moveTo(x0, y0); octx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); octx.stroke(); octx.restore();
        };
        // как обложка Final screens в EazyChange (Иван, 11.12): заголовок и текст уже на месте, пока
        // секция подъезжает; встала под шапкой — пирамида строится сама, вверх — назад
        // Иван, 11.12 (видео last): секция докатывается под шапку целиком, и сцена играет по порядку —
        // текст, потом оживает фон, потом вылетает 3D с подписями. Пока играет, колесо почти стоит
        // (крошечный сдвиг есть, но дальше секции не пускает); вверх — то же назад
        const room = addScene(arch, 2.4, (p) => {
          // Иван, 12.12 (видео 10.47): текст и пирамида — одна линия, пирамида идёт следом за текстом
          // ещё на подъезде, без пустой паузы между ними
          // телефон, планшет: текст стоит с самого начала и уезжает вместе с секцией. Раньше маска и сдвиг
          // шли за скроллом рывками, и на медленном свайпе подзаголовок дрожал (Иван, 23.12)
          maskIn(title, TOUCH ? 1 : p / 0.1);
          maskIn(desc, TOUCH ? 1 : (p - 0.04) / 0.12);
          const kb = cl((p - 0.08) / 0.3);
          glow.style.opacity = String(0.9 * Math.sin((Math.PI / 2) * kb));   // фон оживает и остаётся живым
          glow.style.transform = `translate(${(-30 + 60 * kb + 35 * p).toFixed(2)}%, ${(-15 + 10 * kb).toFixed(2)}%)`;
          if (!pyr) return;
          // за пальцем: плиты и подписи идут ровно по всему пути, камера доводится в самом конце
          const s = TOUCH ? 1.75 * p + (END - 1.75) * Math.pow(p, 12) : Math.pow(cl((p - 0.15) / 0.85), 1.4) * END;   // плиты и подписи растянуты на весь путь, камера доводится в конце
          pyr.paint(s);
          parts.forEach((pt, i) => {
            const u = s - LAND[2 - i] - 0.02;
            pt.line.style.clipPath = `inset(-4px ${(100 * (1 - eOut(cl(u / 0.45)))).toFixed(1)}% -4px 0)`;
            const nm = eOut(cl((u - 0.12) / 0.3));
            pt.nameP.style.opacity = String(nm); pt.nameP.style.translate = `0 ${(16 * (1 - nm)).toFixed(1)}px`;
            pt.chip.style.opacity = String(cl((u - 0.05) / 0.12));
            pt.chipP.textContent = pt.code.slice(0, Math.round(pt.code.length * cl((u - 0.05) / 0.35))) || " ";
          });
          // пунктирная стрелка слева: от вершины вдоль левой грани вниз
          const kk = ov.width / (ov.getBoundingClientRect().width || 1);
          octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); octx.setTransform(kk, 0, 0, kk, 0, 0);
          if (s > 0) {
            const mk = pyr.marks(), ka = sm(LAND[0], LAND[2] + 0.5, s), off = (small ? 30 : 44) * zk();
            const ax0 = mk.apex[0] - off * 0.55, ay0 = mk.apex[1], ax1 = mk.left[0] - off, ay1 = mk.left[1] + 6;
            dash(ax0, ay0, ax1, ay1, ka);
            // телефон, планшет: пунктиры подписей рисуем здесь же — у всех один размер и один цвет (Иван, 22.12)
            if (TOUCH) {
              const or = ov.getBoundingClientRect();
              parts.forEach((pt, i) => { const [cx, cy] = mk.right[2 - i]; dash(cx, cy, box.getBoundingClientRect().right - or.left, cy, eOut(cl((s - LAND[2 - i] - 0.02) / 0.45))); });
              if (ka > 0.97) {
                const ang = Math.atan2(ay1 - ay0, ax1 - ax0);
                octx.save(); octx.strokeStyle = "rgba(165,180,252,.85)"; octx.lineWidth = 1; octx.beginPath();
                octx.moveTo(ax1 - 6 * Math.cos(ang - 0.45), ay1 - 6 * Math.sin(ang - 0.45)); octx.lineTo(ax1, ay1); octx.lineTo(ax1 - 6 * Math.cos(ang + 0.45), ay1 - 6 * Math.sin(ang + 0.45)); octx.stroke(); octx.restore();
              }
            } else if (ka > 0.97) {
              const ang = Math.atan2(ay1 - ay0, ax1 - ax0);
              octx.save(); octx.strokeStyle = "rgba(214,206,255,.75)"; octx.lineWidth = 1.4; octx.beginPath();
              octx.moveTo(ax1 - 11 * Math.cos(ang - 0.45), ay1 - 11 * Math.sin(ang - 0.45)); octx.lineTo(ax1, ay1); octx.lineTo(ax1 - 11 * Math.cos(ang + 0.45), ay1 - 11 * Math.sin(ang + 0.45)); octx.stroke(); octx.restore();
            }
          }
        }, 0.3);
        // Иван, 12.12 — проба «как на oryzo»: удержание длиной секции, а не перехватом колеса.
        // Секция стоит под шапкой (sticky), под ней страница честно едет ещё ~1,8 экрана; сколько из
        // них проехал — столько сыграла пирамида. Колесо никто не держит, назад отматывается само.
        // Внахлёст: следующая секция наезжает поверх собранной пирамиды, пока та ещё стоит
        if (room) { if (TOUCH) fingerScene(room, 1.3, () => textBlock.getBoundingClientRect().bottom - top(arch) + 12, 0.09); else pinScene(room, 3); }
        import("@/lib/vv/pyramid").then((m) => {
          if (dead) return;
          LAND = m.LAND; END = m.END;
          pyr = m.makePyramid(gl);
          cleanups.push(() => pyr?.dispose());
          const fit = () => {
            // холсты — только над пирамидой (и стрелкой слева от неё), а не на всю секцию:
            // так видеокарте в разы меньше работы на каждом кадре
            const R = root.getBoundingClientRect(), b = picSpan.getBoundingClientRect();
            const top0 = Math.round(textBlock.getBoundingClientRect().bottom - R.top + 12);
            const z = zk();
            const L = Math.max(0, Math.round(b.left - R.left - 160 * z)), Rt = TOUCH ? Math.round(R.width) : Math.min(Math.round(R.width), Math.round(b.right - R.left + 40 * z));
            const H = Math.round(Math.min(R.height, b.bottom - R.top + 30 * z)) - top0;
            for (const c of [gl, ov]) Object.assign(c.style, { left: `${L}px`, top: `${top0}px`, width: `${Rt - L}px`, height: `${H}px` });
            const r = { left: R.left + L, top: R.top + top0, width: Rt - L, height: H };
            pyr!.fit(r.width, r.height, { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height });
            const kk = Math.min(devicePixelRatio || 1, 2); ov.width = Math.round(r.width * kk); ov.height = Math.round(r.height * kk);
            // подписи: пунктир каждой выходит ровно из правого угла своего слоя
            pyr!.paint(END);
            const mk = pyr!.marks(), bb = box.getBoundingClientRect();
            parts.forEach((pt, i) => {
              const [cx, cy] = mk.right[2 - i];
              pt.g.style.translate = "";
              const gr = pt.g.getBoundingClientRect();
              // размеры подписи — в пикселях самого блока (на телефоне и планшете он уменьшен)
              pt.g.style.width = `${Math.max(120, (bb.right - (cx + r.left) - 10 * z) / z)}px`;
              pt.g.style.translate = `0 ${((cy + r.top - gr.bottom) / z).toFixed(1)}px`;
              // телефон: блок уменьшен вдвое с лишним — подписи крупнее, чтобы читались
              const up = z < 0.7 ? String(Math.min(1.9, 0.66 / z)) : "";
              for (const e of [pt.chip, pt.nameP]) { e.style.scale = up; e.style.transformOrigin = "100% 100%"; }
              if (small) {
                (pt.chip.parentElement as HTMLElement).style.gap = `${(20.5 / z - 28).toFixed(1)}px`;
                pt.g.style.translate = "";
                pt.g.style.translate = `0 ${((cy + r.top + (i === 2 ? 16 : 9) - pt.chip.getBoundingClientRect().top) / z).toFixed(1)}px`;
              }
            });
            room?.redraw();
          };
          fit();
          const ro = new ResizeObserver(fit); ro.observe(root); cleanups.push(() => ro.disconnect());
        });
      }
    }

    // Телефон (Иван, 23.12): выносок слева нет, форма у левого поля страницы, токены справа рядом с ней.
    // Длинные имена — в две строки по точке, поэтому плашки узкие и не лезут на форму; от элемента к плашке
    // идёт пунктир. Вся группа стоит между боковыми полями (20). Возвращает подгонку под размер экрана
    const NAME2: Record<string, string> = { "color.text.secondary": "color.text.\nsecondary", "border.input.default": "border.input.\ndefault", "color.text.placeholder": "color.text.\nplaceholder", "color.button.bg.primary": "color.button.\nbg.primary", "corner.button.md": "corner.\nbutton.md" };
    let formDx = 0;   // насколько форма, стоящая по центру экрана, правее своего места рядом с токенами, px
    const phoneUsage = (sec: HTMLElement, slot: HTMLElement, box: HTMLElement, card: HTMLElement) => {
      const W = 366, H = 527, GAP = innerWidth < 375 ? 12 : 14;   // W — форма без пустых полей по бокам (в макете 450); GAP — между формой и плашками
      setStyle(slot, { aspectRatio: "auto", width: "100%", position: "relative", overflow: "visible" });
      [...slot.children].forEach((c) => setStyle(c as HTMLElement, { display: "none" }));
      const calls = ([...box.children] as HTMLElement[]).filter((c) => c !== card);
      // color.text.placeholder в макете слева, от «Enter your password»; на телефоне он справа, в просвете (Иван, 24.12)
      const ph = calls.find((c) => c.textContent === "color.text.placeholder");
      if (ph?.lastElementChild?.tagName === "SPAN") ph.prepend(ph.lastElementChild);
      const right = calls.filter((c) => c.firstElementChild?.tagName === "SPAN");   // пунктир слева от плашки
      calls.forEach((c) => { if (!right.includes(c)) c.remove(); });
      // красные отметки отступов относились к space.gap слева
      [...card.children].forEach((c) => { if (c.tagName === "IMG") c.remove(); });
      box.style.position = "absolute";
      Object.assign(card.style, { left: "0", top: "0", bottom: "auto", width: `${W}px`, height: `${H}px`, transformOrigin: "0 0" });
      box.querySelectorAll("img").forEach((im) => { im.loading = "eager"; });
      // подписи и кнопки формы — того же размера, что текст в полях, иначе на телефоне мелкие
      card.querySelectorAll<HTMLElement>("p").forEach((e) => { if (e.style.fontSize === "11.76px") e.style.fontSize = "13.44px"; });
      slot.appendChild(added(box));
      const says = (t: string) => [...card.querySelectorAll<HTMLElement>("p")].find((e) => e.textContent?.startsWith(t));
      const from: Record<string, HTMLElement | undefined> = { "color.text.secondary": says("Login to access"), "color.text.placeholder": says("Enter your password") };
      const at = right.map((c) => {   // места из макета 990 × 527
        const name = c.textContent || "", y = c.offsetTop + c.offsetHeight / 2;
        const line = c.firstElementChild as HTMLElement, chip = c.lastElementChild as HTMLElement, label = chip.firstElementChild as HTMLElement;
        label.textContent = NAME2[name] ?? name;
        Object.assign(chip.style, { padding: innerWidth < 340 ? "1px 7px" : "4px 8px", borderRadius: "6px", flexShrink: "0" });
        Object.assign(label.style, { fontSize: innerWidth < 375 ? "10px" : "11px", lineHeight: "14px", letterSpacing: "0", whiteSpace: "pre" });
        line.replaceChildren();
        Object.assign(line.style, { height: "1px", background: "repeating-linear-gradient(90deg, #94a3b8 0 3px, transparent 3px 6px)" });
        return { c, chip, y, edge: name.startsWith("elevation"), text: from[name] };
      });
      Object.assign(box.style, { inset: "0", width: "auto", height: "auto" });
      // где в форме кончается текст, от которого идёт пунктир, в её собственных px (шрифт у разных телефонов свой)
      const textEnd = (text: HTMLElement) => {
        const rg = document.createRange(); rg.selectNodeContents(text);
        const cr = card.getBoundingClientRect();
        return ((rg.getBoundingClientRect().right - cr.left) / cr.width) * W;
      };
      return () => {
        const chips = Math.max(...at.map(({ chip }) => chip.offsetWidth)), left = box.clientWidth - chips;
        const rest = slot.parentElement!.offsetHeight - slot.offsetHeight + 40, byW = (left - GAP) / W;
        const k = Math.min(byW, Math.max(0.58, (vh() - HEAD - rest) / H));
        card.style.transform = `scale(${k})`;
        formDx = (box.clientWidth - W * k) / 2;
        slot.style.height = `${Math.round(H * k)}px`;
        at.forEach(({ c, chip, y, edge, text }) => {
          const x = edge ? W * k : text ? textEnd(text) * k + 4 : (W / 2 + 167.3) * k;
          Object.assign(c.style, { left: `${x.toFixed(1)}px`, right: "auto", width: `${(left - x + chip.offsetWidth).toFixed(1)}px`, top: `${(y * k).toFixed(1)}px`, bottom: "auto", gap: "0", transform: "translateY(-50%)" });
        });
      };
    };

    // ── 3б. Применение токенов — как в конце сцены 3 трейлера: карточка всплывает (сначала тень,
    // потом сама), интерфейс внутри проступает по строкам, выноски каскадом: пунктир тянется
    // от элемента, плашку «выталкивает» к краю. Без лишних эффектов (Иван, 11.12) ──
    if (usage) {
      const cardOf = (s: HTMLElement | undefined) => s && [...s.querySelectorAll<HTMLElement>("div")].find((d) => d.style.width === "450px");
      let card = TOUCH ? undefined : cardOf(usage), phoneFit: (() => void) | undefined;
      let textBlock = card?.parentElement?.previousElementSibling as HTMLElement | undefined;
      if (TOUCH) {
        // телефон, планшет: форма с выносками — десктопный блок 990 × 527 на месте плоской картинки
        const bd = cardOf(deskOf(usage))?.parentElement as HTMLElement | undefined;
        const slot = [...usage.querySelectorAll<HTMLElement>("div")].find((d) => (d.style.aspectRatio && d.querySelector("img")) || (d.style.backgroundImage.includes("url(") && !d.children.length));
        textBlock = usage.querySelector<HTMLElement>("h1, h2, h3, p")?.parentElement as HTMLElement | undefined;
        if (bd && slot) {
          const cl2 = bd.cloneNode(true) as HTMLElement;
          card = cardOf(cl2);
          if (SMALL && card) phoneFit = phoneUsage(usage, slot, cl2, card);
          else mount(slot, cl2, 990, 527);
        }
      }
      const box = card?.parentElement as HTMLElement | undefined;
      if (card && box) {
        const [title, desc] = textBlock ? [...textBlock.querySelectorAll<HTMLElement>("p, h1, h2, h3")] : [];
        [title, desc].forEach((e) => e && setStyle(e, {}));
        if (TOUCH) air(usage, textBlock);
        let redraw = () => {};
        if (phoneFit) {
          makeRoomy(usage, textBlock?.parentElement as HTMLElement, { size: phoneFit, done: () => redraw() });   // повернули экран — сдвиг формы другой
        }
        const inner = [...card.children] as HTMLElement[];
        inner.forEach((e) => setStyle(e, {}));
        const calls = ([...box.children] as HTMLElement[]).filter((c) => c !== card).sort((a, b) => a.offsetTop - b.offsetTop);
        setStyle(card, {});
        const shadow0 = card.style.boxShadow;   // своя тень карточки из макета — без неё форма теряет вид
        const parts = calls.map((c) => {
          setStyle(c, {});
          const line = c.querySelector<HTMLElement>(":scope > span")!, chip = c.querySelector<HTMLElement>(":scope > div")!;
          const lineFirst = c.firstElementChild === line;        // пунктир слева от плашки — элемент слева от неё
          setStyle(line, {}); setStyle(chip, {});
          return { line, chip, lineFirst };
        });
        // как обложка Final screens в EazyChange (Иван, 11.12): секция подъезжает готовой — заголовок,
        // текст и форма на месте; встала под шапкой — выноски каскадом за ~1 с, вверх — назад
        // Иван, 11.12 (вечер): как Архитектура — по скроллу в обе стороны, всё вместе: заголовок,
        // всплытие карточки, строки формы, выноски каскадом; колесо здесь вдвое медленнее
        // Иван, 12.12: та же логика, что у Архитектуры — на подъезде по скроллу выходят текст и
        // всплывает карточка; первый скролл докатывает секцию, сцена играет целиком, колесо ждёт;
        // вверх — назад целиком и секция уезжает
        // телефон (Иван, 23.12): форма готова, когда секция встала (p = PL); следующий свайп играет токены по
        // очереди: пунктир от элемента, потом плашка, потом следующий
        // Иван, 24.12: секция встаёт — форма по центру экрана; по свайпу она уезжает влево на своё место (0,5 с),
        // и когда почти доехала (0,4 с), пошёл первый пунктир. Токены идут с прежней скоростью
        const PLAY = 3.8, PL = 1.02 / PLAY, PT = PL + 0.4 / PLAY;   // PL — секция встала, PT — первый токен
        const uroom = addScene(usage, phoneFit ? PLAY : 2.0, (p0) => {
          const p = phoneFit ? (Math.min(p0, PL) / PL) * 0.46 : p0;
          maskIn(title, p / 0.2);
          maskIn(desc, (p - 0.06) / 0.2);
          const up = eOut(cl((p - 0.1) / 0.25)), ca = cl((p - 0.1) / 0.15);
          card.style.opacity = String(ca);
          const dx = phoneFit ? formDx * (1 - io(cl((p0 - PL) / (0.5 / PLAY)))) : 0;
          card.style.translate = up >= 1 && !dx ? "" : `${dx.toFixed(1)}px ${(46 * (1 - up)).toFixed(1)}px`;
          card.style.boxShadow = up >= 1 ? shadow0 : `0 ${(30 - 16 * up).toFixed(1)}px 44px rgba(15,23,42,${(0.13 * ca).toFixed(3)})${shadow0 ? ", " + shadow0 : ""}`;
          inner.forEach((e, j) => { const k = cl((p - 0.22 - j * 0.03) / 0.12); e.style.opacity = String(k); e.style.translate = k >= 1 ? "" : `0 ${(14 * (1 - eOut(k))).toFixed(1)}px`; });
          const n = parts.length;
          parts.forEach((pt, i) => {
            // Иван, 24.12: пунктир должен заметно прорисовываться. Раньше половина линии выходила за 2–3 кадра и
            // казалась готовой. Теперь линия идёт ровно ~0,4 с, плашка выходит, когда линия до неё дошла; чтобы сцена
            // не стала длиннее, следующая линия начинается, пока выходит плашка. На телефоне u — секунды токена
            const t1 = 0.42 + (i * 0.31) / n, u = (p0 - PT) * PLAY - i * 0.35;
            const kl = sine(cl(phoneFit ? u / 0.42 : (p - t1) / 0.21)), kp = cl(phoneFit ? (u - 0.38) / 0.24 : (p - t1 - 0.19) / 0.1), e = eOut(kp);
            const hide = (100 * (1 - kl)).toFixed(1);
            pt.line.style.clipPath = kl >= 1 ? "" : pt.lineFirst ? `inset(-4px ${hide}% -4px 0)` : `inset(-4px 0 -4px ${hide}%)`;
            pt.chip.style.opacity = String(cl(kp * 1.6));
            pt.chip.style.scale = kp >= 1 ? "" : String(0.9 + 0.1 * e);
            pt.chip.style.translate = kp >= 1 ? "" : `${((1 - e) * 14 * (pt.lineFirst ? -1 : 1)).toFixed(1)}px 0`;
          });
        }, 0);
        if (uroom) { redraw = uroom.redraw; uroom.lead = phoneFit ? PL : 0.35; if (TOUCH) lockScene(uroom, !phoneFit); else pinScene(uroom, 3); }
      }
    }

    // ── 3в. Библиотека иконок — набор разворачивается из шара, потом расходится тёмная тема ──
    if (icons) {
      // десктоп: рамка 882 px, в ней картинка; телефон, планшет: картинка фоном в скруглённой обёртке
      const bgPic = TOUCH ? [...icons.querySelectorAll<HTMLElement>("div")].find((d) => d.style.backgroundImage.includes("url(") && !d.children.length) : undefined;
      const frame = TOUCH ? (bgPic?.parentElement as HTMLElement | undefined) : [...icons.querySelectorAll<HTMLElement>("div")].find((d) => d.style.width === "882px");
      const pic = (TOUCH ? bgPic : frame?.firstElementChild) as HTMLElement | undefined;
      const vignette = pic?.nextElementSibling as HTMLElement | undefined;
      const textBlock = frame?.previousElementSibling as HTMLElement | undefined;
      const url = pic && /url\(["']?([^"')]+)/.exec(pic.style.backgroundImage)?.[1];
      if (frame && pic && url) {
        const [title, desc] = textBlock ? [...textBlock.querySelectorAll<HTMLElement>("p, h1, h2, h3")] : [];
        [title, desc].forEach((e) => e && setStyle(e, {}));
        if (TOUCH) air(icons, textBlock);
        if (SMALL && textBlock) makeRoomy(icons, textBlock.parentElement as HTMLElement);
        // Компьютер: светлый набор плавно уходит в фон к краям рамки, как тёмный (Иван, 25.12: «очень резкий переход»).
        // Белая виньетка из макета с 12.12 спрятана — от неё бледнел весь набор («выцветание»), а без неё края
        // обрезались. Теперь край растворяет маска самой картинки: середина чёткая, белого поверх нет
        if (vignette) setStyle(vignette, { opacity: "0" });
        const melt = `radial-gradient(441px 283px at 50% 296.3px, ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => { const u = i / 10; return `rgba(0,0,0,${(1 - u * u * (3 - 2 * u)).toFixed(3)}) ${(42 + 58 * u).toFixed(1)}%`; }).join(", ")})`;
        setStyle(pic, vignette ? { maskImage: melt, webkitMaskImage: melt } : {});
        const cv = document.createElement("canvas");
        Object.assign(cv.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none" });
        Object.assign(cv.style, { zIndex: "2" });
        icons.firstElementChild!.appendChild(added(cv));   // на всю секцию: разлёт из сферы идёт по всей секции, не в рамке
        const im = new Image(); im.src = url;
        // тёмная тема расходится кругом из центра набора на всю секцию. Фон один, над светлым набором и под
        // текстом: раньше второй такой же рисовал холст, и там, где они складывались, вокруг иконок темнела рамка (Иван, 25.12)
        const sroot = icons.firstElementChild as HTMLElement;
        const ground = document.createElement("div");
        Object.assign(ground.style, { position: "absolute", inset: "0", background: "#1f0e3f", pointerEvents: "none", maskImage: "radial-gradient(circle, #000 0px, transparent 0px)", zIndex: "1" });
        setStyle(sroot, { position: "relative" });
        sroot.prepend(added(ground));
        if (textBlock) setStyle(textBlock, { position: "relative", zIndex: "2" });
        setStyle(frame, { position: "relative", zIndex: "0" });
        // телефон, планшет (Иван, 23.12, iPhone: секция шла рывками): маски на всю секцию перерисовывались
        // каждый кадр. Здесь тёмный фон — один мягкий круг, который только увеличивается (это делает видеокарта);
        // он лежит над светлым набором и под текстом
        const disc = TOUCH ? document.createElement("div") : null, DISC = 256;
        let geo: { cx: number; cy: number; R: number; text: number } | null = null;
        if (disc) {
          Object.assign(ground.style, { background: "transparent", maskImage: "none", overflow: "hidden", zIndex: "1" });
          Object.assign(disc.style, { position: "absolute", left: "0", top: "0", width: `${DISC}px`, height: `${DISC}px`, margin: `${-DISC / 2}px`, borderRadius: "50%", willChange: "transform", transform: "scale(0)" });
          ground.appendChild(disc);
        }
        const tc = [title, desc].map((e) => (e ? getComputedStyle(e).color : ""));
        const toLight = (e: HTMLElement | undefined, from: string, to: [number, number, number], k: number) => {
          if (!e) return; const m = from.match(/[\d.]+/g)!.map(Number);
          e.style.color = k <= 0 ? "" : `rgb(${m.slice(0, 3).map((v, i) => Math.round(v + (to[i] - v) * k)).join(",")})`;
        };
        type Box = { x: number; y: number; w: number; h: number };
        type Sph = { size: (w: number, h: number, p: Box, b?: Box) => void; paint: (t: number, o?: { reach?: number; feather?: number; dark?: boolean; ground?: boolean }) => void };
        let sphere: Sph | null = null, END = 1.4;
        const rad0 = frame.style.borderRadius;
        const room = addScene(icons, TOUCH ? 1.7 : 2.2, (p) => {
          // Иван, 12.12: светлый набор без эффекта — секция подъезжает уже готовой (текст и иконки на месте);
          // по пути под шапкой играет только тёмная тема
          maskIn(title, 1);
          maskIn(desc, 1);
          if (!sphere) { pic.style.visibility = ""; return; }
          // светлая тема и тёмная — одно и то же движение (Иван, 11.12): набор выходит из купола,
          // фронт света расходится из центра; у тёмной вместе с фронтом идёт фиолетовый фон секции
          const tl = END, td = (TOUCH ? p : cl((p - 0.25) / 0.622)) * END, kd = td / END;   // запас до тёмной такой же, как после неё (Иван, 12.12)
          const flat = tl >= END && td <= 0;
          pic.style.visibility = flat ? "" : "hidden";      // развернулся — снова сама картинка, она резче
          if (td > 0) pic.style.visibility = "";            // под тёмным фронтом остаётся светлый набор
          // светлая фаза — холст под рамкой: белая виньетка набора лежит поверх и в движении, и в покое,
          // поэтому в конце не «щёлкает» с резкого набора на смягчённый (Иван, 12.12: рывок в светлой);
          // тёмная — холст над всем, светлый набор закрывает тёмный фон секции
          cv.style.zIndex = td > 0 ? "3" : "0";
          if (disc) {
            if (!geo) return;
            const { cx, cy, R, text } = geo, rv = (td <= 0.05 ? 0 : 1 - Math.pow(1 - Math.min(1, (td - 0.05) / 0.95), 3)) * R;
            disc.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(${((2 * rv) / DISC).toFixed(4)})`;
            ground.style.background = rv >= R ? "#1f0e3f" : "transparent";
            sphere.paint(td, { reach: R, feather: 560, dark: true, ground: false });
            const kt = cl((rv - text) / 160 + 0.5);
            toLight(title, tc[0], [255, 255, 255], kt);
            toLight(desc, tc[1], [203, 213, 225], kt);
            return;
          }
          const sr = sroot.getBoundingClientRect(), pr = pic.getBoundingClientRect();
          const cx = pr.left + pr.width / 2 - sr.left, cy = pr.top + pr.height / 2 - sr.top;
          // мягкий край фронта (Иван, 12.12): без резкой границы белого и тёмного; FE — ширина перехода
          const FE = 560, R = Math.hypot(Math.max(cx, sr.width - cx), Math.max(cy, sr.height - cy)) + FE;
          const rv = (td <= 0.05 ? 0 : 1 - Math.pow(1 - Math.min(1, (td - 0.05) / 0.95), 3)) * R;   // тот же фронт, что в paint
          frame.style.borderRadius = kd > 0 ? "0" : rad0;   // без скругления рамки на тёмном не видно её края
          const r0 = Math.max(0, rv - FE), gm = `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => { const u = i / 10, e = u * u * (3 - 2 * u); return `rgba(0,0,0,${(1 - e).toFixed(3)}) ${(r0 + (rv - r0) * u).toFixed(1)}px`; }).join(", ")})`;
          ground.style.maskImage = gm; ground.style.setProperty("-webkit-mask-image", gm);
          // светлая тема разлетается так же на всю секцию — холст теперь на всю секцию
          if (td > 0) sphere.paint(td, { reach: R, feather: FE, dark: true, ground: false });
          else if (!flat) sphere.paint(Math.max(0, tl), { reach: R, feather: FE });
          else sphere.paint(0);   // пусто: видна сама картинка
          // надпись светлеет, когда до неё доходит волна
          const tr = textBlock ? textBlock.getBoundingClientRect() : null;
          const kt = tr ? cl((rv - Math.hypot(cx - (tr.left + tr.width / 2 - sr.left), cy - (tr.bottom - sr.top))) / 160 + 0.5) : 0;
          toLight(title, tc[0], [255, 255, 255], kt);
          toLight(desc, tc[1], [203, 213, 225], kt);
        }, 0.5);
        // Иван, 12.12: та же логика, что у Архитектуры и Применения — на подъезде выходит текст,
        // первый скролл докатывает секцию и играет всю сцену (светлый набор, потом тёмный), колесо ждёт;
        // вверх — назад целиком и секция уезжает
        if (room) { room.lead = 0; if (TOUCH) lockScene(room, false); else pinScene(room, 2.7, 0); }   // по пути — только тёмная; «Заключение» не наезжает, идёт следом (Иван, 12.12)
        Promise.all([new Promise((res) => { if (im.complete) res(0); else { im.onload = res; im.onerror = res; } }), import("@/lib/vv/iconSphere")]).then(([, m]) => {
          if (dead) return;
          END = m.END; sphere = m.makeIconSphere(cv, im, TOUCH);
          const fit = () => {
            const r = sroot.getBoundingClientRect(), b = pic.getBoundingClientRect(), f = frame.getBoundingClientRect();
            sphere!.size(r.width, r.height, { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height }, { x: f.left - r.left, y: f.top - r.top, w: f.width, h: f.height });
            if (disc) {   // место и размер круга считаем один раз, не в каждом кадре
              const FE = 560, cx = b.left + b.width / 2 - r.left, cy = b.top + b.height / 2 - r.top;
              const R = Math.hypot(Math.max(cx, r.width - cx), Math.max(cy, r.height - cy)) + FE;
              const tr = textBlock?.getBoundingClientRect();
              geo = { cx, cy, R, text: tr ? Math.hypot(cx - (tr.left + tr.width / 2 - r.left), cy - (tr.bottom - r.top)) : 0 };
              const a = (R - FE) / R;
              disc.style.background = `radial-gradient(closest-side, ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => { const u = i / 10, e = u * u * (3 - 2 * u); return `rgba(31,14,63,${(1 - e).toFixed(3)}) ${((a + (1 - a) * u) * 100).toFixed(1)}%`; }).join(", ")})`;
            }
            room?.redraw();
          };
          fit();
          const ro = new ResizeObserver(fit); ro.observe(frame); ro.observe(sroot); cleanups.push(() => ro.disconnect());
        });
      }
    }

    // ── колесо, как в EazyChange: над полосами и сценами медленнее; у сцены страница встаёт
    // и ждёт, пока сцена доиграет (вниз — вперёд, вверх — назад); остановились на полпути —
    // секция сама доезжает до шапки (вниз) или уходит под нижний край (вверх) ──
    if (!TOUCH) {
      let gestStart = 0, busyUntil = 0, lastEvt = 0, tail = false, dir = 1, idle = 0, lastAbs = 0;
      let bucket = 260; const RATE = 3.2, CAP = 260;
      const go = (y: number, dur: number, ease?: (t: number) => number) => {
        busyUntil = performance.now() + dur * 1000 + 60;
        glideTo(Math.round(y), dur, false, ease);   // без блокировки: колесо её перебивает
      };
      const slowHere = (d: number) => (d > 0 ? [0.5, 0.85] : [0.15, 0.5]).some((k) => {
        const hit = document.elementFromPoint(innerWidth / 2, vh() * k);
        return !!hit && slowEls.some((e) => e.contains(hit));
      });
      const settle = () => {
        if (performance.now() < busyUntil) return;
        let best: HTMLElement | null = null, bt = Infinity;
        for (const el of stops) {
          const t = top(el), sc = scenes.find((s) => s.sec === el), st = sc ? stickOf(el) : HEAD;
          // сцена с удержанием играет у своего места — доводка её не утаскивает
          if (sc?.hold) continue;   // сцены под колесом никуда не доводятся — страница не «отталкивает»
          if (t > st + 6 && t < vh() - 6 && t < bt) { bt = t; best = el; }
        }
        if (!best) return;
        const st = scenes.some((s) => s.sec === best) ? stickOf(best) : HEAD;
        const y = dir > 0 ? scrollY + bt - st : scrollY + bt - vh(), d = Math.abs(y - scrollY);
        if (d < 4) return;
        const dur = Math.min(0.85, 0.4 + d / 2200);
        busyUntil = performance.now() + dur * 1000 + 120;
        glideTo(Math.round(y), dur);
      };
      setWheelFilter((d) => {
        if (d.event.type !== "wheel") return true;
        const now = performance.now(), gap = now - lastEvt; lastEvt = now;
        clearTimeout(idle); idle = window.setTimeout(settle, 90);
        // пока страница сама едет — колесо молчит; хвост того же жеста (инерция тачпада) тоже
        const ab = Math.abs(d.deltaY), grow = ab > lastAbs * 1.4 + 2; lastAbs = ab;
        // Иван, 11.12: ничто на странице не держит пользователя — колесо всегда двигает страницу.
        // Автодоводка, если едет, просто перебивается новым движением
        void grow; void tail; void gap;
        if (now < busyUntil) busyUntil = 0;
        const sg = Math.sign(d.deltaY); if (!sg) return true;
        dir = sg;
        const y = scrollTarget();
        bucket = Math.min(CAP, bucket + gap * RATE);
        // сцена с удержанием (Архитектура): встала — пока играет, колесо почти стоит и дальше 60 px
        // от места не пускает; вверх — так же, сцена играет назад
        wheelDir = sg;
        if (gap > 160) gestStart = now;
        // Иван, 12.12 (видео): сцены Архитектуры, Применения и Иконок — под контролем колеса. Секция
        // встала под шапкой — колесо крутит сцену, а не страницу: медленно — по чуть-чуть вперёд и назад,
        // резко — сцена доигрывает, и остаток жеста везёт страницу дальше. Никаких автодоводок и откатов.
        // У Иконок между светлой и тёмной — остановка: одним жестом её не проскочить, нужен новый скролл
        void exitUp; void exitBusy;
        for (const sc of scenes) if (sc.hold) {
          // темп тот же, что на подъезде: столько же пикселей скролла на долю сцены
          const yb = edgeOf(sc.sec), K = (vh() * 0.85 - stickOf(sc.sec)) / sc.lead, lo = sc.lead, m = sc.mid;
          // держим, пока сцена не доиграла на экране (не только пока колесо не докрутило её до конца) —
          // иначе быстрый жест проскакивал секцию, пока анимация догоняла (Иван, 12.12)
          if (sg > 0 && (sc.want < 1 || sc.cv < 0.97) && y < yb + 1 && y + d.deltaY > yb - 1) {
            const before = Math.max(0, yb - y), rest = d.deltaY - before;
            if (rest <= 0) break;
            let w = Math.max(sc.want, lo) + rest / K, over = Math.max(0, (w - 1) * K);
            w = Math.min(1, w);
            if (m !== undefined && w > m) {
              if (sc.want < m - 1e-4) { w = m; over = 0; sc.midGest = gestStart; }
              else if (Math.abs(sc.want - m) < 1e-4 && sc.midGest === gestStart) { w = m; over = 0; }
            }
            // секция уходит дальше, только когда сцена доиграла вся (Иван: «должна отыграть всю и тогда выходить»)
            if (sc.cv < 0.97) over = 0;
            sc.go(w); d.deltaY = before + over;
            return d.deltaY >= 0.3;
          }
          if (sg < 0 && (sc.want > lo || sc.cv > lo + 0.03) && y > yb - 1 && y + d.deltaY < yb + 1) {
            const before = Math.max(0, y - yb), rest = -d.deltaY - before;
            if (rest <= 0) break;
            let w = sc.want - rest / K, over = Math.max(0, (lo - w) * K);
            w = Math.max(lo, w);
            if (m !== undefined && w < m) {
              if (sc.want > m + 1e-4) { w = m; over = 0; sc.midGest = gestStart; }
              else if (Math.abs(sc.want - m) < 1e-4 && sc.midGest === gestStart) { w = m; over = 0; }
            }
            if (sc.cv > lo + 0.03) over = 0;
            sc.go(w); d.deltaY = -(before + over);
            return -d.deltaY >= 0.3;
          }
        }
        // сцены по скроллу: пока секция поднимается к шапке — колесо вдвое медленнее
        for (const sc of scenes) if (sc.scrub) { const t = top(sc.sec); if (t > scrubEnd(sc.sec) - 20 && t < vh() * 0.9) { d.deltaY *= 0.5; break; } }
        if (slowHere(sg)) {
          const m = Math.min(Math.abs(d.deltaY), bucket);
          bucket -= m;
          if (m < 0.5) return false;
          d.deltaY = sg * m;
        }
        // сцены не держат колесо: доехала до шапки — играет сама по времени (onFrame выше),
        // уехала выше — назад; страница при этом едет как обычно
        return true;
      });
      cleanups.push(() => { setWheelFilter(null); clearTimeout(idle); });
    }

    kick();
    return () => cleanups.reverse().forEach((f) => f());
  }, [bp]);

  return null;
}
