"use client";

/*
 * ПРОБА (не для выкладки): сценарий скролла для страницы EazyChange.
 * Работает поверх сгенерированной разметки — ничего в ней не переставляет,
 * только навешивает классы, переменные и пару canvas.
 *
 *  0. Секции от героя до Design System выезжают снизу под шапку и накрывают предыдущую,
 *     накрытая темнеет. Длинные секции сначала прокручиваются до конца.
 *  1. Герой: при входе — импульсы по сети из начала трейлера (один раз);
 *     при прокрутке логотип и подпись уходят вверх быстрее страницы и гаснут.
 *  2. Вся страница: тексты поднимаются из маски, картинки мягко «доезжают» (CSS view()).
 *  3. Полоса прогресса под шапкой.
 *  4. Core user flow — шаги загораются по очереди, стрелки дорисовываются.
 *  5. Information Architecture — секция въезжает целиком, одним блоком.
 *  6. Logo design — сетки шрифтов и иконок едут в разные стороны.
 *  7. Renaming — элементы логотипов по очереди: значок, буквы, стрелка, второй значок, буквы.
 *  8. Final screens — группы экранов встают под шапку и сменяют друг друга; скриншоты стоят.
 *  9. Problem statement и Conclusion — въезжают сбоку (слева и справа); сеть (первая версия)
 *     проигрывается сама, когда полоса встала; при прокрутке вверх — обратно.
 * Всё отключается при prefers-reduced-motion.
 */
import type { FlowSteps } from "@/lib/eazychange/flowSteps";
import { mountFlowStage } from "@/lib/eazychange/flowStage";
import graph from "@/lib/eazychange/bandGraph.json";
import scene from "@/lib/eazychange/heroScene.json";
import { mountTouchCover, mountTouchFlow } from "@/lib/eazychange/touchStory";
import { useEffect, useState } from "react";
import { glideTo, jumpTo, scrollTarget, setWheelFilter } from "@/components/SmoothScroll";

const CSS = `
@keyframes ss-rise { from { opacity: 0; translate: 0 18px; } to { opacity: 1; translate: 0 0; } }
@keyframes ss-mask { from { clip-path: inset(0 0 100% 0); translate: 0 60%; } to { clip-path: inset(0 0 -20% 0); translate: 0 0; } }
@keyframes ss-zoom { from { scale: 1.06; opacity: .4; } to { scale: 1; opacity: 1; } }
@keyframes ss-block { from { opacity: 0; translate: 0 80px; } to { opacity: 1; translate: 0 0; } }
@keyframes ss-progress { from { scale: 0 1; } to { scale: 1 1; } }
@supports (animation-timeline: view()) {
  .ss-text { animation: ss-rise linear both; animation-timeline: view(); animation-range: entry 0% entry 80%; }
  .ss-head { animation: ss-mask linear both; animation-timeline: view(); animation-range: entry 10% cover 30%; }
  .ss-media { animation: ss-zoom linear both; animation-timeline: view(); animation-range: entry 0% cover 35%; }
  .ss-block { animation: ss-block linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; }
  .ss-bar { animation: ss-progress linear both; animation-timeline: scroll(root); }
}
.ss-bar { position: fixed; left: 0; right: 0; top: 80px; height: 2px; background: #0251FA; transform-origin: 0 50%; z-index: 49; pointer-events: none; }
@media (max-width: 1279px) { .ss-bar { top: 56px; } }
`;

type Pt = [number, number];

