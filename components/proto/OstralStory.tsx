"use client";

/*
 * Сценарий страницы Ostral (десктоп от 1280 px).
 * Скролл — головка одного таймлайна, состояние целиком функция прогресса (отматывается назад).
 *
 * 1. Герой на весь экран — видео, не скролл (Иван, 15.12): при входе один раз играет начало
 *    трейлера до вспышки солнца, из вспышки возвращается первый кадр и стоит. Повтор — по наведению.
 *    Начали скроллить вниз — ролик сразу убран, стоит первый кадр; вернулись к герою — играет
 *    снова с начала (Иван, 23.12; lib/heroWatch).
 * 2. Тёмные полосы «Описание задачи» и «Заключение» въезжают сбоку, круглая деталь крутится.
 * 3. «Экраны» — горизонтальная лента, как lusion.co/projects/ddd_2024 (Иван, 15.12): встаёт на
 *    «Авторизации», прокрутка ведёт экраны вбок, соседи видны по бокам.
 *
 * Телефон (<800) и планшет (800–1279), 18.12: те же три оживления, скролл всегда нативный.
 * Герой — по высоте Figma, растёт с шириной; ролик играет один раз (Иван, 23.12). Полосы те же; на телефоне
 * чертёж сдвинут так, чтобы круглая деталь была в кадре. Лента экранов — та же липкая сцена,
 * карточка шире (88 % на телефоне, 72 % на планшете), лента по центру по высоте;
 * по тапу экран открывается крупно (общий Lightbox: щипок, двойной тап).
 * Иван, 22.12: на тач-экранах лента не липкая сцена, а шаги — страница встаёт на секции (текст
 * и лента целиком в экране), один свайп — один экран; после крайнего свайп наружу везёт страницу дальше.
 * При смене ширины (поворот, DevTools) сценарий собирается заново под свой брейкпоинт.
 *
 * Отключается при prefers-reduced-motion: остаётся свёрстанная страница.
 */
import { useEffect } from "react";
import { setClip } from "@/lib/clip";
import { TEXT_IN, TEXT_OUT, textIn, textOut } from "@/lib/heroText";
import { onReturn, onScrollAway } from "@/lib/heroWatch";
import { LEFT_ON } from "@/components/Lightbox";
import { glideTo, holdPage, jumpTo, scrollTarget } from "@/components/SmoothScroll";

type Mode = "m" | "t" | "d";
/** Листают пальцем. Ноутбук с сенсорным экраном и узкое окно с мышью — нет: там главный указатель мышь,
 *  и колесо крутит страницу как обычно (22.12, как в EazyChange) */
const COARSE = "(pointer: coarse)";
const modeNow = (): Mode => (innerWidth >= 1280 ? "d" : innerWidth >= 800 ? "t" : "m");
const VIDEO = "/video/ostral-hero.mp4";
const POSTER = "/video/ostral-hero-poster.webp";
const FLASH = "rgb(255, 237, 209)";   // средний цвет последнего кадра ролика (пик вспышки)

// Конец ролика на тач-экранах (Иван, 23.12: ни бежевого кадра, ни двух картинок сразу): закат гаснет
// в темноту, и только из полной темноты выходит первый кадр. Засветка в ролике с 4.85, бежевый пик с 5.0
const DUSK = 4.4, DARK = 4.75, DAWN = 0.6;   // начало и конец затемнения по времени ролика; выход из темноты, с
const NIGHT = "rgb(10, 8, 6)";

const POS_M = "50% 45%", POS_T = "50% 40%";   // какая часть кадра видна: телефон; планшет и десктоп

/*
 * Телефон и планшет (Иван, 22.12: «скачок» Hero при загрузке). Картинка из макета выше и крупнее
 * ролика: при перезагрузке мелькала она, потом код менял высоту и кадр. Теперь высота и первый
 * кадр ролика стоят сразу, стилями, до запуска кода; надпись OSTRAL уже есть в кадре.
 * Высота: телефон — видео мельче, в кадр влезает больше (Иван, 21.12); планшет — 16:9 по ширине,
 * не выше экрана; svh — чтобы не прыгало с адресной строкой.
 */
const HERO = "main > .figma-page:is(:nth-of-type(1), :nth-of-type(2)) > div";
const HERO_D = "main > .figma-page:nth-of-type(3) > div";
const PRE = `@media (max-width: 1279.98px) and (prefers-reduced-motion: no-preference) {
  ${HERO} { height: min(calc(100svh - 56px), max(406px, 56.25vw)) !important; }
  ${HERO} > div:first-child {
    inset: 0 !important; transform: none !important; aspect-ratio: auto !important;
    background-image: url(${POSTER}) !important; background-position: ${POS_T} !important;
  }
  ${HERO} > div p:first-child { opacity: 0; }
}
@media (max-width: 799.98px) and (prefers-reduced-motion: no-preference) {
  ${HERO} { height: clamp(300px, 80vw, 450px) !important; }
  ${HERO} > div:first-child { background-position: ${POS_M} !important; }
}
/* десктоп (22.12): тот же скачок, те же размеры, что ставит сценарий: экран минус шапка, подпись у нижнего края */
@media (min-width: 1280px) and (prefers-reduced-motion: no-preference) {
  ${HERO_D} { height: calc(100vh - 80px) !important; padding-bottom: 64px !important; }
  ${HERO_D} > div:first-child {
    inset: 0 !important; transform: none !important; aspect-ratio: auto !important;
    background-image: url(${POSTER}) !important; background-position: ${POS_T} !important;
  }
  ${HERO_D} > div p:first-child { opacity: 0; }
}`;

