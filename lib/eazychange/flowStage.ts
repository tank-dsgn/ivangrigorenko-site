/*
 * EazyChange, «Основной поток»: таймлайн на скролле (desktop ≥1280).
 * Иван, 11.12: вариант 2 из Figma (Animations, 54:6553) — карточки слева, линия посередине,
 * справа один iPhone. Блок встаёт под шапку, прокрутка ведёт по шагам: линия заполняется,
 * активный шаг подсвечивается, экраны в телефоне сменяет lib/eazychange/phoneScreens.
 * Один скролл — один шаг, переход всегда доигрывает до конца (lib/eazychange/flowSteps).
 * Анимируются только transform, opacity и clip-path (заливка вертикали).
 */

import { phoneScreens, SCREENS } from "@/lib/eazychange/phoneScreens";
import { flowSteps, SNAP, SNAP_STEP, type FlowSteps } from "@/lib/eazychange/flowSteps";

type Ctx = {
  head: number;                                             // высота шапки
  onScroll: (() => void)[];
  snaps: ((y: number, dir: number) => number | null)[];
  cleanups: (() => void)[];
};

export const BLUE = "#0052fe";
const GAP = 28;     // пилюля → пунктир и стрелка → телефон
const SHIFT = 0;    // было 8: активная пилюля выезжала к линии, и у неактивных отступ до пунктира становился 36 вместо 28
const CAP_TOP = 24, BOX_TOP = CAP_TOP + 20 + 8, PAD = 32;   // подпись, карточка под ней, отступ внутри
const W = 960 - PAD * 2;                                     // ширина содержимого карточки
const CARD_L = 0;   // Иван, 12.12: пилюли с левого края содержимого, как фото персоны выше (отступ карточки 32)
const CW = 316;     // ширина пилюли: правый край остаётся на месте

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const el = (tag: string, style: Partial<CSSStyleDeclaration> = {}, parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag);
  Object.assign(e.style, style);
  if (text) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