export default function ScrollStory() {
  // Сцены меряют страницу один раз при запуске. Ширина поменялась (DevTools, поворот телефона или
  // планшета) — всё снимается и ставится заново: иначе на 768 оставались десктопные остановки (18.12),
  // а сеть в тёмных полосах — шириной 375, только слева (19.12). На десктопе раскладка одна, там
  // важен лишь переход через 1280. Высота не в счёт: на телефоне её меняет адресная строка
  const [layout, setLayout] = useState<number | null>(null);
  useEffect(() => {
    const read = () => setLayout(innerWidth >= 1280 ? 1280 : innerWidth);
    let timer = 0;
    const onResize = () => { clearTimeout(timer); timer = window.setTimeout(read, 150); };   // тянут край окна — один раз в конце
    read(); addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); };
  }, []);
  useEffect(() => {
    if (layout === null) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const bar = document.createElement("div");
    bar.className = "ss-bar";
    document.body.appendChild(bar);

    const cleanups: (() => void)[] = [];
    let dead = false;
    cleanups.push(() => { dead = true; });
    const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    // часы: в браузере — обычные; при записи видео их подменяет скрипт записи
    const clock = () => ((window as any).__ssClock ? (window as any).__ssClock() : performance.now());
    const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    // видимая версия страницы (десктоп / планшет / телефон — три копии разметки)
    const desktop = innerWidth >= 1280;
    // На телефоне и планшете (17.12) весь кейс — одна копия разметки из Figma: секции —
    // прямые потомки её корня (герой, обзор, описание задачи… заключение), «Смотрите также» — отдельно.
    // На десктопе секция — обёртка .figma-page, её содержимое — первый потомок; boxOf выравнивает разницу
    const pages = [...document.querySelectorAll<HTMLElement>(".figma-page")].filter((e) => e.offsetParent);
    const sections = desktop || !pages[0]?.firstElementChild
      ? pages
      : [...(pages[0].firstElementChild.children as HTMLCollectionOf<HTMLElement>), ...pages.slice(1)];
    const boxOf = (s: HTMLElement) => ((desktop || s.classList.contains("figma-page")) ? s.firstElementChild as HTMLElement | null : s);
    // секции узнаём по заголовку — английскому или русскому (страницы EN и RU одни и те же)
    const RU: Record<string, string> = {
      "see also": "смотрите также", personas: "персоны", "information architecture": "информационная архитектура",
      "logo design": "разработка логотипа", renaming: "смена названия", "final screens": "финальные экраны",
      "design system": "дизайн система", "problem statement": "описание задачи", conclusion: "заключение",
      research: "исследование", "paper prototypes": "бумажные прототипы",
    };
    const startsAs = (x: HTMLElement, name: string) => {
      const t = (x.innerText || "").trim().toLowerCase();
      return t.startsWith(name) || (!!RU[name] && t.startsWith(RU[name]));
    };
    const find = (start: string) => sections.find((s) => startsAs(s, start.toLowerCase()));
    const vh = () => innerHeight;
    const topOf = (el: Element) => el.getBoundingClientRect().top;

    // ── 2. тексты и картинки ─────────────────────────────────────────────
    const hero = sections[0];
    const more = find("see also");
    for (const s of sections) {
      if (s === hero || s === more) continue;
      s.querySelectorAll<HTMLElement>("p, h1, h2, h3").forEach((p) => {
        const fs = parseFloat(getComputedStyle(p).fontSize);
        p.classList.add(fs >= 28 ? "ss-head" : "ss-text");
      });
      s.querySelectorAll<HTMLElement>("img, div[style*='url(']").forEach((m) => {
        const r = m.getBoundingClientRect();
        if (r.width >= 300 && r.height >= 120 && !m.closest("[data-ss-skip]")) m.classList.add("ss-media");
      });
    }

    // общий цикл: всё, что зависит от прокрутки, считается здесь
    const onScroll: (() => void)[] = [];
    let raf = 0;
    const tick = () => { raf = 0; onScroll.forEach((f) => f()); };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener("scroll", req, { passive: true });
    addEventListener("resize", req, { passive: true });
    cleanups.push(() => { removeEventListener("scroll", req); removeEventListener("resize", req); });

    // прогресс элемента: 0 — верх элемента на линии a (доля экрана), 1 — на линии b
    // прогресс считается по «естественному» месту элемента — как если бы секция не прилипала,
    // поэтому ход внутри прилипшей секции доигрывает, пока она стоит
    const afterOf = new Map<HTMLElement, HTMLElement>();
    const natTop = (el: Element) => {
      const sec = (el as HTMLElement).closest<HTMLElement>(".figma-page");
      const after = sec && afterOf.get(sec);
      if (!sec || !after) return topOf(el);
      return after.getBoundingClientRect().top - sec.offsetHeight + (topOf(el) - topOf(sec));
    };
    const prog = (el: Element, a: number, b: number) => clamp((vh() * a - natTop(el)) / (vh() * (a - b)));

    // докатывание: только после быстрого или среднего движения. Колесо отпустили —
    // сразу продолжаем движение плавно (ease-out), а не ждём полной остановки.
    // Медленно и аккуратно докрутил до середины — не трогаем.
    const snaps: ((y: number, dir: number) => number | null)[] = [];
    let gateUntil = 0;   // до этого момента страница держит блок-остановку, колесо не действует
    let freeUntil = 0;   // до этого момента страница едет сама (кнопка «наверх») — остановки не ловят
    // секция не пускает следующую, пока её анимация не доиграла, плюс короткая пауза:
    // колесо подводит страницу ровно к месту, где следующая вот-вот покажется, и там ждёт
    // edge — своя граница (позиция прокрутки), если ждать надо не следующую секцию
    type Wait = { sec: HTMLElement; ready: () => boolean; finish: () => void; edge?: () => number };
    const waits: Wait[] = [];
    // то же при прокрутке вверх: страница встаёт на edge и ждёт, пока сцена отыграет назад
    const upWaits: { ready: () => boolean; finish: () => void; edge: () => number }[] = [];
    const waitEdge = (w: Wait) => {
      if (w.edge) return w.edge();
      const next = sections[sections.indexOf(w.sec) + 1];
      return next ? scrollY + secTop(next) - vh() : Infinity;   // дальше следующая секция начнёт наезжать
    };
    // ждём ли мы чего-то между текущим местом и точкой t
    const blocked = (t: number) => waits.some((w) => { const yb = waitEdge(w); return scrollY <= yb + 4 && t > yb + 1 && !w.ready(); });

    // ── скорость колеса, как у oryzo: медленно — один к одному, быстро и средне — одинаково.
    // У колеса есть «запас» шагов, он пополняется с постоянной скоростью; резкий взмах
    // не уносит страницу дальше, чем средний.
    // Иван, 10.12: медленное колесо — только там, где посреди экрана сцена по скроллу.
    // В секциях без анимации прокрутка как на всём сайте (главная): без ограничителя.
    // Прилипшие секции формально «в экране», даже когда их накрыли, — поэтому смотрим,
    // что реально видно в точке посреди экрана
    const slowEls: HTMLElement[] = [sections[0], sections[1], find("problem statement"), find("logo design"), find("renaming"), find("conclusion")].filter((x): x is HTMLElement => !!x);
    const slowHere = (dir: number) => (dir > 0 ? [0.5, 0.85] : [0.15, 0.5]).some((k) => {
      const hit = document.elementFromPoint(innerWidth / 2, vh() * k);
      return !!hit && slowEls.some((e) => e.contains(hit));
    });
    let flow: FlowSteps | undefined;   // «Основной поток»: пока он стоит, колесо листает его шаги
    if (desktop) {
      const RATE = 3.2, CAP = 260;   // пикселей в миллисекунду; запас на один рывок
      let bucket = CAP, lastEvt = 0, tail = false;
      setWheelFilter((d) => {
        if (d.event.type !== "wheel") return true;
        if (flow && !flow.wheel(d)) return false;
        const now = performance.now(), gap = now - lastEvt; lastEvt = now;
        // блок держит: шаги гасятся, и хвост того же жеста (инерция тачпада) тоже —
        // дальше страница поедет только от нового движения
        if (now < gateUntil) { tail = true; return false; }
        if (tail) { if (gap < 160) return false; tail = false; }
        bucket = Math.min(CAP, bucket + gap * RATE);
        if (slowHere(Math.sign(d.deltaY))) {
          const m = Math.min(Math.abs(d.deltaY), bucket);
          bucket -= m;
          if (m < 0.5) return false;
          d.deltaY = Math.sign(d.deltaY) * m;
        }
        if (d.deltaY > 0) for (const w of waits) {
          const yb = waitEdge(w);
          const tgt = scrollTarget();
          if (scrollY > yb + 4 || tgt + d.deltaY <= yb || w.ready()) continue;
          w.finish();                                      // дошли до края — анимация доигрывает сама
          const room = yb - tgt;
          if (room < 0.5) return false;
          d.deltaY = room;
        }
        if (d.deltaY < 0) for (const w of upWaits) {
          const yb = w.edge();
          const tgt = scrollTarget();
          if (scrollY < yb - 4 || tgt + d.deltaY >= yb || w.ready()) continue;
          w.finish();                                      // дошли до края сверху вниз по ленте — сцена играет назад
          const room = tgt - yb;
          if (room < 0.5) return false;
          d.deltaY = -room;
        }
        return true;
      });
      cleanups.push(() => setWheelFilter(null));
    } else {
      setWheelFilter((d) => !flow || flow.wheel(d));   // узкое окно с мышью или тачпадом; палец сюда не попадает
      cleanups.push(() => setWheelFilter(null));
    }
    {
      let idle = 0, gliding = 0, dir = 1;
      const hist: [number, number][] = [];
      const onScrollSample = () => {
        const now = performance.now();
        if (hist.length && scrollY !== hist[hist.length - 1][1]) dir = scrollY > hist[hist.length - 1][1] ? 1 : -1;
        hist.push([now, scrollY]);
        while (hist.length && now - hist[0][0] > 250) hist.shift();
      };
      const settle = () => {
        if (performance.now() < gliding || performance.now() < gateUntil + 300) return;
        // любое движение колеса доводит до места в свою сторону — даже один слабый щелчок
        // (раньше при скорости ниже 350 px/с не доводило, и приходилось докручивать; Иван, 10.12)
        for (const f of snaps) {
          const t = f(scrollY, dir);
          if (t !== null && Math.abs(t - scrollY) > 4) {
            if (blocked(t)) return;   // докатывание не перескакивает через ожидание
            const d = Math.abs(t - scrollY), dur = Math.min(0.85, 0.4 + d / 2200);   // быстрее, чем было (0,7–1,4 с)
            gliding = performance.now() + dur * 1000 + 150; glideTo(t, dur); return;
          }
        }
      };
      const onWheel = () => { clearTimeout(idle); idle = window.setTimeout(settle, 90); };
      addEventListener("scroll", onScrollSample, { passive: true });
      addEventListener("wheel", onWheel, { passive: true });
      cleanups.push(() => { removeEventListener("scroll", onScrollSample); removeEventListener("wheel", onWheel); clearTimeout(idle); });
    }

    // ── 0. Секции накрывают друг друга ───────────────────────────────────
    const pageBg = (e: HTMLElement) => {
      for (let x: HTMLElement | null = e.firstElementChild as HTMLElement; x; x = x.firstElementChild as HTMLElement) {
        const c = getComputedStyle(x).backgroundColor; if (c && c !== "rgba(0, 0, 0, 0)") return c;
        if (x.children.length !== 1) break;
      }
      const b = getComputedStyle(document.body).backgroundColor;
      return b && b !== "rgba(0, 0, 0, 0)" ? b : "#fff";
    };
    const beforeOf = new Map<HTMLElement, HTMLElement>();
    const secTop = (sec: HTMLElement) => {
      const a = afterOf.get(sec); if (a) return a.getBoundingClientRect().top - sec.offsetHeight;
      const b = beforeOf.get(sec); if (b) return b.getBoundingClientRect().top;
      return sec.getBoundingClientRect().top;
    };
    const dsIdx = sections.findIndex((x) => startsAs(x, "design system"));
    const stackSecs = desktop && dsIdx > 0 ? sections.slice(0, dsIdx + 1) : [];
    const HEAD = 80, HOLD = Math.round(vh() * 0.3);
    // Иван, 10.12 (запись 20:33): у этих секций эффекты по прокрутке убраны — обычная прокрутка,
    // без прилипания, без наезда на соседей, без появлений текста и картинок. Секция прилипает
    // и её накрывает следующая только там, где обе соседки с эффектом (Логотип → Смена названия →
    // Финальные экраны); Описание задачи и Заключение по-прежнему въезжают сбоку
    const plain = (x?: HTMLElement) => !!x && ["research", "information architecture", "paper prototypes", "design system"].some((n) => startsAs(x, n));
    const keep = (i: number) => !!sections[i] && !plain(sections[i]) && i < stackSecs.length;
    // тёмная полоса и секция перед ней идут обычным потоком, без прилипания: полоса появляется
    // строго под своей секцией (Overview, Design System), следом идёт следующая
    const isBand = (x?: HTMLElement) => !!x && ["problem statement", "conclusion"].some((n) => startsAs(x, n));
    const inFlow = (i: number) => i > 0 && (isBand(sections[i]) || isBand(sections[i + 1]));
    stackSecs.forEach((sec, i) => {
      if (i > 0 && (!keep(i) || !keep(i + 1))) {
        // обычный поток: секция просто едет вместе со страницей
        const after = document.createElement("div"); after.style.height = "0";
        sec.after(after); afterOf.set(sec, after); cleanups.push(() => after.remove());
        sec.style.position = "relative"; sec.style.zIndex = String(i + 1); sec.style.background = pageBg(sec);
        // наезжает на прилипшую (Финальные экраны на Смену названия) — тень по верхнему краю, как было
        if (sections[i - 1].style.position === "sticky") sec.style.boxShadow = "0 -20px 40px -20px rgba(13,18,46,.22)";
        return;
      }
      if (inFlow(i)) {
        const after = document.createElement("div"); after.style.height = "0";
        sec.after(after); afterOf.set(sec, after); cleanups.push(() => after.remove());
        sec.style.position = "relative"; sec.style.zIndex = String(i + 1); sec.style.background = pageBg(sec);
        sec.style.boxShadow = "0 -20px 40px -20px rgba(13,18,46,.22)";
        if (isBand(sec) && sections[i + 1]) {
          // Problem statement доезжает до шапки и стоит; Research наезжает на него отдельной
          // карточкой, полоса под ней темнеет — как у остальных секций. (Посередине экрана
          // стоять нельзя: выше остаётся пустое место, а в нём видна прилипшая шапка-герой.)
          sec.style.position = "sticky";
          sec.style.top = `${HEAD}px`;
          const dim = document.createElement("div");
          Object.assign(dim.style, { position: "absolute", inset: "0", background: "#0d122e", opacity: "0", pointerEvents: "none", zIndex: "40" });
          sec.appendChild(dim); cleanups.push(() => dim.remove());
          const next = sections[i + 1];
          onScroll.push(() => { dim.style.opacity = String(0.32 * io(clamp((vh() - secTop(next)) / (vh() - HEAD)))); });
          // Research остановилась на полпути — докатываем до шапки (вниз) или обратно под край (вверх), как остальные
          snaps.push((y, dir) => {
            const top = secTop(next);
            if (top <= HEAD + 6 || top >= vh() - 6) return null;
            return dir > 0 ? y + top - HEAD : y + top - vh();
          });
        }
        return;
      }
      // короткая секция тянется на весь экран: пока она стоит, ниже ничего не видно и запас незаметен
      const box = sec.firstElementChild as HTMLElement | null;
      // тёмная полоса (Problem statement) остаётся узкой, как была: без растяжки и без паузы после
      const narrow = !!box && getComputedStyle(box).backgroundImage.includes("gradient") && sec.offsetHeight < vh() - HEAD;
      if (i && !narrow && sec.offsetHeight < vh() - HEAD) sec.style.minHeight = `${vh() - HEAD}px`;
      // запас прокрутки после секции: она стоит, следующая ещё не поехала
      const after = document.createElement("div");
      after.style.height = i && !narrow ? `${HOLD}px` : "0";
      sec.after(after); afterOf.set(sec, after); cleanups.push(() => after.remove());
      sec.style.position = "sticky";
      // длинная — прилипает, когда дошла до низа. Высота меняется, когда догружаются картинки
      // и когда сцены добавляют запас прокрутки (Final screens) — место прилипания следует за ней,
      // иначе секция встаёт раньше, чем доиграла
      const fitTop = () => { sec.style.top = `${Math.min(HEAD, vh() - sec.offsetHeight)}px`; };
      fitTop();
      const ro = new ResizeObserver(fitTop); ro.observe(sec);
      addEventListener("resize", fitTop);
      cleanups.push(() => { ro.disconnect(); removeEventListener("resize", fitTop); });
      sec.style.zIndex = String(i + 1);
      // тень по верхнему краю — только когда секция наезжает на прилипшую предыдущую.
      // Разработка логотипа идёт после простых секций и ни на что не наезжает — без тени (Иван, 10.12)
      const coversPrev = i > 0 && sections[i - 1].style.position === "sticky";
      if (i) { sec.style.background = pageBg(sec); if (coversPrev) sec.style.boxShadow = "0 -20px 40px -20px rgba(13,18,46,.22)"; }
      const dim = document.createElement("div");
      Object.assign(dim.style, { position: "absolute", inset: "0", background: "#0d122e", opacity: "0", pointerEvents: "none", zIndex: "40" });
      sec.appendChild(dim);
      cleanups.push(() => dim.remove());
      const next = sections[i + 1];
      onScroll.push(() => {
        const t = next ? io(clamp((vh() - secTop(next)) / (vh() - HEAD))) : 0;
        dim.style.opacity = String(0.32 * t);   // без масштаба: у полноширинных секций открывались бы края
      });
      // следующая остановилась на полпути — докатываем её до шапки или обратно вниз
      if (next) snaps.push((y, dir) => {
        const top = secTop(next);
        if (top <= HEAD + 6 || top >= vh() - 6) return null;
        // вверх к герою — до самого начала страницы: герой бывает выше окна,
        // и «Overview за нижним краем» тогда ещё не верх — логотип с подписью уже уехали
        return dir > 0 ? y + top - HEAD : i === 0 ? 0 : y + top - vh();
      });
    });
    // секции после стопки (Conclusion, See also) едут поверх неё как обычно
    sections.slice(stackSecs.length).forEach((sec, j) => {
      if (!stackSecs.length) return;
      sec.style.position = "relative";
      sec.style.zIndex = String(stackSecs.length + 1 + j);
      sec.style.background = pageBg(sec);
      const m = document.createElement("div"); m.style.height = "0"; sec.before(m); beforeOf.set(sec, m); cleanups.push(() => m.remove());
    });

    // ── 0б. Тёмные полосы въезжают сбоку, а не снизу: Problem statement слева, Conclusion справа.
    // Полоса идёт в общем потоке на своём месте и по мере появления выезжает по горизонтали:
    // с разгоном и торможением, сглажено по времени.
    // На телефоне и планшете (17.12) — так же: полосы стоят в общем потоке, прокрутка нативная
    if (stackSecs.length || !desktop) {
      // уехавшая за край полоса не должна давать горизонтальную прокрутку; clip не ломает sticky
      const mainEl = sections[0].parentElement!;
      const prevOv = mainEl.style.overflowX; mainEl.style.overflowX = "clip";
      cleanups.push(() => { mainEl.style.overflowX = prevOv; });
      for (const [name, side] of [["problem statement", -1], ["conclusion", 1]] as const) {
        const sec = find(name);
        if (!sec) continue;
        sec.querySelectorAll(".ss-text, .ss-head").forEach((e) => e.classList.remove("ss-text", "ss-head"));
        sec.style.willChange = "transform";
        // место полосы, пока она не доехала, — фон секции над ней (Design System), а не то,
        // что стоит в стопке под страницей (иначе сквозь щель видна последняя группа Final screens)
        const prev = sections[sections.indexOf(sec) - 1];
        if (side > 0 && prev && stackSecs.length) {
          const slot = document.createElement("div");
          Object.assign(slot.style, { position: "absolute", left: "0", right: "0", top: "100%", background: pageBg(prev), pointerEvents: "none" });
          const fit = () => { slot.style.height = `${sec.offsetHeight}px`; };
          fit(); prev.appendChild(slot);
          const ro = new ResizeObserver(fit); ro.observe(sec);
          cleanups.push(() => { ro.disconnect(); slot.remove(); });
        }
        let cur = -1, target = 0, last = 0, loop = 0;
        const paint = () => { sec.style.translate = `${side * (1 - io(cur)) * 100}% 0`; };
        const step = (now: number) => {
          const dt = Math.min(0.1, (now - last) / 1000); last = now;
          cur += (target - cur) * (1 - Math.exp(-dt / 0.22));
          if (Math.abs(target - cur) < 0.001) cur = target;
          paint();
          loop = cur === target ? 0 : requestAnimationFrame(step);
        };
        onScroll.push(() => {
          // 0 — верх полосы у нижнего края окна, 1 — поднялась до 40 % высоты окна
          target = clamp((vh() - sec.getBoundingClientRect().top) / (vh() * 0.6));
          if (cur < 0) { cur = target; paint(); return; }
          if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
        });
        cleanups.push(() => cancelAnimationFrame(loop));
      }
    }

    // ── 0в. Problem statement и Conclusion — блоки-остановки: проскочить нельзя.
    // Подъехали к блоку (вниз или вверх) — страница сама мягко доводит его до середины
    // экрана и держит, пока он въезжает и сеть отыгрывает. Потом колесо снова работает.
    // Иван, 10.12: «каждый scroll должен работать» — остановки, которые держали колесо, сняты
    const GATES = false as boolean;
    if (stackSecs.length && GATES) {
      for (const name of ["problem statement", "conclusion"]) {
        const sec = find(name);
        if (!sec) continue;
        let armed = true, lastY = scrollY;
        const stopY = () => Math.round(secTop(sec) + scrollY - (HEAD + Math.max(0, (vh() - HEAD - sec.offsetHeight) / 2)));
        onScroll.push(() => {
          const y = scrollY, s = stopY(), w = vh(), prev = lastY;
          lastY = y;
          if (!armed) { if (Math.abs(y - s) > w * 0.9) armed = true; return; }   // ушли от блока — снова ловит
          if (performance.now() < gateUntil || performance.now() < freeUntil) return;
          const down = prev < s - 2 && y >= s - w * 0.3 && y <= s + w * 0.6;
          const up = prev > s + 2 && y <= s + w * 0.3 && y >= s - w * 0.6;
          if (!down && !up) return;
          armed = false;
          const dur = Math.min(0.9, 0.45 + Math.abs(s - y) / 900);
          gateUntil = performance.now() + (dur + 0.4) * 1000;   // только доводка и короткий миг — дальше колесо снова работает
          glideTo(s, dur, true);
        });
      }
    }

    // ── 3б. Кнопка «наверх» справа внизу: появляется после первого экрана ──
    {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "back-to-top";   // отступы на телефоне и планшете — в app/globals.css
      btn.setAttribute("aria-label", "Back to top");
      btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';
      Object.assign(btn.style, {
        position: "fixed", right: "32px", bottom: "32px", zIndex: "60", width: "48px", height: "48px", borderRadius: "50%",
        display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
        // обводка той же толщины, что линия стрелки (2 px); стрелка без наведения — цвет пунктов шапки
        background: "#fff", color: "var(--color-muted, #64748b)", border: "2px solid var(--color-muted, #64748b)", boxShadow: "0 8px 24px -8px rgba(13,18,46,.25)",
        opacity: "0", translate: "0 16px", pointerEvents: "none", transition: "opacity .3s, translate .3s, color .2s, border-color .2s, box-shadow .2s",
      });
      // наведение: фон остаётся белым, стрелка и тень — индиго (--color-accent)
      btn.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;   // на тач-экране «наведение» залипло бы после касания
        btn.style.color = "var(--color-accent, #4f46e5)"; btn.style.borderColor = "var(--color-accent, #4f46e5)";
        btn.style.boxShadow = "0 10px 28px -6px rgba(79,70,229,.45)";
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.color = "var(--color-muted, #64748b)"; btn.style.borderColor = "var(--color-muted, #64748b)"; btn.style.boxShadow = "0 8px 24px -8px rgba(13,18,46,.25)";
      });
      // наверх: длинный путь через все сцены дёргается. Поэтому страница на миг прикрывается
      // занавесом под шапкой, переносится на полтора экрана от верха и оттуда плавно
      // доезжает до самого начала, тормозя в конце
      const curtain = document.createElement("div");
      curtain.className = "back-to-top-curtain";
      Object.assign(curtain.style, { position: "fixed", left: "0", right: "0", top: "80px", bottom: "0", background: "#fff", zIndex: "48", opacity: "0", pointerEvents: "none", transition: "opacity .18s ease-out" });
      document.body.appendChild(curtain); cleanups.push(() => curtain.remove());
      btn.addEventListener("click", () => {
        const near = Math.round(vh() * 1.5);
        if (scrollY <= near) { freeUntil = performance.now() + 1100; glideTo(0, 0.9, true); return; }
        freeUntil = performance.now() + 1600;
        curtain.style.transition = "opacity .18s ease-out"; curtain.style.opacity = "1";
        setTimeout(() => {
          jumpTo(near);
          requestAnimationFrame(() => {
            curtain.style.transition = "opacity .45s ease-out"; curtain.style.opacity = "0";
            glideTo(0, 1.1, true);
          });
        }, 190);
      });
      document.body.appendChild(btn);
      cleanups.push(() => btn.remove());
      onScroll.push(() => {
        const on = scrollY > vh();
        btn.style.opacity = on ? "1" : "0";
        btn.style.translate = on ? "0 0" : "0 16px";
        btn.style.pointerEvents = on ? "auto" : "none";
      });
    }

    // ── 1. Герой: логотип и подпись уходят вверх ─────────────────────────
    const heroContent = hero && desktop && ([...hero.querySelectorAll<HTMLElement>("div")].find((d) => d.querySelector("p, h1, h2, h3") && d.offsetWidth < innerWidth * 0.8));
    // телефон и планшет: логотип и подпись стоят в разметке порознь — уходят вверх вместе,
    // чуть быстрее страницы, и гаснут. Только translate и opacity; прокрутка своя, нативная
    const heroBits = hero && !desktop ? [hero.querySelector<HTMLElement>("h1, p"), heroLogo(hero)].filter((x): x is HTMLElement => !!x) : [];
    if (heroBits.length) {
      heroBits.forEach((e) => { e.style.willChange = "opacity, translate"; });
      cleanups.push(() => heroBits.forEach((e) => { e.style.translate = ""; e.style.opacity = ""; e.style.willChange = ""; }));
      onScroll.push(() => {
        const y = Math.max(0, scrollY), H = hero!.offsetHeight;
        if (y > H * 1.2) return;
        const t = clamp(y / (H * 0.6));
        heroBits.forEach((e) => { e.style.translate = `0 ${(-y * 0.35).toFixed(1)}px`; e.style.opacity = String(1 - io(t)); });
      });
    }
    if (heroContent) {
      heroContent.style.willChange = "opacity, translate";
      onScroll.push(() => {
        const y = Math.max(0, scrollY), H = hero!.offsetHeight;
        const t = clamp(y / (H * 0.5));
        // герой прилип и стоит, поэтому весь подъём — наш: в 1,6 раза быстрее прокрутки
        heroContent.style.translate = `0 ${-y * (stackSecs.length ? 1.6 : 0.6)}px`;
        if (stackSecs.length) hero!.querySelectorAll<HTMLElement>("img[data-parallax], canvas").forEach((e) => { e.style.translate = `0 ${-y * 0.4}px`; });
        heroContent.style.opacity = String(1 - io(t));
      });
    }

    // ── 4. Core user flow ────────────────────────────────────────────────
    const personas = find("personas");
    const flowLabel = personas && [...personas.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => /core user flow|основной поток/i.test(p.innerText));
    const flowRow = flowLabel?.nextElementSibling?.firstElementChild as HTMLElement | undefined;
    // Иван, 10.12: анимацию основного потока убрать совсем (потом, возможно, — горизонтальная прокрутка)
    const FLOW_CAMERA = false;
    // Иван, 11.12: вместо горизонтального ряда — таймлайн с iPhone на скролле (вариант 2 из Figma)
    if (flowLabel && flowRow && desktop) {
      flowLabel.nextElementSibling!.querySelectorAll(".ss-text, .ss-media").forEach((e) => e.classList.remove("ss-text", "ss-media"));
      flow = mountFlowStage(flowLabel, flowLabel.nextElementSibling as HTMLElement, { head: 80, onScroll, snaps, cleanups });
    }
    // телефон и планшет: шаги столбиком загораются по очереди (lib/eazychange/touchStory.ts)
    if (flowLabel && !desktop && flowLabel.nextElementSibling) flow = mountTouchFlow(flowLabel, flowLabel.nextElementSibling as HTMLElement, { head: 56, onScroll, cleanups });
    if (flowRow && FLOW_CAMERA) {
      // общее появление текста (CSS-анимация) перебило бы своё — снимаем его внутри ряда
      flowRow.querySelectorAll(".ss-text, .ss-media").forEach((e) => e.classList.remove("ss-text", "ss-media"));
      // Двигается камера, а не карточки. Блок — один предмет: камера наезжает на начало
      // цепочки, одним плавным проездом идёт вдоль неё (шаг, мимо которого прошла, загорается,
      // к следующему дорисовывается стрелка) и отъезжает — блок ровно на своём месте.
      // Снимаем копию блока в слое поверх страницы: рамки секции её не режут
      const box = flowRow.parentElement as HTMLElement;
      const steps: HTMLElement[] = [], arrows: HTMLElement[] = [];
      [...flowRow.children].forEach((k) => ((k as HTMLElement).tagName === "SPAN" ? arrows : steps).push(k as HTMLElement));
      const layer = document.createElement("div");
      Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "45", pointerEvents: "none", overflow: "hidden", display: "none" });
      document.body.appendChild(layer);
      // пелена: страница вокруг притухает, пока камера близко
      const fog = document.createElement("div");
      Object.assign(fog.style, { position: "absolute", inset: "0", background: "rgb(248,250,252)", opacity: "0" });
      layer.appendChild(fog);
      const cam = box.cloneNode(true) as HTMLElement;
      Object.assign(cam.style, { position: "absolute", left: "0", top: "0", margin: "0", transformOrigin: "0 0", willChange: "translate, scale", boxSizing: "border-box" });
      layer.appendChild(cam);
      const rowIdx = [...box.children].indexOf(flowRow);
      const cRow = cam.children[rowIdx] as HTMLElement;
      const cSteps: HTMLElement[] = [], cArrows: HTMLElement[] = [];
      [...cRow.children].forEach((k) => ((k as HTMLElement).tagName === "SPAN" ? cArrows : cSteps).push(k as HTMLElement));
      cSteps.forEach((s) => { s.style.transition = "none"; });
      cleanups.push(() => { layer.remove(); box.style.opacity = ""; });
      // хронометраж, секунд
      const PRE = 0.15, PUSH = 0.75, TRACK = 2.6, PULL = 0.75, TAIL = 0.25;
      const total = PRE + PUSH + TRACK + PULL + TAIL;
      let cur = 0;
      const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
      // мягкий кинематографичный ход: ease-in-out с долгим торможением
      const glide = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      // проезд вдоль цепочки — ровнее: синусоида, в середине всего в 1,6 раза быстрее средней скорости
      const pan = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
      const DIM = 0.22;   // приглушённый шаг: ещё не пройден
      const paint = () => {
        const p = cur * total, W = innerWidth, H = vh();
        const live = p > 0 && cur < 1;
        box.style.opacity = live ? "0" : "";
        layer.style.display = live ? "" : "none";
        if (!live) return;
        const b = box.getBoundingClientRect();
        // центры шагов в координатах блока
        const cs = steps.map((s) => { const r = s.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; });
        const pitch = cs.length > 1 ? (cs[cs.length - 1][0] - cs[0][0]) / (cs.length - 1) : b.width;
        // крупность: в кадре около трёх шагов
        const Z = Math.min(3, (W * 0.92) / (pitch * 3));
        const mIn = glide(seg(p, PRE, PRE + PUSH)), mOut = glide(seg(p, PRE + PUSH + TRACK, PRE + PUSH + TRACK + PULL));
        const m = mIn * (1 - mOut);                                   // 0 — блок на месте, 1 — камера близко
        // фокус камеры едет от первого шага к последнему одним проездом
        const tr = pan(seg(p, PRE + PUSH * 0.55, PRE + PUSH + TRACK));
        const fx = cs[0][0] + (cs[cs.length - 1][0] - cs[0][0]) * tr, fy = cs[0][1];
        const s = 1 + (Z - 1) * m;
        // где на экране точка фокуса: дома — на своём месте в блоке, близко — в центре экрана
        const px = b.left + fx + (W / 2 - (b.left + fx)) * m, py = b.top + fy + (H / 2 + 24 - (b.top + fy)) * m;
        Object.assign(cam.style, { width: `${b.width}px`, height: `${b.height}px`, left: `${b.left}px`, top: `${b.top}px`,
          translate: `${px - s * fx - b.left}px ${py - s * fy - b.top}px`, scale: String(s),
          boxShadow: `0 ${Math.round(30 * m)}px ${Math.round(80 * m)}px -30px rgba(13,18,46,${(0.22 * m).toFixed(3)})` });
        fog.style.opacity = String(0.85 * mIn * (1 - io(seg(p, total - TAIL - PULL * 0.6, total))));
        // шаг загорается, когда камера до него доходит; стрелка тянется вслед за камерой
        const lit = (i: number) => clamp((fx - (cs[i][0] - pitch * 0.35)) / (pitch * 0.3));
        cSteps.forEach((st, i) => {
          const l = Math.max(lit(i), mOut);                           // на отъезде всё в полном цвете
          const d = mIn * (1 - l);                                    // насколько приглушён
          st.style.opacity = String(1 - (1 - DIM) * d);
          st.style.translate = `0 ${6 * d}px`;
        });
        cArrows.forEach((a, i) => {
          const q = Math.max(clamp((fx - cs[i][0]) / pitch * 1.15), mOut);
          a.style.opacity = String(1 - (1 - DIM) * mIn * (1 - Math.min(1, q * 4)));
          a.style.clipPath = mIn > 0.01 && q < 1 ? `inset(-8px ${(1 - q) * 100}% -8px 0)` : "";
        });
      };
      // сцена идёт по прокрутке: Personas доходит низом до края экрана и встаёт, под ней
      // запас в две высоты экрана — прокрутка по нему и есть положение в сцене, вперёд и назад
      const after = afterOf.get(personas!);
      const SCENE = Math.round(vh() * 2);
      if (after) after.style.height = `${HOLD + SCENE}px`;
      const upd = () => {
        if (!after) return;
        // страница едет наверх по кнопке — камеру не включаем, блок стоит как есть
        if (performance.now() < freeUntil) { if (cur) { cur = 0; paint(); } return; }
        const d = vh() - after.getBoundingClientRect().top;     // сколько прокручено, пока Personas стоит
        const c = clamp(d / SCENE);
        if (c !== cur) { cur = c; paint(); }
        else if (cur > 0 && cur < 1) paint();
      };
      paint();
      onScroll.push(upd);
    }

    // ── 5. Information Architecture: карта раскрывается сверху вниз ──────
    const ia = find("information architecture");
    const iaBox = (ia && boxOf(ia))?.firstElementChild as HTMLElement | undefined;
    if (iaBox) {
      ia!.querySelectorAll(".ss-text, .ss-head, .ss-media").forEach((e) => e.classList.remove("ss-text", "ss-head", "ss-media"));
      iaBox.classList.add("ss-block");
    }

    // ── 6. Logo design: сетки едут в разные стороны ──────────────────────
    const logo = find("logo design");
    if (logo) {
      // сетки — во всю колонку текста (на десктопе 960, на телефоне 335); ход — в той же доле ширины
      // на телефоне и планшете берём картинку сразу под подписью «Выбор шрифта» и «Разработка иконки»:
      // по ширине там не отличить сетки от финального логотипа (Иван, 18.12: перепутались местами)
      const under = (re: RegExp) => {
        const lbl = [...logo.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => re.test(p.innerText));
        const box = lbl?.nextElementSibling as HTMLElement | null;
        if (!box) return null;
        if (box.style.backgroundImage.includes("url(")) return box;
        // сетка шрифтов здесь — <img> внутри рамки: рисуем широкую сетку фоном самой рамки, <img> прячем
        const g = box.querySelector<HTMLElement>("div[style*='url(']") ?? box.querySelector<HTMLElement>("div");
        if (g && !g.style.backgroundImage) {
          const imgs = [...g.querySelectorAll<HTMLElement>("img")];
          imgs.forEach((m) => { m.style.visibility = "hidden"; });
          cleanups.push(() => imgs.forEach((m) => { m.style.visibility = ""; }));
        }
        return g;
      };
      // на телефоне сетка может не найтись — тогда пусто, а не чужая картинка на её месте
      const grids = desktop
        ? [...logo.querySelectorAll<HTMLElement>("div[style*='url(']")].filter((d) => d.offsetWidth > 600)
        : [under(/typeface|выбор шрифта/i), under(/icon development|разработка иконки/i)];
      grids.forEach((g, i) => {
        if (!g) return;
        g.classList.remove("ss-media");
        if (g.parentElement) g.parentElement.style.overflow = "hidden";
        const AMP = Math.round(380 * Math.min(1, g.offsetWidth / 960));
        // без увеличения: та же сетка, достроенная по краям копиями её же карточек
        // (по шагу решётки), едет внутри рамки — видно столько вариантов, сколько в макете
        const wide = ["/proto/eazychange/logo-type-wide.webp", "/proto/eazychange/logo-icon-wide.webp"][i];
        if (wide) {
          const prev = { bi: g.style.backgroundImage, bs: g.style.backgroundSize, bp: g.style.backgroundPosition };
          g.style.backgroundImage = `url(${wide})`; g.style.backgroundSize = "auto 100%";
          cleanups.push(() => { g.style.backgroundImage = prev.bi; g.style.backgroundSize = prev.bs; g.style.backgroundPosition = prev.bp; });
        } else g.style.scale = String(1 + (AMP + 40) / g.offsetWidth);
        onScroll.push(() => {
          // −0,5…0,5 всё время, пока сетка видна, включая паузу, когда секция стоит
          const t = prog(g, 1.05, -0.9) - 0.5, x = (i % 2 ? 1 : -1) * t * AMP;
          if (wide) g.style.backgroundPosition = `calc(50% + ${x.toFixed(1)}px) 50%`;
          else g.style.translate = `${x}px 0`;
        });
      });
      // финальный логотип: светлая и тёмная плашки съезжаются
      const finalLbl = [...logo.querySelectorAll<HTMLElement>("p, h1, h2, h3")].find((p) => /final logo|финальный логотип/i.test(p.innerText));
      const pair = finalLbl?.nextElementSibling?.firstElementChild as HTMLElement | undefined;
      if (pair && pair.children.length === 2) {
        const [l, r] = [...pair.children] as HTMLElement[];
        onScroll.push(() => {
          const t = io(prog(pair, 0.95, 0.55));
          const sh = 160 * Math.min(1, pair.offsetWidth / 960);
          l.style.translate = `${-(1 - t) * sh}px 0`; r.style.translate = `${(1 - t) * sh}px 0`;
          l.style.opacity = r.style.opacity = String(t);
        });
      } else if (pair && !desktop && pair.style.backgroundImage.includes("url(")) {
        // телефон и планшет (Иван, 18.12, видео 2): здесь обе плашки — одна картинка 1340×424
        // (светлая 0…664, тёмная 668…1340). Режем её на две копии по шву и сводим так же, как на десктопе
        pair.classList.remove("ss-media");
        const SPLIT = 666 / 1340;
        const half = (side: number) => {
          const c = pair.cloneNode() as HTMLElement;
          c.classList.remove("ss-media");
          c.style.clipPath = side < 0 ? `inset(0 ${((1 - SPLIT) * 100).toFixed(2)}% 0 0)` : `inset(0 0 0 ${(SPLIT * 100).toFixed(2)}%)`;
          pair.after(c);
          cleanups.push(() => c.remove());
          return c;
        };
        const l = half(-1), r = half(1);
        pair.style.visibility = "hidden";
        cleanups.push(() => { pair.style.visibility = ""; });
        onScroll.push(() => {
          const t = io(prog(pair, 0.95, 0.55));
          const sh = 160 * Math.min(1, pair.offsetWidth / 960);
          l.style.translate = `${-(1 - t) * sh}px 0`; r.style.translate = `${(1 - t) * sh}px 0`;
          l.style.opacity = r.style.opacity = String(t);
        });
      }
      // «Выбор шрифта» той же высоты, что «Разработка иконки» (Иван, 18.12): рамка берёт пропорции
      // соседней, сетка внутри — во всю высоту рамки
      if (!desktop) {
        const tf = under(/typeface|выбор шрифта/i), ic = under(/icon development|разработка иконки/i);
        const tfBox = tf?.parentElement, icBox = ic?.parentElement;
        if (tf && ic && tfBox && icBox && icBox.style.aspectRatio) {
          const prev = { ar: tfBox.style.aspectRatio, t: tf.style.top, b: tf.style.bottom, tr: tf.style.transform, a: tf.style.aspectRatio, l: tf.style.left };
          tfBox.style.aspectRatio = icBox.style.aspectRatio;
          Object.assign(tf.style, { top: "0", bottom: "0", left: "0", transform: "none", aspectRatio: "auto" });
          cleanups.push(() => { tfBox.style.aspectRatio = prev.ar; Object.assign(tf.style, { top: prev.t, bottom: prev.b, left: prev.l, transform: prev.tr, aspectRatio: prev.a }); });
        }
      }
    }

    // Design System: теги (Styles, Components…) — две строки по два; от 560 px — в одну строку (CSS .ds-tags)
    if (!desktop) {
      const tag = [...document.querySelectorAll<HTMLElement>("p")].find((e) => e.offsetParent && /^(styles|стили)$/i.test(e.innerText.trim()));
      const wrap = tag?.parentElement?.parentElement?.parentElement;
      if (wrap && getComputedStyle(wrap).flexDirection === "column") { wrap.classList.add("ds-tags"); cleanups.push(() => wrap.classList.remove("ds-tags")); }
    }

    // ── 7. Renaming: BITBLEND → EAZYCHANGE по элементам ─────────────────
    // Картинка — SVG, где каждая буква отдельным контуром. Подменяем <img> тем же SVG в разметке
    // и выводим элементы по очереди: значок (кольца доворачиваются), буквы одна за другой
    // снизу, стрелка вытягивается, потом второй значок и буквы EAZYCHANGE.
    const ren = find("renaming");
    const newLogo = desktop ? ren?.querySelector<HTMLImageElement>("img") : null;
    // телефон и планшет: в их разметке логотипы — одна картинка-растр. Берём тот же SVG, что
    // на десктопе (его разметка на странице есть, просто скрыта), и ставим поверх растра
    const touchCard = !desktop && ren ? ([...ren.querySelectorAll<HTMLElement>("div")].find((d) => d.style.aspectRatio && [...d.children].some((c) => (c as HTMLElement).style.backgroundImage.includes("url("))) ?? null) : null;
    // Иван, 18.12 (видео 2): на широкой карточке (768, планшет) тёмный фон с логотипами слишком высокий —
    // 335/106 даёт 230 px при ширине 728. Ниже, логотипы той же ширины
    if (touchCard && touchCard.offsetWidth >= 600) {
      const prevAR = touchCard.style.aspectRatio;
      touchCard.style.aspectRatio = "335 / 80";
      cleanups.push(() => { touchCard.style.aspectRatio = prevAR; });
    }
    const touchRaster = touchCard ? [...touchCard.children].find((c) => (c as HTMLElement).style.backgroundImage.includes("url(")) as HTMLElement : null;
    const svgSrc = newLogo?.getAttribute("src")
      ?? (touchRaster ? [...document.querySelectorAll<HTMLElement>(".figma-page")].find((x) => startsAs(x, "renaming"))?.querySelector("img")?.getAttribute("src") : null);
    if (svgSrc && (newLogo || touchRaster)) {
      newLogo?.classList.remove("ss-media");
      touchCard?.classList.remove("ss-media"); touchRaster?.classList.remove("ss-media");
      if (newLogo) newLogo.style.opacity = "0";
      (async () => {
        const txt = await fetch(svgSrc).then((r) => r.text());
        if (dead) return;
        const holder = document.createElement("div");
        holder.innerHTML = txt.replace(/<\?xml[^>]*>/, "").replace(/clip(\d)_0_47539/g, "ssren-clip$1");
        const svg = holder.querySelector("svg")!;
        if (newLogo) {
          svg.setAttribute("style", newLogo.getAttribute("style") || "");
          Object.assign(svg.style, { clipPath: "none", maskImage: "none", opacity: "1", display: "block", overflow: "visible" });
          // карточка и логотипы крупнее: под пропорции страницы карточка выше (236 → 288),
          // логотипы ×1,12, всё по центру. Ширина остаётся по колонке текста
          const card = newLogo.parentElement as HTMLElement;
          const CARD_H = 288, K = 1.12;
          const lw = (parseFloat(newLogo.style.width) || 735.5) * K, lh = (parseFloat(newLogo.style.height) || 80) * K;
          const prevH = card.style.height;
          card.style.height = `${CARD_H}px`;
          Object.assign(svg.style, { width: `${lw}px`, height: `${lh}px`, left: `calc(50% - ${lw / 2}px)`, top: `${(CARD_H - lh) / 2}px` });
          cleanups.push(() => { card.style.height = prevH; });
          newLogo.after(svg); newLogo.style.display = "none";
          cleanups.push(() => { svg.remove(); newLogo.style.display = ""; newLogo.style.opacity = ""; });
        } else if (touchCard && touchRaster) {
          // те же доли, что на десктопе: логотипы — 86 % ширины карточки, по центру; карточка
          // резиновая, поэтому размеры в процентах
          const vb = svg.viewBox.baseVal, ar = vb && vb.width ? vb.height / vb.width : 80 / 735.5;
          if (getComputedStyle(touchCard).position === "static") touchCard.style.position = "relative";
          Object.assign(svg.style, { position: "absolute", left: "7%", width: "86%", height: "auto", top: "50%", translate: "0 -50%", aspectRatio: `1 / ${ar}`, display: "block", overflow: "visible", pointerEvents: "none" });
          svg.removeAttribute("width"); svg.removeAttribute("height");
          touchRaster.after(svg); touchRaster.style.visibility = "hidden";
          cleanups.push(() => { svg.remove(); touchRaster.style.visibility = ""; });
        }
        const q = (id: string) => svg.querySelector<SVGGElement>(`[id="${id}"]`);
        const byX = (g: Element | null) => (g ? [...g.querySelectorAll<SVGGraphicsElement>("path")].sort((m, n) => m.getBBox().x - n.getBBox().x) : []);
        const icon1 = q("Group 93"), word1 = byX(q("Bitblend")), arrow = q("Line 49"), icon2 = q("Icon"), word2 = byX(q("Name"));
        const all = [...svg.querySelectorAll<SVGGraphicsElement>("path")];
        all.forEach((e) => { e.style.transformBox = "fill-box"; e.style.transformOrigin = "50% 50%"; e.style.willChange = "opacity, transform"; });
        const ring = (g: Element | null) => (g ? [...g.querySelectorAll<SVGGraphicsElement>("path")] : []);
        const seg = (p: number, a: number, d: number) => io(clamp((p - a) / d));
        // у первого значка буква B лежит не в группе, а рядом с ней (путь «Vector») — передаём отдельно
        const mark1 = q("Vector") as SVGGraphicsElement | null;
        const showIcon = (g: Element | null, p: number, a: number, extra?: SVGGraphicsElement | null) => {
          const [r1, r2, inner] = ring(g);
          const mark = inner || extra;
          [r1, r2].forEach((r, k) => {
            if (!r) return;
            const t = seg(p, a + k * 0.02, 0.13);
            r.style.opacity = String(t);
            r.style.transform = `rotate(${(1 - t) * -140}deg) scale(${0.55 + 0.45 * t})`;
          });
          if (mark) { const t = seg(p, a + 0.06, 0.1); mark.style.opacity = String(t); mark.style.transform = `scale(${0.6 + 0.4 * t})`; }
        };
        const showWord = (letters: SVGGraphicsElement[], p: number, a: number, step: number) => {
          letters.forEach((l, k) => {
            const t = seg(p, a + k * step, 0.1);
            l.style.opacity = String(t);
            l.style.transformOrigin = "50% 100%";
            l.style.transform = `translateY(${(1 - t) * 18}px) scale(${0.92 + 0.08 * t})`;
          });
        };
        const paint = (p: number) => {
          showIcon(icon1, p, 0, mark1);
          showWord(word1, p, 0.08, 0.028);
          if (arrow) {
            const t = seg(p, 0.36, 0.12);
            arrow.style.transformOrigin = "0% 50%";
            arrow.style.opacity = String(t);
            arrow.style.transform = `translateX(${(1 - t) * -10}px) scaleX(${t})`;
          }
          showIcon(icon2, p, 0.5);
          showWord(word2, p, 0.57, 0.03);
        };
        // сглаживание по времени: рывок колеса не перескакивает через буквы.
        // Логотип поднялся в поле зрения — цепочка идёт вперёд сама, ровным темпом.
        // Прокрутили вверх и логотип опустился обратно — цепочка так же разбирается назад
        // (Иван, 10.12: раньше при прокрутке вверх всё пропадало разом). Темп — 1,7 с вместо 2,6
        const PLAY = 1.7;   // секунд на всю цепочку
        let cur = 0, last = 0, loop = 0, want = 0, endAt = 0;
        const step = (now: number) => {
          const dt = Math.min(0.1, (now - last) / 1000); last = now;
          cur = clamp(cur + Math.sign(want - cur) * dt / PLAY);
          if (cur >= 1 && !endAt) endAt = performance.now();
          if (cur < 1) endAt = 0;
          paint(cur);
          loop = cur !== want ? requestAnimationFrame(step) : 0;
        };
        const go = (w: number) => {
          want = w;
          if (cur !== want && !loop) { last = performance.now(); loop = requestAnimationFrame(step); }
        };
        // по направлению прокрутки: вниз — собирается, вверх — разбирается, пока логотип
        // на экране и его не закрыла следующая секция. Секция прилипает, поэтому логотип
        // стоит на месте и до нижнего края не доходит — ждать края нельзя (Иван, 10.12)
        const nextSec = sections[sections.indexOf(ren!) + 1];
        let lastY = scrollY, upAcc = 0;
        const upd = () => {
          const r = svg.getBoundingClientRect(), dy = scrollY - lastY; lastY = scrollY;
          if (dy < 0) upAcc -= dy; else if (dy > 0) upAcc = 0;
          const covered = !!nextSec && nextSec.getBoundingClientRect().top < r.bottom;
          const inView = r.top < vh() - r.height * 0.6 && r.bottom > HEAD;
          if (r.top >= vh() - r.height * 0.6) { if (dy < 0) go(0); return; }   // ушёл вниз — к следующему разу пусто
          if (!inView || covered) return;
          if (dy > 0 || (dy === 0 && cur === 0 && want === 0)) go(1);   // dy 0 — открыли страницу на этом месте
          else if (upAcc > 24) go(0);
        };
        paint(0);
        onScroll.push(upd);
        void endAt;   // ожидания (страница не пускала дальше, пока логотип не доиграл) сняты — Иван, 10.12
        cleanups.push(() => cancelAnimationFrame(loop));
        req();
      })();
    }

    // ── 8. Final screens: группы сменяют друг друга под шапкой ──────────
    const fin = find("final screens");
    // телефон и планшет: обложка — первый блок секции, фон стягивается в крышку ноутбука сам
    const finCover = fin && !desktop ? (boxOf(fin)?.firstElementChild as HTMLElement | null) : null;
    if (finCover) mountTouchCover(finCover, { head: 56, onScroll, cleanups });
    if (fin && desktop) {
      const box = fin.firstElementChild as HTMLElement;
      const kids = [...box.children] as HTMLElement[];
      // предки с overflow:hidden ломают sticky — меняем на clip (то же обрезание, без прокрутки)
      for (let e: HTMLElement | null = box; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.overflow === "hidden" || cs.overflowY === "hidden" || cs.overflowX === "hidden") e.style.overflow = "clip";
      }
      let bg = "#fff";
      for (let e: HTMLElement | null = box; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && c !== "rgba(0, 0, 0, 0)") { bg = c; break; } }
      const stack = kids;                           // вступление-обложка, экраны и Terms of Use — все одинаково
      // Иван, 10.12 (вечер): группы экранов после обложки — без анимации, обычная прокрутка:
      // не прилипают, не накрывают друг друга, не гаснут, без доводки и без появлений.
      // Обложка «Финальные экраны» со своим превращением в ноутбук остаётся
      const GROUPS = false as boolean;
      if (!GROUPS) stack.slice(1).forEach((k) => k.querySelectorAll(".ss-text, .ss-head, .ss-media").forEach((e) => e.classList.remove("ss-text", "ss-head", "ss-media")));
      // каждая группа стоит так, чтобы её содержимое (подпись + экраны) было по центру
      // видимой части под шапкой; белые поля группы уходят под шапку
      const measure = (k: HTMLElement) => {
        // считаем по раскладке (offsetTop), а не по экрану: появления и уходы групп сдвигают
        // и масштабируют содержимое, и замер по экрану зависел от того, когда его сделали
        const off = (e: HTMLElement) => {
          let y = 0, x: HTMLElement | null = e;
          while (x && x !== k) { y += x.offsetTop; x = x.offsetParent as HTMLElement | null; }
          return x === k ? y : NaN;
        };
        let a = Infinity, b = -Infinity;
        // экраны — длинные скриншоты, обрезанные рамкой: берём только видимую часть
        k.querySelectorAll<HTMLElement>("p, img, [style*='url(']").forEach((e) => {
          if (e.offsetHeight < 2 || e.offsetWidth < 2 || e.dataset.ssBg) return;   // фон обложки — не содержимое
          let top = off(e), bot = top + e.offsetHeight;
          if (isNaN(top)) return;
          top = Math.max(top, 0); bot = Math.min(bot, k.offsetHeight);
          for (let x = e.parentElement; x && x !== k; x = x.parentElement) {
            const cs = getComputedStyle(x);
            if (cs.overflowY !== "visible" || cs.overflowX !== "visible") { const q = off(x); if (!isNaN(q)) { top = Math.max(top, q); bot = Math.min(bot, q + x.offsetHeight); } }
          }
          if (bot - top < 2) return;
          a = Math.min(a, top); b = Math.max(b, bot);
        });
        if (!isFinite(a)) return 80;
        // по центру видимой части под шапкой, чуть выше геометрического центра — на глаз так ровнее
        const free = vh() - 80 - (b - a);
        return Math.round(80 + Math.max(16, free * 0.45) - a);
      };
      // появление медиа сдвигает их — снимаем его до замера, иначе место группы считается по сдвинутым экранам
      stack.forEach((k) => k.querySelectorAll(".ss-media").forEach((m) => m.classList.remove("ss-media")));
      const stick = stack.map(measure);
      // картинки грузятся лениво: пока экран не загружен, его не видно в замере — пересчитываем
      let coverPaint: ((c: number) => void) | null = null;
      // группа ниже шапки (содержимое невысокое) — её фон дотягивается до шапки полосой сверху,
      // чтобы между шапкой и группой не просвечивала предыдущая
      const exts: HTMLElement[] = [], shades: HTMLElement[] = [];
      const SHADOW = "0 -24px 48px -24px rgba(13,18,46,.18)";
      const place = (i: number) => {
        if (!GROUPS) return;
        const k = stack[i], up = Math.max(0, stick[i] - 80);
        k.style.top = `${stick[i]}px`;
        if (exts[i]) exts[i].style.height = `${up}px`;
        if (shades[i]) shades[i].style.top = `${-up}px`;
        if (i) { k.style.boxShadow = up ? "" : SHADOW; if (exts[i]) exts[i].style.boxShadow = up ? SHADOW : ""; }
      };
      const remeasure = () => { coverPaint?.(1); stack.forEach((k, i) => { stick[i] = measure(k); place(i); }); req(); };
      box.addEventListener("load", remeasure, true);
      // окно поменяло высоту — центр другой, пересчитываем
      let rz = 0;
      const onResize = () => { clearTimeout(rz); rz = window.setTimeout(remeasure, 150); };
      addEventListener("resize", onResize);
      // и ещё раз, когда страница догрузилась и шрифты встали
      const t1 = window.setTimeout(remeasure, 800), t2 = window.setTimeout(remeasure, 2500);
      document.fonts?.ready.then(() => { if (!dead) remeasure(); });
      cleanups.push(() => { box.removeEventListener("load", remeasure, true); removeEventListener("resize", onResize); clearTimeout(rz); clearTimeout(t1); clearTimeout(t2); });
      if (GROUPS) stack.forEach((k, i) => {
        k.style.position = "sticky"; k.style.top = `${stick[i]}px`; k.style.zIndex = String(i + 1);
        k.style.background = bg;
        const e = document.createElement("div");
        Object.assign(e.style, { position: "absolute", left: "0", right: "0", bottom: "100%", height: "0", background: bg, pointerEvents: "none" });
        k.appendChild(e); exts[i] = e; cleanups.push(() => e.remove());
      });
      // запас прокрутки на каждую группу — одинаковый, по самой высокой группе,
      // включая последнюю перед Terms of Use; метки — где группа встаёт на место
      const GAP = Math.round(vh() * 0.4);    // время рассмотреть экран
      const SPAN = Math.max(...stack.map((k) => k.offsetHeight)) + GAP;
      const marks = stack.map((k, i) => {
        if (!GROUPS) { /* без запаса прокрутки */ }
        else if (i < stack.length - 1) k.style.marginBottom = `${SPAN - k.offsetHeight}px`;
        else {
          // у последней отступ схлопнулся бы с родителем и прилипать было бы негде — ставим распорку
          const tail = document.createElement("div"); tail.style.height = `${SPAN - k.offsetHeight}px`;
          k.after(tail); cleanups.push(() => tail.remove());
        }
        const m = document.createElement("div"); m.style.height = "0"; k.before(m); cleanups.push(() => m.remove());
        return m;
      });
      if (GROUPS) stack.forEach((k, i) => {
        const d = document.createElement("div");
        Object.assign(d.style, { position: "absolute", left: "0", right: "0", top: "0", bottom: "0", background: "#0d122e", opacity: "0", pointerEvents: "none", zIndex: "40" });
        k.appendChild(d); cleanups.push(() => d.remove()); shades[i] = d;
      });
      stack.forEach((_, i) => place(i));
      // докатывание между группами — в сторону движения
      if (GROUPS) snaps.unshift((y, dir) => {
        const ys = marks.map((m, i) => m.getBoundingClientRect().top + scrollY - stick[i]);
        if (y < ys[0] - 2 || y > ys[ys.length - 1] + 2) return null;
        if (ys.some((t) => Math.abs(t - y) < 6)) return null;
        let k = ys.findIndex((t) => t > y);
        if (dir < 0) k = Math.max(0, k - 1);
        return ys[k];
      });
      if (GROUPS) onScroll.push(() => {
        stack.forEach((k, i) => {
          const next = stack[i + 1];
          if (!next) return;   // Terms of Use — последняя, её накрывает следующая секция
          // 0 — следующая группа только показалась снизу, 1 — встала на своё место.
          // Уходящая гаснет ровно в такт: пустого белого экрана между ними не бывает
          const a = clamp((vh() - topOf(next)) / (vh() - (stick[i + 1] ?? 80))), t = io(a);
          k.style.scale = String(1 - 0.05 * t);
          k.style.translate = `0 ${-36 * t}px`;
          k.style.opacity = String(1 - a * a);
          shades[i].style.opacity = String(0.3 * t);
          k.style.transformOrigin = "50% 0";
        });
      });

      // ── обложка: вступление сначала стоит на тёмном фоне (как полосы Problem и Conclusion),
      // текст белый, ноутбук крупно. По прокрутке тёмный фон сжимается в экран ноутбука
      // (он того же цвета), ноутбук уменьшается до обычного, текст темнеет, проявляется
      // надпись EAZYCHANGE — и дальше наезжают группы экранов
      const cover = stack[0];
      slowEls.push(cover);   // обложка «Финальные экраны» — сцена; группы после неё — обычная прокрутка
      const imgs = [...cover.querySelectorAll<HTMLImageElement>("img")].sort((x, y) => y.offsetWidth * y.offsetHeight - x.offsetWidth * x.offsetHeight);
      const lap = imgs[0]?.parentElement, mark = imgs[1];
      const texts = [...cover.querySelectorAll<HTMLElement>("p, h1, h2, h3")];
      const head = texts[0]?.parentElement;
      if (lap && head) {
        // фон — тот же, что в самом интерфейсе EazyChange (Figma «Bitblend», BG 2646:3283)
        const dark = document.createElement("div");
        dark.dataset.ssBg = "1";
        // фон затемнён для контраста текста
        Object.assign(dark.style, { position: "absolute", inset: "0", background: "linear-gradient(rgba(4,6,26,.5), rgba(4,6,26,.5)), url(/proto/eazychange/final-cover-bg.webp) center / cover no-repeat #0a0b2c", pointerEvents: "none", zIndex: "0" });
        cover.prepend(dark); cleanups.push(() => dark.remove());
        // тёмный слой держится за обложку; без прилипания ей нужна своя система координат
        if (!GROUPS) { cover.style.position = "relative"; cleanups.push(() => { cover.style.position = ""; }); }
        // та же надпись EAZYCHANGE на тёмном фоне — в варианте логотипа для тёмного (как в Renaming):
        // тёмно-синие буквы становятся светлыми. Живёт внутри тёмного слоя и сжимается вместе с ним
        const markDark = mark ? (document.createElement("img") as HTMLImageElement) : null;
        if (markDark) {
          markDark.src = "/proto/eazychange/eazychange-mark-dark.svg"; markDark.alt = ""; markDark.setAttribute("aria-hidden", "true");
          Object.assign(markDark.style, { position: "absolute", pointerEvents: "none", maxWidth: "none" });
          dark.appendChild(markDark);
        }
        [...cover.children].forEach((c) => {
          const e = c as HTMLElement;
          if (e !== dark && getComputedStyle(e).position === "static") { e.style.position = "relative"; e.style.zIndex = "1"; }
        });
        const rgb = (c: string) => (c.match(/[\d.]+/g) || ["0", "0", "0"]).slice(0, 3).map(Number);
        // цвет текста задан в разметке; запоминаем его один раз (в разработке эффект запускается дважды)
        texts.forEach((p) => { if (p.dataset.ssColor === undefined) p.dataset.ssColor = p.style.color; p.style.color = p.dataset.ssColor; });
        const orig = texts.map((p) => rgb(getComputedStyle(p).color));
        cleanups.push(() => {
          texts.forEach((p) => (p.style.color = p.dataset.ssColor || ""));
          lap.style.scale = ""; head.style.translate = ""; head.style.marginBottom = ""; if (mark) mark.style.opacity = "";
        });
        // заголовку с подзаголовком — воздух до ноутбука: +24 px к зазору; группа заново по центру
        const AIR = 24;
        head.style.marginBottom = `${AIR}px`;
        stick[0] = measure(cover); place(0);
        // крышка ноутбука внутри картинки (доли), без подставки
        const LID = { l: 0.081, r: 0.925, t: 0.0, b: 0.904 }, RAD = 28;
        // обложка: стоит, пока не прокрутили 0,12 экрана; дальше превращение играет само,
        // целиком (0,9 с), остановиться посередине нельзя. Первая группа начинает наезжать
        // после 0,6 экрана — и не раньше, чем превращение доиграло и прошла пауза
        const EXTRA = Math.max(0, Math.round(vh() * 0.6 - SPAN + (vh() - stick[1])));
        if (GROUPS) cover.style.marginBottom = `${SPAN - cover.offsetHeight + EXTRA}px`;
        // крупный ноутбук растёт вниз от верхнего края — зазор под текстом один и тот же в обоих состояниях
        lap.style.transformOrigin = "50% 0%";
        coverPaint = (c: number) => {
          lap.style.scale = String(1 + 0.15 * (1 - c));
          head.style.translate = "";
          // фон стягивается к крышке ноутбука в её нынешнем масштабе
          // замер на экране; обложку саму может уменьшать уход под следующую группу — делим на её масштаб
          const C = cover.getBoundingClientRect(), I = imgs[0].getBoundingClientRect(), k = parseFloat(cover.style.scale || "1") || 1;
          const L = (I.left - C.left + I.width * LID.l) / k, R = (C.right - (I.left + I.width * LID.r)) / k;
          const T = (I.top - C.top + I.height * LID.t) / k, B = (C.bottom - (I.top + I.height * LID.b)) / k;
          dark.style.clipPath = `inset(${T * c}px ${R * c}px ${B * c}px ${L * c}px round ${RAD * c}px)`;
          // каждая строка темнеет, когда верхний край тёмного фона проходит по ней
          texts.forEach((p, i) => {
            const r = p.getBoundingClientRect(), top = (r.top - C.top) / k, h = r.height / k || 1;
            const tc = clamp((T * c - top) / h);
            p.style.color = `rgb(${orig[i].map((v) => Math.round(255 + (v - 255) * tc)).join(",")})`;
          });
          if (mark) mark.style.opacity = String(clamp((c - 0.5) / 0.5));
          if (mark && markDark) {
            const M = mark.getBoundingClientRect();
            Object.assign(markDark.style, { left: `${(M.left - C.left) / k}px`, top: `${(M.top - C.top) / k}px`, width: `${M.width / k}px`, height: `${M.height / k}px` });
          }
        };
        coverPaint(0);
        const PLAYC = 0.9, PAUSE = 1000;   // секунд на превращение; мс паузы после него
        let cv = 0, want = 0, cl = 0, clast = 0, doneAt = 0;
        const cstep = (now: number) => {
          const dt = Math.min(0.1, (now - clast) / 1000); clast = now;
          cv = clamp(cv + Math.sign(want - cv) * dt / PLAYC);
          coverPaint!(io(cv));
          if (cv === want) { cl = 0; if (want === 1 && !doneAt) doneAt = performance.now(); }
          else cl = requestAnimationFrame(cstep);
        };
        const go = (w: number) => {
          want = w; if (w === 0) doneAt = 0;
          if (cv !== want && !cl) { clast = performance.now(); cl = requestAnimationFrame(cstep); }
        };
        cleanups.push(() => cancelAnimationFrame(cl));
        onScroll.push(() => {
          // d — сколько прокручено с момента, как обложка встала на место
          const d = stick[0] - marks[0].getBoundingClientRect().top;
          if (GROUPS) {
            if (d > vh() * 0.12) go(1);
            else if (d < vh() * 0.02) go(0);
          } else {
            // без групп страница сама встаёт на обложке и ждёт превращения (ниже, waits);
            // проскочили место (полоса прокрутки, клавиши) — играет сразу; вернулись выше — назад
            if (d > vh() * 0.02) go(1);
            else if (d < -vh() * 0.15) go(0);
          }
          if (!cl) coverPaint!(io(cv));   // обложку может уменьшать уход под группу — перерисовать края
        });
        // пауза на обложку: первая группа не наезжает, пока превращение не доиграло и не прошла секунда
        // Иван, 10.12 (вечер): только здесь страница держит колесо — обложка встала по центру,
        // фон сжимается в экран ноутбука (0,9 с), и сразу дальше прокрутка снова работает
        const coverEdge = () => Math.round(scrollY + marks[0].getBoundingClientRect().top - stick[0]);
        if (!GROUPS) waits.push({ sec: fin, ready: () => doneAt > 0, finish: () => go(1), edge: coverEdge });
        // вверх — зеркально: обложка встаёт на то же место, экран ноутбука разворачивается в фон,
        // и только потом страница едет выше (Иван, 10.12)
        if (!GROUPS) upWaits.push({ ready: () => cv === 0 && want === 0, finish: () => go(0), edge: coverEdge });
        if (GROUPS) waits.push({
          sec: fin, ready: () => doneAt > 0 && performance.now() - doneAt > PAUSE, finish: () => go(1),
          edge: () => scrollY + marks[1].getBoundingClientRect().top - vh(),
        });
      }
    }

    // ── 1 и 9. Сеть: герой при входе, тёмные полосы при появлении ────────
    (async () => {
      await null;   // после остальных сцен; сами данные — в коде страницы, а не отдельной загрузкой (Иван, 19.12: пауза в герое)
      if (dead) return;
      // герой
      const bgImg = hero?.querySelector<HTMLImageElement>("img[data-parallax]");
      if (bgImg && desktop) heroNetwork(bgImg, scene);
      // телефон и планшет: тот же фон (та же картинка, другой кадр) — div с фоновой картинкой
      const bgDiv = !desktop && hero ? [...hero.children].find((d) => (d as HTMLElement).offsetWidth > 400 && (d as HTMLElement).style.backgroundImage.includes("url(")) as HTMLElement | undefined : undefined;
      if (bgDiv) heroNetwork(bgDiv, scene);
      // тёмные полосы
      for (const name of ["problem statement", "conclusion"]) {
        const s = find(name);
        const band = s && ([s, ...s.querySelectorAll<HTMLElement>("div")].find((d) => d.offsetWidth >= innerWidth - 2 && getComputedStyle(d).backgroundImage.includes("gradient")) || s.firstElementChild as HTMLElement);
        if (band) bandNetwork(band, graph);
      }
    })();

    // логотип героя на телефоне и планшете: квадратная картинка фоном
    function heroLogo(h: HTMLElement) {
      return [...h.children].find((d) => {
        const e = d as HTMLElement;
        return e.style.backgroundImage.includes("url(") && e.offsetWidth < innerWidth * 0.8 && Math.abs(e.offsetWidth - e.offsetHeight) < 2;
      }) as HTMLElement | undefined;
    }

    function heroNetwork(img: HTMLElement, scene: { pulses: any[]; flashes: any[] }) {
      // Иван, 19.12: после обновления — никакой паузы. Первые линии сцены идут за краем кадра
      // (на телефоне видна только середина фона: заметное движение было лишь с 1,4 с), поэтому
      // начинаем не с нуля сцены, а с момента SKIP, и за 0,2 с мягко проявляем уже начатые линии
      const TS = 1.6, SKIP = desktop ? 0.5 : 0.9;
      // сцена задана в координатах десктопного фона 2044×1022; на телефоне и планшете тот же фон
      // меньше (1875 px) и сдвинут — масштаб k, дыра вокруг логотипа — по его месту на экране
      const k = img.offsetWidth / 2044, S = 2 * k, BW = img.offsetWidth, BH = img.offsetHeight;
      const LW = 2 * Math.max(k, 0.8);   // толщина линий: на мелком фоне не тоньше 1,6 px
      const pulses = scene.pulses.map((p) => ({ ...p, t0: p.t0 * TS, t1: p.t1 * TS }));
      const flashes = scene.flashes.map((f) => ({ ...f, t: f.t * TS }));
      const DUR = Math.max(...pulses.map((p) => p.t1)) + 1.6;
      const cv = document.createElement("canvas");
      cv.width = Math.round(BW * 2); cv.height = Math.round(BH * 2);
      Object.assign(cv.style, { position: "absolute", left: img.style.left, top: img.style.top, width: `${BW}px`, height: `${BH}px`, transform: "translateY(var(--parallax, 0px))", pointerEvents: "none" });
      // переменная параллакса стоит на самой картинке — читаем её оттуда
      // картинка не может держать детей — холст рядом; div с фоном держит холст в себе (его сдвиг — свой)
      if (img instanceof HTMLImageElement) img.after(cv);
      else { Object.assign(cv.style, { left: "0", top: "0", width: "100%", height: "100%" }); img.appendChild(cv); }
      cleanups.push(() => cv.remove());
      const syncPar = () => { cv.style.transform = `translateY(${img.style.getPropertyValue("--parallax") || "0px"})`; };
      onScroll.push(syncPar);
      const ctx = cv.getContext("2d")!;
      const ox = 302, oy = 138;                       // окно героя 1440×824 внутри фона 2044×1022
      const P = (q: Pt): Pt => [(q[0] + ox) * S, (q[1] + oy) * S];
      let C: Pt = [(720 + ox) * S, (372.5 + oy) * S], R = 158 * S;
      const logoEl = !desktop && hero ? heroLogo(hero) : undefined;
      if (logoEl) {
        const lr = logoEl.getBoundingClientRect(), br = img.getBoundingClientRect();
        C = [(lr.left + lr.width / 2 - br.left) * 2, (lr.top + lr.height / 2 - br.top) * 2];
        R = 158 * 2 * (lr.width / 329);   // на десктопе логотип 329 px, дыра 158
      }
      const ease: Record<string, (t: number) => number> = { in: (t) => t * t * t, out: (t) => 1 - Math.pow(1 - t, 3), inout: io };
      const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const render = (t: number) => {
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (t <= 0 || t >= DUR) return;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, cv.width, cv.height); ctx.arc(C[0], C[1], R, 0, Math.PI * 2, true); ctx.clip("evenodd");
        ctx.globalCompositeOperation = "lighter";
        for (const p of pulses) {
          if (t < p.t0) continue;
          const raw = clamp((t - p.t0) / (p.t1 - p.t0)), h = ease[p.ease](raw);
          const A = P(p.a), B = P(p.b), len = Math.hypot(B[0] - A[0], B[1] - A[1]);
          const tail = Math.min(0.6, (150 * S) / len), after = clamp((t - p.t1) / 1.3), fe = p.fade ? 1 - h * 0.85 : 1;
          const tr = 0.5 * p.w * (1 - after);
          if (tr > 0.002) {
            const H = lerp(A, B, h), g = ctx.createLinearGradient(A[0], A[1], H[0], H[1]);
            g.addColorStop(0, `rgba(120,135,255,${tr * 0.4})`); g.addColorStop(1, `rgba(150,165,255,${tr * fe})`);
            ctx.strokeStyle = g; ctx.lineWidth = 1.4 * LW; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...H); ctx.stroke();
          }
          if (raw < 1) {
            const H = lerp(A, B, h), T = lerp(A, B, Math.max(0, h - tail)), g = ctx.createLinearGradient(T[0], T[1], H[0], H[1]), k = p.w * fe;
            g.addColorStop(0, "rgba(150,165,255,0)"); g.addColorStop(0.7, `rgba(170,185,255,${0.8 * k})`); g.addColorStop(1, `rgba(235,240,255,${k})`);
            ctx.lineCap = "round"; ctx.strokeStyle = g;
            ctx.lineWidth = 2 * LW; ctx.beginPath(); ctx.moveTo(...T); ctx.lineTo(...H); ctx.stroke();
            ctx.lineWidth = 5.5 * LW; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.moveTo(...T); ctx.lineTo(...H); ctx.stroke(); ctx.globalAlpha = 1;
          }
        }
        for (const f of flashes) {
          const d = t - f.t; if (d < 0) continue;
          const env = d < 0.14 ? Math.sin((d / 0.14) * Math.PI / 2) : Math.exp(-(d - 0.14) / 0.5); if (env < 0.01) continue;
          const [x, y] = P(f.p), r = f.r * 1.42 * S * (1 + 1.4 * env), g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
          g.addColorStop(0, `rgba(245,250,255,${env * f.s})`); g.addColorStop(0.3, `rgba(160,205,245,${0.6 * env * f.s})`); g.addColorStop(1, "rgba(100,130,170,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      };
      let run = 0, away = false;
      const go = () => {
        const id = ++run, t0 = clock() - SKIP * 1000;
        const frame = () => { if (id !== run) return; const t = (clock() - t0) / 1000; (window as any).__ssHeroT = t; cv.style.opacity = String(clamp((t - SKIP) / 0.2)); render(t); if (t < DUR) requestAnimationFrame(frame); };
        requestAnimationFrame(frame);
      };
      if (!(img instanceof HTMLImageElement) || img.complete) go(); else img.addEventListener("load", () => go(), { once: true });
      // вернулись наверх к герою — сеть проигрывается заново
      onScroll.push(() => {
        const H = hero!.offsetHeight;
        if (scrollY > H * 0.8) away = true;
        else if (away && scrollY < H * 0.15) { away = false; go(); }
      });
    }

    function bandNetwork(band: HTMLElement, graph: { nodes: number[][]; edges: number[][] }) {
      if (getComputedStyle(band).position === "static") band.style.position = "relative";
      band.style.overflow = "hidden";
      const S = 2, W = band.offsetWidth, H = band.offsetHeight;
      const cv = document.createElement("canvas");
      cv.width = W * S; cv.height = H * S;
      Object.assign(cv.style, { position: "absolute", left: "0", top: "0", width: W + "px", height: H + "px", pointerEvents: "none", zIndex: "0" });
      band.prepend(cv);
      cleanups.push(() => cv.remove());
      [...band.children].forEach((c) => { if (c !== cv && getComputedStyle(c as HTMLElement).position === "static") (c as HTMLElement).style.position = "relative"; });
      const ctx = cv.getContext("2d")!;
      // первая версия, которая понравилась Ивану: та же сеть, что на герое, по центру полосы,
      // волна слева направо — линии дорастают от точки к точке, точки загораются
      // на узкой полосе (телефон, планшет) сеть меньше: иначе в кадре только её середина, редкие линии
      const G = Math.min(1, Math.max(W / 1100, 0.5));
      // У сети героя правая половина на высоте полосы почти без линий: на телефоне и планшете справа было
      // пусто (Иван, 19.12). Берём густую левую половину и её же, повёрнутую на 180° вокруг центра, —
      // линии по всей ширине, и симметрия не читается
      let { nodes, edges } = graph;
      if (!desktop) {
        const n = nodes.length, left = edges.filter(([i, j]) => nodes[i][0] < 760 && nodes[j][0] < 760);
        const used = new Set(left.flatMap(([i, j]) => [i, j]));
        const all = [...nodes, ...nodes.map(([x, y]) => [1440 - x, 824 - y])];
        const ids = [...used, ...[...used].map((i) => i + n)], at = new Map(ids.map((id, k) => [id, k]));
        nodes = ids.map((id) => all[id]);
        edges = [...left, ...left.map(([i, j]) => [i + n, j + n])].map(([i, j]) => [at.get(i)!, at.get(j)!]);
      }
      const N = nodes.map(([x, y]) => [((x - 720) * G + W / 2) * S, ((y - 412) * G + H / 2) * S] as Pt);
      const E = edges.map(([i, j]) => ({ i, j, L: Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]) }));
      const arr = N.map((q) => q[0]);
      E.forEach((e) => { if (arr[e.j] < arr[e.i]) [e.i, e.j] = [e.j, e.i]; });
      const SPEED = 900 * S, DUR = (Math.max(...arr) + 400 * S) / SPEED + 1;
      const LAST = Math.max(...arr) / SPEED + 0.15;   // назад — сразу отсюда, без пустой паузы
      const draw = (t: number) => {
        ctx.clearRect(0, 0, cv.width, cv.height);
        const T = t * SPEED;
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
        for (const e of E) {
          const A = N[e.i], B = N[e.j], d = clamp((T - arr[e.i]) / (e.L || 1));
          if (d <= 0) continue;
          const H2: Pt = [A[0] + (B[0] - A[0]) * d, A[1] + (B[1] - A[1]) * d];
          ctx.strokeStyle = "rgba(120,140,255,.16)"; ctx.lineWidth = 1 * S;
          ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...H2); ctx.stroke();
          if (d < 1) { ctx.fillStyle = "rgba(220,230,255,.9)"; ctx.beginPath(); ctx.arc(H2[0], H2[1], 2.2 * S, 0, Math.PI * 2); ctx.fill(); }
        }
        N.forEach((q, k) => {
          const dd = T - arr[k]; if (dd < 0) return;
          const env = Math.max(0.25, Math.exp(-dd / (260 * S)));
          const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 10 * S);
          g.addColorStop(0, `rgba(230,240,255,${0.7 * env})`); g.addColorStop(1, "rgba(80,120,255,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 10 * S, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
      };
      // вниз дошли до полосы — играет вперёд; прокрутили вверх, пока она на экране, — играет назад
      // своя секция — из списка (на телефоне и планшете секция не .figma-page, а часть общей разметки)
      const ownSec = sections.find((x) => x.contains(band));
      const nextSec = ownSec ? sections[sections.indexOf(ownSec) + 1] : undefined;
      let t = 0, dirn = 0, loop = 0, prev = 0, lastY = scrollY, upAcc = 0, recheck = 0;
      cleanups.push(() => cancelAnimationFrame(recheck));
      const frame = () => {
        const now = clock(), dt = Math.min(0.1, (now - prev) / 1000); prev = now;
        t = clamp(t + dirn * dt, 0, DUR);
        draw(t);
        loop = (dirn > 0 && t < DUR) || (dirn < 0 && t > 0) ? requestAnimationFrame(frame) : 0;
      };
      const play = (want: number) => {
        if (want === dirn && loop) return;
        if (want < 0 && t > LAST) t = LAST;     // назад — сразу с момента, где ещё видно движение
        dirn = want;
        if (!loop && ((want > 0 && t < DUR) || (want < 0 && t > 0))) { prev = clock(); loop = requestAnimationFrame(frame); }
      };
      const upd = () => {
        const r = band.getBoundingClientRect(), dy = scrollY - lastY; lastY = scrollY;
        // видимая часть: прилипшую полосу может накрыть следующая секция
        const coverTop = nextSec ? nextSec.getBoundingClientRect().top : Infinity;
        const inPlace = Math.abs(r.left) < r.width * 0.15;          // въехала сбоку
        // полоса ещё доезжает, а палец уже отпустил страницу — событий прокрутки больше не будет,
        // поэтому проверяем снова на следующем кадре, пока не встанет (на телефоне, 18.12)
        if (!inPlace && !dead && r.top < vh() && r.bottom > 0 && !recheck) recheck = requestAnimationFrame(() => { recheck = 0; upd(); });
        const onScreen = inPlace && Math.min(r.bottom, coverTop, vh()) - Math.max(r.top, 80) > 40;
        if (dy < 0) upAcc += -dy; else if (dy > 0) upAcc = 0;
        if (onScreen && dy >= 0 && r.top < vh() * 0.6) play(1);
        else if (onScreen && upAcc > 40) play(-1);
        else if (!onScreen && (r.top >= vh() || !inPlace) && dy < 0 && t > 0 && !loop) { t = 0; dirn = 0; draw(0); }   // ушли выше — к следующему разу чисто
      };
      onScroll.push(upd);
      cleanups.push(() => cancelAnimationFrame(loop));
    }

    // простые секции — без появлений текста и картинок (и без раскрытия карты IA)
    sections.filter((x) => plain(x)).forEach((x) => x.querySelectorAll(".ss-text, .ss-head, .ss-media, .ss-block").forEach((e) => e.classList.remove("ss-text", "ss-head", "ss-media", "ss-block")));

    req();
    return () => { cleanups.forEach((f) => f()); style.remove(); bar.remove(); };
  }, [layout]);
  return null;
}
