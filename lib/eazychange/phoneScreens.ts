/*
 * «Основной поток», экраны внутри телефона — общие для телефона, планшета и десктопа (Иван, 23.12).
 *  - статус-бар (часы, связь, батарея) один на все шаги и не двигается;
 *  - 1 → 2: тот же экран, меняются только поля — плавной сменой, без выезда;
 *  - 2 → 3: под статус-баром справа заезжает новый экран целиком, вместе со своей шапкой и меню;
 *  - 3 → 4 → 5: шапка и вся синяя часть стоят. Внутри неё иконка следующего этапа едет на своё место,
 *    пройденная зеленеет, подпись сменяется. Содержимое ниже сдвигается к следующему этапу.
 * Полоса «You send / You get» на всех трёх этапах одинаковая, поэтому стоит вместе с шапкой.
 * Всё — функция от u, назад играет так же. Анимируются только transform, opacity и clip-path.
 *
 * exchange-head.webp — шапка и полоса из step3 без индикатора; exchange-parts.webp — иконки и подписи
 * индикатора из step3–5 на прозрачном фоне. Обе картинки 2x.
 */

import { walletTap } from "@/lib/eazychange/tap";

const DIR = "/proto/eazychange/flow";
export const SCREENS = [1, 2, 3, 4, 5].map((i) => `${DIR}/step${i}.webp?v=3`);
const HEAD = `${DIR}/exchange-head.webp?v=1`, PARTS = `${DIR}/exchange-parts.webp?v=1`;

const SW = 375, IMG_H = 783, BAR = 44;                  // ширина экрана, высота картинки, статус-бар
const HEAD_H = 168;                                     // синяя часть 104 + полоса сумм 64
const NAVY = "#0e255d", DARK = "#08082a";               // верх экранов 3–5 и 1–2
const EX = 2;                                           // первый экран обмена (шаг 3)

const STATUS_ICONS = `<svg width="68" height="12" viewBox="0 0 68 12" fill="#fff" aria-hidden="true">
<rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
<path d="M30.5 2.2c2.3 0 4.4.9 6 2.4l1.1-1.1A10 10 0 0 0 30.5.6c-2.7 0-5.2 1.1-7.1 2.9l1.1 1.1a8.4 8.4 0 0 1 6-2.4Zm0 3.3c1.4 0 2.7.5 3.7 1.4l1.1-1.1a7 7 0 0 0-9.6 0l1.1 1.1c1-.9 2.3-1.4 3.7-1.4Zm0 3.3c.5 0 1 .2 1.4.5L30.5 11l-1.4-1.7c.4-.3.9-.5 1.4-.5Z"/>
<rect x="43.5" y=".5" width="21" height="11" rx="3.2" fill="none" stroke="#fff" stroke-opacity=".45"/><rect x="45.5" y="2.5" width="15" height="7" rx="1.6"/><rect x="65.5" y="4" width="1.6" height="4" rx=".8" fill-opacity=".45"/></svg>`;

// один штрих пунктира индикатора, 4 × 4 px (2x), вырезан из step3 и step5: синий и зелёный
const DASH_BLUE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAiklEQVR42i3JMU7DQBiE0W/Ga7CsUHIFOsq0uQin5AwUNOnS5gaukBBC6/X8NLz26fTyBlAGUFyAVTRI0XavwSYic/WJ0YBdS/czrCjUj8f2H8Gv50vX03CWfN0/3ykaYCBHFBGlgFKai4lxu36gFYDvR41AUzHTObbQTNAwA9zAqjzwC0AoDhn8B83sPdZ4cBDIAAAAAElFTkSuQmCC";
const DASH_GREEN = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAo0lEQVR42gXByW0CQRAF0Fp+9WA2CRGDJXLh4JsvlpybkyAAAkIIhKd7uqqL9/hw+gVwfz6galrAaN4AwL03r7wOz4UlKBVkIwJElOZLuZG1nmK5meZDfQVEVEFf32dfVUmaYn/5u263O1GosI5I7z0zxxgszMy8//zpmGfcCZVMtdmqHaUXxAhadKIjRUglI5MsUgAVnfDxX+ei6xgBmKeL0BvCp06AX+lmgAAAAABJRU5ErkJggg==";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const div = (style: Partial<CSSStyleDeclaration>, parent: HTMLElement) => {
  const e = document.createElement("div");
  Object.assign(e.style, { position: "absolute" }, style);
  parent.appendChild(e);
  return e;
};