export function mountFlowStage(label: HTMLElement, card: HTMLElement, ctx: Ctx): FlowSteps | undefined {
  const row = card.firstElementChild as HTMLElement | null;
  if (!row) return;
  const steps = ([...row.children] as HTMLElement[]).filter((k) => k.tagName !== "SPAN").map((k) => {
    const ps = k.querySelectorAll<HTMLElement>("p, h1, h2, h3");
    return { title: ps[0]?.textContent ?? "", act: ps[1]?.textContent ?? "" };
  });
  const N = Math.min(steps.length, SCREENS.length);
  if (N < 2) return;
  const font = getComputedStyle(label).fontFamily;
  const vh = () => innerHeight;

  // предки с overflow:hidden ломают sticky — то же обрезание через clip
  for (let e: HTMLElement | null = card.parentElement; e && e !== document.body; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.overflow === "hidden" || cs.overflowY === "hidden" || cs.overflowX === "hidden") e.style.overflow = "clip";
  }

  // ── разметка ─────────────────────────────────────────────────────────
  // отступ над подписью нужен, когда блок стоит под шапкой; в потоке страницы он съеден,
  // чтобы расстояние от «Персоны №2» было как между персонами
  const track = el("div", { position: "relative", width: "960px", alignSelf: "center", marginTop: `${-CAP_TOP}px` });
  track.setAttribute("data-ss-skip", "");
  const stage = el("div", { position: "sticky", width: "960px", overflow: "visible", fontFamily: font }, track);
  card.style.display = "none";
  label.style.display = "none";
  card.after(track);

  // подпись блока едет со сценой
  const cap = el("p", { position: "absolute", left: "0", top: `${CAP_TOP}px`, margin: "0", fontSize: "14px", lineHeight: "20px", textTransform: "uppercase", color: "#64748b", whiteSpace: "nowrap" }, stage, label.textContent ?? "");
  // Иван, 11.12: весь блок на белой карточке, как «Персона №1/№2»: подпись над карточкой (8 px), радиус 24, внутренний отступ 32
  const box = el("div", { position: "absolute", left: "0", top: `${BOX_TOP}px`, width: "960px", background: "#fff", borderRadius: "24px" }, stage);
  const inner = el("div", { position: "absolute", left: `${PAD}px`, top: `${PAD}px`, width: `${W}px` }, box);

  // телефон: экран 375 × (44 статус-бар + 783), рамка 11, всё масштабируется целиком
  const SW = 375, SH = 44 + 783, BZ = 11, PW = SW + BZ * 2, PH = SH + BZ * 2;
  const phone = el("div", { position: "absolute", width: `${PW}px`, height: `${PH}px`, transformOrigin: "100% 50%", borderRadius: "62px", background: "linear-gradient(145deg,#2b2f3a,#0b0c10 40%,#1b1d24)", boxShadow: "0 40px 80px -30px rgba(13,18,46,.45), 0 0 0 1.5px #3a3f4b inset" }, inner);
  const screen = el("div", { position: "absolute", left: `${BZ}px`, top: `${BZ}px`, width: `${SW}px`, height: `${SH}px`, borderRadius: "51px", overflow: "hidden", background: "#08082a", isolation: "isolate" }, phone);
  // Dynamic Island поверх экранов
  el("div", { position: "absolute", left: "50%", top: `${BZ + 11}px`, width: "120px", height: "34px", marginLeft: "-60px", borderRadius: "20px", background: "#000", zIndex: "2" }, phone);
  // боковые кнопки
  el("div", { position: "absolute", right: "-3px", top: "220px", width: "4px", height: "100px", borderRadius: "0 3px 3px 0", background: "#2b2f3a" }, phone);
  el("div", { position: "absolute", left: "-3px", top: "180px", width: "4px", height: "60px", borderRadius: "3px 0 0 3px", background: "#2b2f3a" }, phone);
  el("div", { position: "absolute", left: "-3px", top: "260px", width: "4px", height: "60px", borderRadius: "3px 0 0 3px", background: "#2b2f3a" }, phone);

  // линия посередине: серая дорожка и синяя заливка
  const AX = W / 2;
  // вертикаль — тот же пунктир, что по горизонтали (Иван, 19.12). Синий открывается обрезкой, а не
  // масштабом: точки не растягиваются и ложатся ровно на серые
  const dotsV = "repeating-linear-gradient(180deg, currentColor 0 3px, transparent 3px 7px)";
  const rail = el("div", { position: "absolute", left: `${AX - 1}px`, width: "2px", color: "#cbd5e1", backgroundImage: dotsV }, inner);
  const fill = el("div", { position: "absolute", inset: "0", color: BLUE, backgroundImage: dotsV, clipPath: "inset(0 0 100% 0)" }, rail);

  const dots = "repeating-linear-gradient(90deg, currentColor 0 3px, transparent 3px 7px)";
  const rows = steps.slice(0, N).map((s, i) => {
    const r = el("div", { position: "absolute", left: "0", width: `${W}px`, height: "0" }, inner);
    // карточка: подпись над пилюлей
    // ось строки проходит через центр пилюли: подпись 20 + 8 сверху, пилюля 76 (−38…+38)
    const cardBox = el("div", { position: "absolute", left: `${CARD_L}px`, width: `${CW}px`, top: "-66px", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }, r);
    const t = el("p", { margin: "0", fontSize: "14px", lineHeight: "20px", color: "#64748b", whiteSpace: "nowrap", transition: "none" }, cardBox, s.title);
    const pill = el("div", { position: "relative", width: `${CW}px`, height: "76px", borderRadius: "38px" }, cardBox);
    const base = el("div", { position: "absolute", inset: "0", borderRadius: "38px", background: "#f8fafc", boxShadow: "0 0 0 1px #e2e8f0 inset" }, pill);
    const on = el("div", { position: "absolute", inset: "0", borderRadius: "38px", background: "rgba(72,174,255,.09)", boxShadow: `0 0 0 1.5px ${BLUE} inset, 0 18px 40px -22px rgba(0,82,254,.45)`, opacity: "0" }, pill);
    const act = el("p", { position: "absolute", inset: "0", margin: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 28px", textAlign: "center", fontSize: "16px", lineHeight: "22px", fontWeight: "600", color: "#0f172a" }, pill, s.act);
    // пунктир карточка → номер → телефон
    // Иван, 11.12: отступ от пилюли до пунктира и от стрелки до телефона одинаковый, GAP
    const lineL = el("div", { position: "absolute", left: `${CARD_L + CW + SHIFT + GAP}px`, width: `${AX - 22 - (CARD_L + CW + SHIFT + GAP)}px`, top: "-1px", height: "2px", color: "#cbd5e1", backgroundImage: dots }, r);
    const lineLOn = el("div", { position: "absolute", inset: "0", color: BLUE, backgroundImage: dots, transformOrigin: "0 50%", transform: "scaleX(0)" }, lineL);
    const lineR = el("div", { position: "absolute", left: `${AX + 22}px`, top: "-1px", height: "2px", color: BLUE, backgroundImage: dots, transformOrigin: "0 50%", transform: "scaleX(0)" }, r);
    // наконечник — SVG 8×12 с осью ровно на y=0 (центр пунктира); рамка с поворотом из-за border-box уезжала на 1 px вверх
    const arrow = el("div", { position: "absolute", top: "-6px", width: "8px", height: "12px", opacity: "0" }, r);
    arrow.innerHTML = `<svg width="8" height="12" viewBox="0 0 8 12" fill="none" aria-hidden="true" style="display:block"><path d="M1.5 1.5 6 6l-4.5 4.5" stroke="${BLUE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    // номер шага на линии
    const num = String(i + 1).padStart(2, "0");
    const badge = el("div", { position: "absolute", left: `${AX - 22}px`, top: "-16px", width: "44px", height: "32px", borderRadius: "9px", background: "#fff", boxShadow: "0 0 0 1px #e2e8f0 inset", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "600", color: "#94a3b8" }, r, num);
    const badgeOn = el("div", { position: "absolute", inset: "0", borderRadius: "9px", background: BLUE, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", opacity: "0" }, badge, num);
    return { r, cardBox, t, act, pill, base, on, lineLOn, lineR, arrow, badgeOn };
  });

  // ── геометрия ────────────────────────────────────────────────────────
  let H = 0, STEP = 0, END = 0, scale = 1, phoneLeft = 0;
  const layout = () => {
    H = vh() - ctx.head;
    STEP = SNAP() ? SNAP_STEP : Math.round(vh() * 0.7);   // большой планшет: страница стоит сама, запас не нужен
    END = SNAP() ? 0 : Math.round(vh() * 0.3);
    stage.style.top = `${ctx.head}px`;
    stage.style.height = `${H}px`;
    track.style.height = `${H + (N - 1) * STEP + END}px`;
    const boxH = H - BOX_TOP - 24;
    // низкое окно (ноутбук на Windows: 1366×768, масштаб 150 %): при обычных отступах подпись шага
    // ложилась на соседнюю пилюлю — поля карточки, подписи и пилюли становятся плотнее
    const low = (boxH - PAD * 2 - 120) / (N - 1) < 92;
    const pad = low ? 20 : PAD, innerH = boxH - pad * 2;
    inner.style.top = `${pad}px`;
    scale = Math.min(0.82, innerH / PH);                     // телефон во всю высоту карточки
    const ph = PH * scale, pw = PW * scale;
    box.style.height = `${boxH}px`;
    inner.style.height = `${innerH}px`;
    const cy = innerH / 2;
    phone.style.left = `${W - PW}px`;
    phone.style.top = `${cy - PH / 2}px`;
    phone.style.transform = `scale(${scale})`;
    phoneLeft = W - pw;
    // строки делят высоту телефона поровну
    // обычная карточка: 66 над осью строки, 38 под ней; плотная: подпись 16 + 4 и пилюля 44–56
    const capH = low ? 16 : 20, capGap = low ? 4 : 8;
    const lowPill = Math.round(Math.max(44, Math.min(56, (innerH - capH - capGap) / N - capH - capGap - 8)));
    const top = low ? capH + capGap + lowPill / 2 : cy - ph / 2 + 74, bottom = low ? innerH - lowPill / 2 : cy + ph / 2 - 46;
    const pitch = (bottom - top) / (N - 1);
    // на низких экранах пилюля ниже, чтобы между строками оставался воздух (подпись 20 + 8 + пилюля + 16)
    const pillH = low ? lowPill : Math.round(Math.max(56, Math.min(76, pitch - 44)));
    rows.forEach((x, i) => {
      x.r.style.top = `${top + i * pitch}px`;
      x.cardBox.style.top = `${-(capH + capGap + pillH / 2)}px`;
      x.cardBox.style.gap = `${capGap}px`;
      Object.assign(x.t.style, { fontSize: low ? "12px" : "14px", lineHeight: `${capH}px` });
      x.act.style.lineHeight = low ? "20px" : "22px";
      for (const e of [x.pill, x.base, x.on]) { e.style.height = `${pillH}px`; e.style.borderRadius = `${pillH / 2}px`; }
      const w = Math.max(0, phoneLeft - GAP - (AX + 22));
      x.lineR.style.width = `${w - 2}px`;
      x.arrow.style.left = `${AX + 22 + w - 7}px`;   // кончик на phoneLeft − GAP
    });
    rail.style.top = `${top}px`;
    rail.style.height = `${bottom - top}px`;
      };
  layout();

  // u — номер шага: целое в покое, дробное только внутри перехода (его ведёт flowSteps по времени).
  // Переход i → i+1 занимает почти весь промежуток [i+0.12, i+0.95] и идёт по синусоиде; части
  // расходятся во времени — сначала гаснет старый шаг и въезжает экран, потом пунктир и стрелка.
  const sine = (t: number) => (1 - Math.cos(Math.PI * clamp(t))) / 2;
  const tr = (u: number, i: number) => sine((u - i - 0.12) / 0.83);
  const sub = (t: number, a: number, b: number) => sine((t - a) / (b - a));

  const screens = phoneScreens(screen, steps.slice(0, N).map((s) => s.act), tr, ctx.cleanups);
  const draw = (u: number) => {
    screens(u);
    let filled = 0;
    for (let i = 0; i < N - 1; i++) filled += tr(u, i);
    fill.style.clipPath = `inset(0 0 ${((1 - filled / (N - 1)) * 100).toFixed(2)}% 0)`;
    for (let i = 0; i < N; i++) {
      const enter = i === 0 ? 1 : tr(u, i - 1);
      const leave = i === N - 1 ? 0 : tr(u, i);
      const a = enter * (1 - leave);
      const x = rows[i];
      const glow = sub(a, 0, 0.7);
      x.on.style.opacity = glow.toFixed(3);
      x.cardBox.style.opacity = (0.5 + 0.5 * glow).toFixed(3);
      x.cardBox.style.transform = `translateX(${(glow * SHIFT).toFixed(2)}px)`;
      x.lineLOn.style.transform = `scaleX(${sub(a, 0.25, 0.7).toFixed(4)})`;
      x.lineR.style.transform = `scaleX(${sub(a, 0.5, 0.95).toFixed(4)})`;
      x.arrow.style.opacity = sub(a, 0.85, 1).toFixed(3);
      x.badgeOn.style.opacity = sub(enter, 0.3, 0.8).toFixed(3);   // пройденные номера остаются синими
    }
  };

  const player = flowSteps({ track, count: N, pin: () => ctx.head, step: () => STEP, tail: () => END, draw, onScroll: ctx.onScroll, cleanups: ctx.cleanups });
  const onResize = () => { layout(); player.refit(); };
  addEventListener("resize", onResize);
  ctx.cleanups.push(() => removeEventListener("resize", onResize));

  // чуть не доехали до сцены сверху — доводим до первого шага
  ctx.snaps.unshift((y, dir) => {
    const d = player.first() - y;
    return dir > 0 && d > 4 && d < STEP * 0.35 ? y + d : null;
  });

  ctx.cleanups.push(() => { track.remove(); card.style.display = ""; label.style.display = ""; void cap; });
  return player;
}