/** Ставится перед секциями, чтобы успеть до первой отрисовки героя */
export function OstralHeroPre() {
  return (
    <>
      <link rel="preload" as="image" href={POSTER} fetchPriority="high" />
      <style>{PRE}</style>
    </>
  );
}

export default function OstralStory() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const heroPlayed = { current: false };   // ролик Hero уже играл за этот заход
    let mode = modeNow();
    let stop = setup(mode, heroPlayed), raf = 0;
    // смена брейкпоинта: видна другая вёрстка из Figma — разбираем и собираем заново
    const onResize = () => {
      const m = modeNow();
      if (m !== mode) rebuild(m);
    };
    const rebuild = (m: Mode) => {
      stop(); stop = () => {}; mode = m;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { stop = setup(mode, heroPlayed); });
    };
    // сменился главный указатель (подключили мышь, включили эмуляцию в DevTools)
    const mq = matchMedia(COARSE), onPointer = () => rebuild(modeNow());
    addEventListener("resize", onResize); mq.addEventListener("change", onPointer);
    return () => { removeEventListener("resize", onResize); mq.removeEventListener("change", onPointer); cancelAnimationFrame(raf); stop(); };
  }, []);

  return null;
}

function setup(mode: Mode, heroPlayed: { current: boolean }): () => void {
    const HEAD = mode === "d" ? 80 : 56;   // шапка: h-14 до 1280, h-20 на десктопе
    const touch = mode !== "d";
    const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const cleanups: (() => void)[] = [];
    const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const out = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
    const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
    const vh = () => innerHeight;

    const sections = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((e) => e.offsetParent);
    const startsAs = (x: HTMLElement, ...names: string[]) => {
      const t = (x.innerText || "").trim().toLowerCase();
      return names.some((n) => t.startsWith(n));
    };
    const find = (...names: string[]) => sections.find((s) => startsAs(s, ...names));

    const onScroll: (() => void)[] = [];
    let raf = 0;
    const tick = () => { raf = 0; onScroll.forEach((f) => f()); };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", req, { passive: true });
    addEventListener("resize", req, { passive: true });
    cleanups.push(() => { removeEventListener("scroll", req); removeEventListener("resize", req); cancelAnimationFrame(raf); });

    const mainEl = sections[0]?.parentElement;
    if (mainEl) {
      const prev = mainEl.style.overflowX; mainEl.style.overflowX = "clip";
      cleanups.push(() => { mainEl.style.overflowX = prev; });
    }

    if (sections[0]) cleanups.push(hero(sections[0]));
    const problem = find("описание задачи", "problem statement");
    const conclusion = find("заключение", "conclusion");
    if (problem) cleanups.push(band(problem, -1));
    if (conclusion) cleanups.push(band(conclusion, 1));
    const design = find("экраны ключевых", "key screens");
    if (design) cleanups.push(touch && matchMedia(COARSE).matches ? stepScreens(design) : screens(design));
    req();

    return () => cleanups.forEach((f) => f());

    // ── 1. Герой: кусок трейлера как видео ────────────────────────────────
    // Иван, 15.12: не по скроллу. При входе на страницу один раз играет кусок трейлера
    // до вспышки солнца, из вспышки возвращается исходный кадр и стоит. Заново — по наведению.
    function hero(sec: HTMLElement) {
      const box = sec.firstElementChild as HTMLElement;
      const bg = box?.firstElementChild as HTMLElement;
      const [title, sub] = [...(box?.querySelectorAll<HTMLElement>("p, h1, h2, h3") ?? [])];
      if (!bg || !title) return () => {};
      const prev = { h: box.style.height, pad: box.style.paddingBottom };
      if (!touch) {
        box.style.height = `calc(100vh - ${HEAD}px)`;
        box.style.paddingBottom = "64px";   // подпись у нижнего края, ниже строки HUD из трейлера
      }
      // под роликом тот же первый кадр (OstralHeroPre) — не прячем, чтобы не мигало
      // надпись OSTRAL уже есть в кадре трейлера; своя остаётся для поиска и чтения с экрана
      title.style.opacity = "0";

      const video = document.createElement("video");
      video.muted = true; video.playsInline = true; video.preload = "auto"; video.poster = POSTER;
      video.setAttribute("playsinline", ""); video.setAttribute("muted", "");
      // Save-Data на телефоне/планшете: только первый кадр, без ролика
      // Листают пальцем (Иван, 23.12, iPhone 13): ролик играет на входе и при возврате к герою, без повтора
      // по тапу и после поворота. На iPhone перемотка на начало после конца запускала его снова, по кругу,
      // поэтому здесь не перематываем: для повтора ролик загружается заново (load), ролик уходит в темноту, под ним стоит первый кадр
      const once = touch || matchMedia(COARSE).matches;
      const still = touch && saveData;
      const seen = once && heroPlayed.current;   // уже играл до поворота: ждёт возврата к герою
      if (seen) { video.preload = "none"; video.style.opacity = "0"; }
      if (!still) setClip(video, VIDEO);
      video.setAttribute("aria-hidden", "true");
      const pos = mode === "m" ? POS_M : POS_T;
      Object.assign(video.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, pointerEvents: "none" });
      bg.after(video);
      const flash = document.createElement("div");
      Object.assign(flash.style, { position: "absolute", inset: "0", background: once ? NIGHT : FLASH, opacity: "0", pointerEvents: "none" });
      video.after(flash);

      // подпись гаснет, когда она опускает взгляд, и возвращается из вспышки
      const paint = (t: number, dur: number) => {
        // эффект подписи один на все кейсы (lib/heroText)
        if (sub) Object.assign(sub.style, t > dur ? textIn(((t - dur - 0.45) * 1000) / TEXT_IN) : textOut(((t - 2.1) * 1000) / TEXT_OUT));
        flash.style.opacity = t <= dur ? "0" : String(1 - out(seg(t, dur, dur + 1.1)));
      };
      const reset = () => { flash.style.opacity = "0"; if (sub) { sub.style.opacity = ""; sub.style.translate = ""; } };

      let run = 0, loop = 0, playing = false;
      // Иван, 23.12: начали скроллить вниз — ролик сразу убран, под ним тот же первый кадр. Именно
      // убран, а не растворяется: двух картинок сразу быть не должно
      let unwatch = () => {};
      const leave = () => {
        clearTimeout(startTimer); mo?.disconnect(); mo = null;
        run++; cancelAnimationFrame(loop); playing = false; heroPlayed.current = true;
        video.style.opacity = "0"; video.pause();
        reset();
        back.arm();
      };
      const watch = () => { unwatch(); unwatch = onScrollAway(leave); };
      const playOnce = () => {
        if (playing || still) return;
        const id = ++run;
        playing = heroPlayed.current = true;
        let darkAt = 0;   // когда стало совсем темно: ролик убран, дальше по часам
        const hide = () => { video.style.opacity = "0"; video.pause(); };
        const finish = () => { unwatch(); run++; playing = false; cancelAnimationFrame(loop); hide(); reset(); };
        const frame = (now: number) => {
          if (id !== run) return;
          if (!darkAt) {
            const t = video.currentTime, k = seg(t, DUSK, DARK);
            flash.style.opacity = String(k);
            if (sub) Object.assign(sub.style, textOut(((t - 2.1) * 1000) / TEXT_OUT));
            if (k >= 1) { darkAt = now; hide(); }
          } else {
            const k = clamp((now - darkAt) / 1000 / DAWN);
            if (k >= 1) return finish();
            flash.style.opacity = String(1 - k);
            if (sub) Object.assign(sub.style, textIn((now - darkAt) / TEXT_IN));
          }
          loop = requestAnimationFrame(frame);
        };
        // конец ролика ловим и событием: кадры могут не идти, пока вкладка в фоне
        video.addEventListener("ended", () => { if (id === run && !darkAt) finish(); }, { once: true });
        video.play().then(() => { if (id === run) loop = requestAnimationFrame(frame); }).catch(() => { if (id === run) finish(); });
      };
      const play = () => {
        if (once) return playOnce();
        if (playing || still) return;
        const id = ++run;
        playing = true;
        watch();
        video.currentTime = 0;
        video.style.opacity = "";
        let endedAt = 0;
        const frame = (now: number) => {
          if (id !== run) return;
          const dur = video.duration || 5.125;
          let t: number;
          // после перемотки на 0 ended снова false, поэтому конец помним сами (иначе свет обрывался, и повтор не работал)
          if (!endedAt && !video.ended) t = video.currentTime;
          else {
            // пик вспышки: под светом ставим первый кадр — из света выходит исходная картинка
            if (!endedAt) { endedAt = now; video.currentTime = 0; }
            t = dur + (now - endedAt) / 1000;
          }
          paint(t, dur);
          if (t < dur + 1.3) loop = requestAnimationFrame(frame);
          else { unwatch(); reset(); playing = false; }
        };
        video.play().then(() => { if (id === run) loop = requestAnimationFrame(frame); }).catch(() => { if (id !== run) return; unwatch(); reset(); playing = false; });
      };

      // старт после перехода от карточки (пока он идёт, у <html> класс card-dive)
      const root = document.documentElement;
      let startTimer = 0;
      const kick = () => { clearTimeout(startTimer); startTimer = window.setTimeout(() => { if (scrollY <= 40) play(); }, 250); };
      let mo: MutationObserver | null = null;
      if (root.classList.contains("card-dive")) {
        mo = new MutationObserver(() => { if (!root.classList.contains("card-dive")) { mo?.disconnect(); mo = null; kick(); } });
        mo.observe(root, { attributes: true, attributeFilter: ["class"] });
      } else if (!seen) kick();
      if (!still && !seen) watch();
      const back = onReturn(sec, () => {
        if (playing || still) return;
        clearTimeout(startTimer);
        // на iPhone перемотка после конца сама запускала ролик по кругу; load начинает его с чистого листа,
        // а пока он грузится, виден постер — тот же первый кадр
        if (once) { video.load(); video.style.opacity = ""; watch(); }
        play();
      });

      // повтор — только по наведению мыши на героя, и только когда ролик уже стоит
      const onEnter = () => play();
      if (!once) sec.addEventListener("mouseenter", onEnter);

      return () => {
        unwatch(); back.off(); run++; cancelAnimationFrame(loop); clearTimeout(startTimer); mo?.disconnect();
        sec.removeEventListener("mouseenter", onEnter);
        video.pause(); video.remove(); flash.remove(); reset();
        box.style.height = prev.h; box.style.paddingBottom = prev.pad; bg.style.visibility = ""; title.style.opacity = "";
      };
    }

    // ── 2. Тёмные полосы: въезд сбоку и вращение круглой детали ───────────
    function band(sec: HTMLElement, side: -1 | 1) {
      const box = sec.firstElementChild as HTMLElement;
      const bg = box?.firstElementChild as HTMLElement;
      sec.style.willChange = "translate";
      const FX = 0.7743, FY = 0.3008, FR = 0.1714;
      const SPIN = 300;   // градусов за весь въезд
      const disk = document.createElement("div");
      disk.setAttribute("aria-hidden", "true");
      const url = (bg?.style.backgroundImage.match(/url\([^)]*\)/) || [""])[0];
      Object.assign(disk.style, {
        position: "absolute", borderRadius: "50%", pointerEvents: "none", willChange: "transform",
        // Иван, 15.12: деталь того же цвета, что весь чертёж — берём фон полосы как есть, с её затемнением
        backgroundImage: bg?.style.backgroundImage || url, backgroundRepeat: "no-repeat",
        WebkitMaskImage: "radial-gradient(closest-side, #000 84%, transparent 100%)", maskImage: "radial-gradient(closest-side, #000 84%, transparent 100%)",
      });
      if (bg && url) bg.after(disk);
      let cx = 0, cy = 0;
      const prevBg = bg ? { l: bg.style.left, r: bg.style.right, w: bg.style.width } : null;
      const fit = () => {
        if (!bg) return;
        if (touch) {
          // телефон: в Figma деталь за правым краем. Чертёж ~2,2 ширины экрана (и не ниже
          // полосы), круглая деталь — у правого края, наполовину в кадре.
          // Иван, 21.12: на 768 деталь огромная, на 1024 хорошо. Чертёж не шире 825 px (как на 375),
          // но не уже 1,1 ширины полосы (как на 1024): деталь ~290–390 px, рисунка в кадре больше
          const sw = box.offsetWidth, sh = box.offsetHeight;
          const at = mode === "m" ? 0.84 : 0.8;
          const w = Math.max(Math.min(sw * 2.2, 825), sw * 1.1, sh * (2432 / 1744) * 1.02);
          Object.assign(bg.style, { width: `${w}px`, right: "auto", left: `${sw * at - FX * w}px` });
        }
        const W = bg.offsetWidth, H = bg.offsetHeight, L = bg.offsetLeft, T = bg.offsetTop, R = FR * W;
        cx = L + FX * W; cy = T + FY * H;
        Object.assign(disk.style, {
          left: `${cx - R}px`, top: `${cy - R}px`, width: `${2 * R}px`, height: `${2 * R}px`,
          backgroundSize: `${W}px ${H}px, ${W}px ${H}px`, backgroundPosition: `${-(cx - R - L)}px ${-(cy - R - T)}px`,
        });
      };
      fit();
      const ro = new ResizeObserver(fit); if (bg) ro.observe(bg); if (box) ro.observe(box);

      let cur = -1, target = 0, last = 0, loop = 0, absTop = 0;
      const paint = () => {
        sec.style.translate = `${side * (1 - io(cur)) * 100}% 0`;
        // Иван, 15.12: деталь крутится, пока полоса въезжает — разгон и торможение по тому же
        // ходу, что и сама полоса; доехала — стоит. Назад при прокрутке вверх так же
        const a = side * (1 - io(cur)) * SPIN;
        disk.style.transform = `rotate(${a.toFixed(2)}deg)`;
      };
      const step = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
        if (Math.abs(target - cur) < 0.001) cur = target;
        paint();
        loop = cur === target ? 0 : requestAnimationFrame(step);
      };
      onScroll.push(() => {
        const top = sec.getBoundingClientRect().top;
        absTop = top + scrollY;
        target = clamp((vh() - top) / (vh() * 0.6));
        if (cur < 0) { cur = target; paint(); return; }
        if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
        else paint();
      });
      return () => {
        cancelAnimationFrame(loop); ro.disconnect(); disk.remove(); sec.style.translate = ""; sec.style.willChange = "";
        if (bg && prevBg) Object.assign(bg.style, { left: prevBg.l, right: prevBg.r, width: prevBg.w });
      };
    }

    // ── 3т. Экраны на тач-экранах: один свайп — один экран (Иван, 22.12) ──
    // Текст секции и лента целиком в экране. Страница доезжает до секции — прокрутка выключается
    // (так же, как в EazyChange: пока iPhone катит страницу, касания до сайта не доходят, поэтому
    // страницу останавливаем, и тогда каждый свайп доходит). Свайп вверх/вниз или вбок — соседний
    // экран, переход по времени. На крайнем экране свайп наружу включает прокрутку и сам отвозит
    // страницу на полэкрана дальше.
    function stepScreens(sec: HTMLElement) {
      const wrap = sec.firstElementChild as HTMLElement;
      const blocks = [...wrap.children] as HTMLElement[];
      const intro = blocks[0];
      const rest = blocks.slice(1);
      const items: { label: string; url: string; text: string }[] = [];
      for (const b of rest) for (const p of b.querySelectorAll<HTMLElement>("p, h1, h2, h3")) {
        const pic = p.nextElementSibling as HTMLElement | null;
        const src = pic && [pic, ...pic.querySelectorAll<HTMLElement>("*")].map((e) => e.style.backgroundImage).find((u) => u && u.includes("url("));
        if (src) items.push({ label: p.textContent || "", url: src, text: (pic!.matches("[role=img]") ? pic! : pic!.querySelector("[role=img]"))?.getAttribute("aria-label") || p.textContent || "" });
      }
      if (items.length < 2) return () => {};
      rest.forEach((b) => { b.style.display = "none"; });
      const LAST = items.length - 1;
      const DUR = 600, EASE = "cubic-bezier(.65,0,.35,1)";
      const small = mode === "m";

      const stage = document.createElement("div");
      const track = document.createElement("div");
      Object.assign(stage.style, { position: "relative", background: "#fdfdff", overflow: "hidden", padding: "24px 0", boxSizing: "border-box" });
      Object.assign(track.style, { display: "flex", alignItems: "flex-start", willChange: "transform", transition: `transform ${DUR}ms ${EASE}` });
      track.setAttribute("data-lightbox-strip", "");   // в просмотре на весь экран экраны листаются (Иван, 25.12)
      stage.appendChild(track);
      intro.after(stage);

      const els = items.map((it) => {
        const fig = document.createElement("figure");
        Object.assign(fig.style, { margin: "0", flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: small ? "12px" : "20px", transformOrigin: "50% 40%", transition: `transform ${DUR}ms ${EASE}, opacity ${DUR}ms ${EASE}` });
        const cap = document.createElement("figcaption");
        Object.assign(cap.style, { fontSize: small ? "12px" : "14px", lineHeight: small ? "16px" : "20px", textTransform: "uppercase", letterSpacing: ".02em", color: "#64748b", textAlign: "center", whiteSpace: "nowrap" });
        cap.appendChild(document.createTextNode(it.label));
        const frame = document.createElement("div");
        Object.assign(frame.style, { position: "relative", width: "100%", borderRadius: small ? "6px" : "12px", overflow: "hidden", boxShadow: small ? "0 0 0 1px #cdd0f6, 0 16px 32px -18px rgba(13,18,46,.28)" : "0 0 0 1px #cdd0f6, 0 30px 60px -30px rgba(13,18,46,.28)", background: "#fff", cursor: "zoom-in" });
        frame.setAttribute("data-lightbox", ""); frame.setAttribute("data-lightbox-bare", ""); frame.setAttribute("role", "button"); frame.setAttribute("aria-label", it.text);
        const pic = document.createElement("div");
        Object.assign(pic.style, { position: "absolute", inset: "0", backgroundImage: it.url, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" });
        frame.appendChild(pic);
        fig.append(cap, frame);
        track.appendChild(fig);
        return { fig, frame };
      });

      // высота окна без строки адреса: не меняется, когда та прячется
      const stableH = () => {
        const e = document.createElement("div");
        e.style.cssText = "position:fixed;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
        document.body.append(e); const h = e.offsetHeight; e.remove();
        return h || innerHeight;
      };
      const FRAC = small ? 0.88 : 0.72;
      let i = 0, itemW = 0, gap = 0, avail = 0, blockH = 0, lastW = 0;
      const show = () => {
        track.style.transform = `translate3d(${-i * (itemW + gap)}px, 0, 0)`;
        els.forEach(({ fig }, k) => {
          const on = k === i;
          fig.style.transform = `scale(${on ? 1 : 0.9})`;
          fig.style.opacity = on ? "1" : "0.55";
        });
      };
      const layout = () => {
        if (innerWidth === lastW) return;
        lastW = innerWidth;
        avail = stableH() - HEAD;
        const capH = small ? 16 + 12 : 20 + 20;
        const introH = intro.offsetHeight;
        // планшет: текст и лента вместе влезают в экран; карточка сужается, если места по высоте мало.
        // Телефон (Иван, 23.12): экран всегда крупный, соседей по бокам не видно, на RU и EN одинаково;
        // длинный текст карточку не сужает, вместо этого под шапку уходит пустое поле над заголовком (lockY)
        const room = small ? avail - capH - 32 : avail - introH - capH - 48 - 16;
        const frameH = Math.max(140, Math.min((innerWidth * FRAC) * 1024 / 1440, room));
        itemW = Math.round(frameH * 1440 / 1024);
        gap = Math.round(Math.max(16, innerWidth * 0.04));
        blockH = introH + capH + frameH + 48;
        track.style.gap = `${gap}px`;
        track.style.paddingLeft = `${(innerWidth - itemW) / 2}px`;
        els.forEach(({ fig, frame }) => { fig.style.width = `${itemW}px`; frame.style.height = `${frameH}px`; });
        track.style.transition = "none"; show(); void track.offsetWidth; track.style.transition = `transform ${DUR}ms ${EASE}`;
      };
      layout();
      const onResize = () => layout();
      addEventListener("resize", onResize);
      // просмотр закрывается: лента сразу, без движения, стоит на том экране, до которого долистали
      track.addEventListener(LEFT_ON, (e) => {
        const k = els.findIndex(({ frame }) => frame === e.target);
        if (k < 0 || k === i) return;
        i = k;
        const parts = [track, ...els.map(({ fig }) => fig)], was = parts.map((p) => p.style.transition);
        parts.forEach((p) => { p.style.transition = "none"; });
        show(); void track.offsetWidth;
        parts.forEach((p, n) => { p.style.transition = was[n]; });
      });

      // где страница стоит, пока листаются экраны: блок «текст + лента» посередине под шапкой
      // (на телефоне блок бывает выше экрана: тогда виден его низ, лента целиком, без 16 px нижнего поля)
      const lockY = () => {
        const over = blockH - avail;
        return Math.round(intro.getBoundingClientRect().top + scrollY - HEAD + (over > 0 ? Math.max(0, over - 16) : over / 2));
      };

      let locked = false, busyUntil = 0, prevY = scrollY, passUntil = 0;
      const html = document.documentElement;
      const lock = () => {
        locked = true;
        jumpTo(lockY());
        holdPage(true);
        addEventListener("touchmove", onMove, { passive: false });
      };
      const release = (dir: number) => {
        locked = false;
        removeEventListener("touchmove", onMove);
        holdPage(false);
        prevY = scrollY;
        if (dir) glideTo(scrollY + dir * avail * 0.5, 0.6);
      };
      // «наверх», логотип, ссылки меню: сначала отпускаем страницу, потом едем мимо, не вставая на ленте
      const onLink = (e: MouseEvent) => {
        if (!(e.target as Element | null)?.closest?.(".back-to-top, a[href]")) return;
        passUntil = performance.now() + 2000;
        if (locked) release(0);
      };
      document.addEventListener("click", onLink, true);
      const step = (dir: number) => {
        const now = performance.now();
        if (now < busyUntil) return;
        const k = i + dir;
        if (k < 0 || k > LAST) { release(dir); return; }
        i = k; busyUntil = now + DUR * 0.85; show();
      };

      // доехали до секции (сверху или снизу) — встаём. Пролёт к верху по кнопке «наверх» не держим
      onScroll.push(() => {
        const y = scrollY, from = prevY; prevY = y;
        if (locked || y === from) return;
        const L = lockY();
        const crossed = (from < L && y >= L) || (from > L && y <= L);
        if (!crossed) return;
        // страницу везут кодом далеко или переставили разом (обновили, якорь) — мимо
        if (performance.now() < passUntil || Math.abs(y - from) > innerHeight * 2.5 || Math.abs(scrollTarget() - y) > avail) return;
        lock();
      });

      // палец: один свайп — один экран; ось — та, по которой провели больше
      let t0: { x: number; y: number; done: boolean } | null = null;
      const onStart = (e: TouchEvent) => {
        if (!locked || e.touches.length !== 1) { t0 = null; return; }
        if (html.style.overflow !== "hidden") holdPage(true);   // просмотр картинки закрылся и вернул прокрутку
        t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false };
      };
      function onMove(e: TouchEvent) {
        if (!locked) return;
        if (e.cancelable) e.preventDefault();
        if (!t0 || t0.done || e.touches.length !== 1) return;
        const dx = t0.x - e.touches[0].clientX, dy = t0.y - e.touches[0].clientY;   // > 0 — вперёд
        const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        if (Math.abs(d) < 24) return;
        t0.done = true; step(Math.sign(d));
      }
      addEventListener("touchstart", onStart, { passive: true });

      // колесо (планшет с мышью, DevTools): новый жест — шаг; держат колесо — шаги не чаще раза в 0,9 с
      let lastEvt = 0, lastStep = 0;
      const onWheel = (e: WheelEvent) => {
        if (!locked) return;
        if (e.cancelable) e.preventDefault();
        if (html.style.overflow !== "hidden") holdPage(true);
        const now = performance.now(), fresh = now - lastEvt > 160;
        lastEvt = now;
        if (Math.abs(e.deltaY) < 2 || (!fresh && now - lastStep < 900)) return;
        lastStep = now; step(Math.sign(e.deltaY));
      };
      addEventListener("wheel", onWheel, { passive: false });

      return () => {
        if (locked) { holdPage(false); locked = false; }
        document.removeEventListener("click", onLink, true);
        removeEventListener("touchmove", onMove); removeEventListener("touchstart", onStart);
        removeEventListener("wheel", onWheel); removeEventListener("resize", onResize);
        stage.remove(); rest.forEach((b) => { b.style.display = ""; });
      };
    }

    // ── 3. Экраны: горизонтальная лента (как lusion.co/projects/ddd_2024) ──
    // Иван, 15.12: нужна именно горизонтальная прокрутка, соседние экраны видны по бокам.
    // Страница встаёт на «Авторизации», дальше прокрутка ведёт ленту вбок. Экран в карточке
    // целиком (все 1440×1024); подпись чуть отстаёт от карточки; на скорости карточки
    // слегка сжимаются и клонятся по ходу.
    function screens(sec: HTMLElement) {
      const wrap = sec.firstElementChild as HTMLElement;
      const blocks = [...wrap.children] as HTMLElement[];
      const intro = blocks[0];
      const rest = blocks.slice(1);
      const items: { label: string; url: string; text: string }[] = [];
      for (const b of rest) for (const p of b.querySelectorAll<HTMLElement>("p, h1, h2, h3")) {
        const pic = p.nextElementSibling as HTMLElement | null;
        const src = pic && [pic, ...pic.querySelectorAll<HTMLElement>("*")].map((e) => e.style.backgroundImage).find((u) => u && u.includes("url("));
        if (src) items.push({ label: p.textContent || "", url: src, text: (pic!.matches("[role=img]") ? pic! : pic!.querySelector("[role=img]"))?.getAttribute("aria-label") || p.textContent || "" });
      }
      if (items.length < 2) return () => {};
      rest.forEach((b) => { b.style.display = "none"; });
      // sticky не работает внутри overflow: hidden
      const prevOv = wrap.style.overflow; wrap.style.overflow = "visible";
      // Иван, 15.12: текст оторван от экранов — отступ под текстом 80 → 24, над подписью 56 → 32
      const GAP_TOP = touch ? 24 : 32;
      const prevPad = intro.style.paddingBottom; if (!touch) intro.style.paddingBottom = "24px";

      const stage = document.createElement("div");
      const pin = document.createElement("div");
      const track = document.createElement("div");
      Object.assign(stage.style, { position: "relative", background: "#fdfdff" });
      Object.assign(pin.style, { position: "sticky", top: `${HEAD}px`, overflow: "hidden", display: "flex", alignItems: "flex-start", paddingTop: `${GAP_TOP}px`, boxSizing: "border-box" });
      Object.assign(track.style, { display: "flex", alignItems: "flex-start", willChange: "transform" });
      stage.appendChild(pin); pin.appendChild(track);
      intro.after(stage);

      const els = items.map((it) => {
        const fig = document.createElement("figure");
        Object.assign(fig.style, { margin: "0", flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: mode === "m" ? "12px" : "20px", transformOrigin: "50% 40%", willChange: "transform" });
        const cap = document.createElement("figcaption");
        Object.assign(cap.style, { fontSize: mode === "m" ? "12px" : "14px", lineHeight: mode === "m" ? "16px" : "20px", textTransform: "uppercase", letterSpacing: ".02em", color: "#64748b", textAlign: "center", whiteSpace: "nowrap" });
        cap.appendChild(document.createTextNode(it.label));
        const frame = document.createElement("div");
        Object.assign(frame.style, { position: "relative", width: "100%", borderRadius: mode === "m" ? "6px" : "12px", overflow: "hidden", boxShadow: mode === "m" ? "0 0 0 1px #cdd0f6, 0 16px 32px -18px rgba(13,18,46,.28)" : "0 0 0 1px #cdd0f6, 0 30px 60px -30px rgba(13,18,46,.28)", background: "#fff" });
        const pic = document.createElement("div");
        Object.assign(pic.style, { position: "absolute", inset: "0", backgroundImage: it.url, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" });
        frame.appendChild(pic);
        // телефон и планшет: экран мелкий — по тапу открывается крупно в общем Lightbox
        if (!touch) { pic.setAttribute("role", "img"); pic.setAttribute("aria-label", it.text); }
        if (touch) { frame.setAttribute("data-lightbox", ""); frame.setAttribute("data-lightbox-bare", ""); frame.setAttribute("role", "button"); frame.setAttribute("aria-label", it.text); frame.style.cursor = "zoom-in"; }
        fig.append(cap, frame);
        track.appendChild(fig);
        return { fig, frame, cap };
      });

      // карточка ~62 % ширины окна: по бокам видно соседей, экран целиком влезает по высоте
      // телефон и планшет: карточка шире (88 / 72 %), высота сцены по svh — адресная строка
      // не дёргает её; пересчёт только при смене ширины
      const FRAC = mode === "m" ? 0.88 : mode === "t" ? 0.72 : 0.62;
      // Иван, 21.12: на тач-экранах сцена не на весь экран, а по ленте (без пустот над и под ней);
      // встаёт посередине экрана
      let itemW = 0, gap = 0, travel = 0, lastW = 0, pinTop = HEAD;
      const layout = () => {
        if (touch && innerWidth === lastW) return;
        lastW = innerWidth;
        let H: number, frameH: number;
        if (touch) {
          const avail = document.documentElement.clientHeight - HEAD;
          const capH = mode === "m" ? 16 + 12 : 20 + 20;
          frameH = Math.min(avail - GAP_TOP * 2 - capH - 24, (innerWidth * FRAC) * 1024 / 1440);
          H = Math.round(frameH + capH + GAP_TOP * 2);
          pinTop = HEAD + Math.max(0, Math.round((avail - H) / 2));
          pin.style.height = `${H}px`;
          pin.style.top = `${pinTop}px`;
        } else {
          pin.style.height = `${vh() - HEAD}px`;
          H = pin.offsetHeight;
          frameH = Math.min(H - GAP_TOP - 56 - 40, (innerWidth * FRAC) * 1024 / 1440);
        }
        itemW = Math.round(frameH * 1440 / 1024);
        gap = Math.round(touch ? Math.max(16, innerWidth * 0.04) : Math.max(48, innerWidth * 0.04));
        travel = (items.length - 1) * (itemW + gap);
        stage.style.height = `${H + travel}px`;
        track.style.gap = `${gap}px`;
        track.style.paddingLeft = `${(innerWidth - itemW) / 2}px`;
        els.forEach(({ fig, frame }) => { fig.style.width = `${itemW}px`; frame.style.height = `${frameH}px`; });
      };
      layout();
      addEventListener("resize", layout);

      let x = 0, vel = 0, lastT = performance.now(), lastX = 0, loop = 0;
      const render = () => {
        const p = clamp((pinTop - stage.getBoundingClientRect().top) / Math.max(1, travel));
        x = -p * travel;
        track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
        const now = performance.now(), dt = Math.max(1, now - lastT) / 1000;
        const v = (x - lastX) / dt;
        lastT = now; lastX = x;
        vel += (v - vel) * (1 - Math.exp(-dt / 0.12));
        const k = clamp(Math.abs(vel) / 4000);
        const skew = clamp(-vel / 4000, -1, 1) * 3;
        const cx0 = innerWidth / 2;
        els.forEach(({ fig, cap }, i) => {
          const c = (innerWidth - itemW) / 2 + i * (itemW + gap) + x + itemW / 2;
          const d = clamp((c - cx0) / innerWidth, -1.2, 1.2);
          cap.style.transform = `translate3d(${(-d * 60).toFixed(1)}px, 0, 0)`;
          // Иван, 15.12 (как у Lusion DDD): соседний экран меньше и плавно расширяется,
          // пока доезжает до центра; уходящий так же сжимается
          const g = 1 - io(clamp(Math.abs(d) / 0.62));
          const grow = touch ? 0.9 + 0.1 * g : 0.8 + 0.2 * g;
          fig.style.transform = `scale(${(grow * (1 - 0.05 * k)).toFixed(4)}) skewX(${skew.toFixed(2)}deg)`;
          fig.style.opacity = String(1 - 0.35 * clamp(Math.abs(d) - 0.35));
        });
        if (Math.abs(vel) > 2) loop = requestAnimationFrame(() => { loop = 0; render(); });
      };
      onScroll.push(() => { if (!loop) render(); });

      return () => {
        cancelAnimationFrame(loop); removeEventListener("resize", layout);
        stage.remove(); rest.forEach((b) => { b.style.display = ""; });
        wrap.style.overflow = prevOv; intro.style.paddingBottom = prevPad;
      };
    }
}