/** Индикатор этапов в синей шапке. Возвращает функцию от хода 3 → 4 (t1) и 4 → 5 (t2) */
function stages(head: HTMLElement) {
  const CELL = 36, R = 16, Y = 76;                      // ячейка иконки в спрайте, радиус круга, ось ряда
  const sprite = (x: number, y: number): Partial<CSSStyleDeclaration> => ({ backgroundImage: `url("${PARTS}")`, backgroundSize: "252px 162px", backgroundPosition: `${-x}px ${-y}px` });

  // пунктир лежит на месте, видимый кусок открывает обрезка
  const line = (dash: string, phase: number) => {
    const e = div({ left: "0", top: `${Y - 2}px`, width: `${SW}px`, height: "4px", backgroundImage: `url("${dash}")`, backgroundSize: "4px 4px", backgroundPosition: `${phase}px 0` }, head);
    return (l: number, r: number) => { e.style.clipPath = r > l ? `inset(0 ${(SW - r).toFixed(2)}px 0 ${l.toFixed(2)}px)` : "inset(0 100% 0 0)"; };
  };
  const blue12 = line(DASH_BLUE, 1), blue23 = line(DASH_BLUE, 1), green12 = line(DASH_GREEN, 2), green23 = line(DASH_GREEN, 2);

  const TW = 150;
  const text = (i: number, left: number) => {
    const e = div({ left: `${left}px`, top: "55px", width: `${TW}px`, height: "42px", ...sprite(0, CELL + i * 42) }, head);
    // from…to — видимый кусок в координатах шапки: подпись открывается и прячется за едущей иконкой
    return (o: number, from: number, to: number) => {
      e.style.opacity = o.toFixed(3);
      e.style.clipPath = `inset(0 ${clamp(left + TW - to, 0, TW).toFixed(2)}px 0 ${clamp(from - left, 0, TW).toFixed(2)}px)`;
    };
  };
  const text1 = text(0, 54), text2 = text(1, 110), text3 = text(2, 166);

  // состояния иконки лежат стопкой: следующее проявляется поверх предыдущего
  const icon = (cells: number[]) => {
    const e = div({ left: `${-CELL / 2}px`, top: `${Y - CELL / 2}px`, width: `${CELL}px`, height: `${CELL}px`, willChange: "transform" }, head);
    const states = cells.map((c, k) => div({ inset: "0", opacity: k ? "0" : "1", ...sprite(c * CELL, 0) }, e));
    return (x: number, ...on: number[]) => {
      e.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      on.forEach((o, k) => { states[k + 1].style.opacity = o.toFixed(3); });
    };
  };
  const icon1 = icon([0, 1]), icon2 = icon([2, 3, 4]), icon3 = icon([5, 6]);

  const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
  return (t1: number, t2: number) => {
    const x2 = mix(287, 88, t1), x3 = mix(343, 144, t2);
    icon1(32, part(t1, 0, 0.6));
    icon2(x2, part(t1, 0.2, 0.8), part(t2, 0, 0.6));
    icon3(x3, part(t2, 0.2, 0.8));
    text1(1 - part(t1, 0, 0.6), 0, x2 - R - 6);
    text2(part(t1, 0.4, 1) * (1 - part(t2, 0, 0.6)), x2 + R + 6, x3 - R - 6);
    text3(part(t2, 0.4, 1), x3 + R + 6, SW);
    blue12(202, x2 - R - 4);
    blue23(Math.max(x2 + R + 4, 215), x3 - R - 4);
    green12(52, 52 + 16 * part(t1, 0.5, 1));
    green23(108, 108 + 16 * part(t2, 0.5, 1));
  };
}

/**
 * screen — экран телефона 375 × (44 + 783), alts — подписи картинок по шагам, tr(u, i) — ход перехода
 * i → i+1 от 0 до 1. Возвращает функцию от u (номер шага, дробный внутри перехода).
 */
export function phoneScreens(screen: HTMLElement, alts: string[], tr: (u: number, i: number) => number, cleanups: (() => void)[]) {
  const picture = (i: number, parent: HTMLElement, up: number) => {
    const m = document.createElement("img");
    Object.assign(m.style, { display: "block", width: `${SW}px`, height: `${IMG_H}px`, marginTop: `${-up}px` });
    m.src = SCREENS[i]; m.alt = alts[i]; m.decoding = "async";
    parent.appendChild(m);
  };

  // шаги 1 и 2. Иван, 12.12: подняты на 16 px — кнопка «Exchange now» уходила в скругление рамки
  const form = alts.slice(0, EX).map((_, i) => {
    const l = div({ inset: "0", background: "#fff", willChange: "opacity" }, screen);
    div({ left: "0", right: "0", top: "0", height: `${BAR}px`, background: DARK, zIndex: "1" }, l);
    picture(i, div({ left: "0", top: `${BAR}px` }, l), 16);
    return l;
  });
  const tap = form[1] && walletTap(form[1], 1, SCREENS[0], SCREENS[1], cleanups);

  // шаги 3–5: один экран с общей шапкой, внутри меняется только содержимое
  let exchange: HTMLElement | null = null, shade: HTMLElement | null = null, bodies: HTMLElement[] = [];
  let stage: ((t1: number, t2: number) => void) | null = null;
  if (alts.length > EX) {
    shade = div({ inset: "0", background: "#000", opacity: "0", pointerEvents: "none" }, screen);
    exchange = div({ inset: "0", background: "#fff", overflow: "hidden", willChange: "transform" }, screen);
    const view = div({ left: "0", right: "0", top: `${BAR + HEAD_H}px`, bottom: "0", overflow: "hidden" }, exchange);
    bodies = alts.slice(EX).map((_, k) => {
      const b = div({ inset: "0", background: "#fff", overflow: "hidden", willChange: "transform" }, view);
      picture(EX + k, b, HEAD_H);
      return b;
    });
    div({ left: "0", right: "0", top: "0", height: `${BAR + 1}px`, background: NAVY }, exchange);
    const head = div({ left: "0", top: `${BAR}px`, width: `${SW}px`, height: `${HEAD_H}px`, overflow: "hidden" }, exchange);
    const top = document.createElement("img");
    Object.assign(top.style, { display: "block", width: `${SW}px`, height: `${HEAD_H}px` });
    top.src = HEAD; top.alt = "";
    head.appendChild(top);
    stage = stages(head);
    const parts = new Image(); parts.src = PARTS; parts.decode?.().catch(() => {});
  }

  const bar = div({ left: "0", right: "0", top: "0", height: `${BAR}px`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 28px 0 36px", boxSizing: "border-box", color: "#fff", fontFamily: "-apple-system, 'SF Pro Text', system-ui, sans-serif", fontSize: "15px", fontWeight: "600" }, screen);
  bar.innerHTML = `<span>9:41</span>${STATUS_ICONS}`;

  // декодируем заранее, чтобы первое появление экрана не дёргалось
  screen.querySelectorAll("img").forEach((m) => { m.decode?.().catch(() => {}); });

  return (u: number) => {
    tap?.(u);
    // экраны не прячем visibility: перерисовка большой картинки в момент появления давала рывок
    const t0 = tr(u, 0);
    form[0].style.opacity = t0 > 0.999 ? "0" : "1";
    if (form[1]) form[1].style.opacity = t0.toFixed(3);
    if (!exchange || !shade) return;
    const come = tr(u, EX - 1);
    shade.style.opacity = (come * 0.3).toFixed(3);
    exchange.style.transform = `translate3d(${((1 - come) * 100).toFixed(3)}%,0,0)`;
    const last = bodies.length - 1;
    bodies.forEach((b, k) => {
      const enter = k ? tr(u, EX + k - 1) : 1, leave = k < last ? tr(u, EX + k) : 0;
      b.style.transform = `translate3d(${((1 - enter - leave) * 100).toFixed(3)}%,0,0)`;
    });
    stage?.(last > 0 ? tr(u, EX) : 0, last > 1 ? tr(u, EX + 1) : 0);
  };
}
