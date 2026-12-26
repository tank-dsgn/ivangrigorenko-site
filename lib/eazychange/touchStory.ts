/*
 * EazyChange на телефоне и планшете (< 1280, 17.12): те сцены десктопа, которым на узком
 * экране нужна своя раскладка. Правило Ивана: никакая анимация не держит прокрутку,
 * на тач-экранах прокрутка нативная. Исключение (Иван, 20.12) — сцены по шагам, «Основной поток» и
 * обложка «Финальных экранов»: пока такая сцена стоит, один свайп — ровно один шаг. Анимируются только transform, opacity, clip-path и цвет текста.
 */

import { phoneScreens, SCREENS } from "@/lib/eazychange/phoneScreens";
import { flowSteps, pinScene, SNAP, SNAP_STEP, stableHeight, type FlowSteps } from "@/lib/eazychange/flowSteps";
import { BLUE } from "@/lib/eazychange/flowStage";

type Ctx = {
  head: number;                       // высота шапки
  onScroll: (() => void)[];
  cleanups: (() => void)[];
};

const el = (tag: string, style: Partial<CSSStyleDeclaration> = {}, parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag);
  Object.assign(e.style, style);
  if (text) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * «Основной поток» на телефоне и планшете. Блок встаёт под шапку и стоит, пока прокрутка ведёт
 * по шагам; экран в телефоне сменяется следующим. Вместе с ним стоит вся страница вокруг. Один скролл — один шаг, переход доигрывает до конца (lib/eazychange/flowSteps).
 * Иван, 18.12 (видео 2): как можно ближе к десктопу.
 *  - широкая карточка (от 700 px: iPad mini 744, 768 и планшет) — раскладка десктопа: пилюли с подписями слева,
 *    линия с номерами, пунктир пилюля → номер → стрелка → телефон справа;
 *  - узкая (телефон) — название шага в плашке над телефоном, под ним номера на линии слева
 *    и телефон справа; от активного номера к телефону дорисовывается пунктир со стрелкой.
 */
export function mountTouchFlow(label: HTMLElement, card: HTMLElement, ctx: Ctx): FlowSteps | undefined {
  const items = ([...card.children] as HTMLElement[]).filter((k) => k.tagName !== "SPAN");
  const steps = items.map((k) => {
    const ps = k.querySelectorAll<HTMLElement>("p, h1, h2, h3");
    return { title: ps[0]?.textContent ?? "", act: ps[1]?.textContent ?? "" };
  });
  const N = Math.min(steps.length, SCREENS.length);
  if (N < 2) return;
  const font = getComputedStyle(label).fontFamily;
  const cardRadius = getComputedStyle(card).borderRadius || "16px";
  const capStyle = getComputedStyle(label);

  // предки с overflow:hidden ломают sticky — то же обрезание через clip
  const clipped: HTMLElement[] = [];
  for (let e: HTMLElement | null = card.parentElement; e && e !== document.body; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.overflow === "hidden" || cs.overflowY === "hidden" || cs.overflowX === "hidden") { e.style.overflow = "clip"; clipped.push(e); }
  }

  const track = el("div", { position: "relative", alignSelf: "stretch", width: "100%" });
  track.setAttribute("data-ss-skip", "");
  const stage = el("div", { position: "relative", width: "100%", fontFamily: font }, track);
  // Иван, 19.12: пока блок стоит, вокруг него должны стоять и соседние блоки. Прилипает не сам блок,
  // а вся страница кейса: запас прокрутки лежит после неё, и внутри запаса на экране не сдвигается ничего
  // Прилипает содержимое .figma-page, а запас лежит внутри неё же: прилипание кончается вместе с
  // .figma-page. Если прилепить саму .figma-page, она едет до конца <main> и накрывает «Смотрите также»
  const page = card.closest<HTMLElement>(".figma-page")?.firstElementChild as HTMLElement | null | undefined;
  if (!page) return;
  const mark = el("div", { height: "0" }), room = el("div", { height: "0" });
  const pageStyle = { position: page.style.position, top: page.style.top };
  page.before(mark); page.after(room);
  card.style.display = "none"; label.style.display = "none";
  card.after(track);
  // телефон на боку (Иван, 26.12, iPhone: 730 × 328): узкой раскладке, где всё друг под другом, не хватает
  // высоты и телефон обрезан снизу — там тоже раскладка в ряд. Поворот меняет ширину, сцена строится заново
  const wide = track.offsetWidth >= 700 || (track.offsetWidth >= 500 && stableHeight() < 480);

  const cap = el("p", { position: "absolute", left: "0", top: "16px", margin: "0", fontSize: capStyle.fontSize, lineHeight: capStyle.lineHeight, textTransform: "uppercase", color: capStyle.color, whiteSpace: "nowrap" }, stage, label.textContent ?? "");
  const box = el("div", { position: "absolute", left: "0", right: "0", background: "#fff", borderRadius: cardRadius, overflow: "hidden" }, stage);
  const inner = el("div", { position: "absolute" }, box);

  // ── телефон — тот же, что на десктопе: экран 375 × (44 + 783), рамка 11, масштаб целиком ──
  const SW = 375, SH = 44 + 783, BZ = 11, PW = SW + BZ * 2, PH = SH + BZ * 2;
  const phone = el("div", { position: "absolute", left: "0", top: "0", width: `${PW}px`, height: `${PH}px`, transformOrigin: "0 0", borderRadius: "62px", background: "linear-gradient(145deg,#2b2f3a,#0b0c10 40%,#1b1d24)", boxShadow: "0 40px 80px -30px rgba(13,18,46,.45), 0 0 0 1.5px #3a3f4b inset" }, inner);
  const screen = el("div", { position: "absolute", left: `${BZ}px`, top: `${BZ}px`, width: `${SW}px`, height: `${SH}px`, borderRadius: "51px", overflow: "hidden", background: "#08082a", isolation: "isolate" }, phone);
  el("div", { position: "absolute", left: "50%", top: `${BZ + 11}px`, width: "120px", height: "34px", marginLeft: "-60px", borderRadius: "20px", background: "#000", zIndex: "2" }, phone);

  // ── линия с номерами, пунктир и стрелка — те же, что на десктопе ──
  // вертикаль — тот же пунктир, что по горизонтали (Иван, 19.12). Синий открывается обрезкой, а не
  // масштабом: точки не растягиваются и ложатся ровно на серые
  const dotsV = "repeating-linear-gradient(180deg, currentColor 0 3px, transparent 3px 7px)";
  const rail = el("div", { position: "absolute", width: "2px", color: "#cbd5e1", backgroundImage: dotsV }, inner);
  const fill = el("div", { position: "absolute", inset: "0", color: BLUE, backgroundImage: dotsV, clipPath: "inset(0 0 100% 0)" }, rail);
  const dots = "repeating-linear-gradient(90deg, currentColor 0 3px, transparent 3px 7px)";
  const BW = wide ? 44 : 36, BH = wide ? 32 : 28;
  const rows = steps.slice(0, N).map((s, i) => {
    const r = el("div", { position: "absolute", left: "0", width: "0", height: "0" }, inner);
    // широкая: подпись над пилюлей, пилюля и пунктир до номера
    let cardBox: HTMLElement | null = null, title: HTMLElement | null = null, act: HTMLElement | null = null, pill: HTMLElement | null = null, base: HTMLElement | null = null, on: HTMLElement | null = null, lineL: HTMLElement | null = null, lineLOn: HTMLElement | null = null;
    if (wide) {
      cardBox = el("div", { position: "absolute", left: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }, r);
      title = el("p", { margin: "0", fontSize: "14px", lineHeight: "20px", color: "#64748b", whiteSpace: "nowrap" }, cardBox, s.title);
      pill = el("div", { position: "relative", width: "100%" }, cardBox);
      base = el("div", { position: "absolute", inset: "0", background: "#f8fafc", boxShadow: "0 0 0 1px #e2e8f0 inset" }, pill);
      on = el("div", { position: "absolute", inset: "0", background: "rgba(72,174,255,.09)", boxShadow: `0 0 0 1.5px ${BLUE} inset, 0 18px 40px -22px rgba(0,82,254,.45)`, opacity: "0" }, pill);
      act = el("p", { position: "absolute", inset: "0", margin: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 12px", textAlign: "center", fontSize: "15px", lineHeight: "20px", fontWeight: "600", color: "#0f172a" }, pill, s.act);
      lineL = el("div", { position: "absolute", top: "-1px", height: "2px", color: "#cbd5e1", backgroundImage: dots }, r);
      lineLOn = el("div", { position: "absolute", inset: "0", color: BLUE, backgroundImage: dots, transformOrigin: "0 50%", transform: "scaleX(0)" }, lineL);
    }
    const lineR = el("div", { position: "absolute", top: "-1px", height: "2px", color: BLUE, backgroundImage: dots, transformOrigin: "0 50%", transform: "scaleX(0)" }, r);
    const arrow = el("div", { position: "absolute", top: "-6px", width: "8px", height: "12px", opacity: "0" }, r);
    arrow.innerHTML = `<svg width="8" height="12" viewBox="0 0 8 12" fill="none" aria-hidden="true" style="display:block"><path d="M1.5 1.5 6 6l-4.5 4.5" stroke="${BLUE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const num = String(i + 1).padStart(2, "0");
    const badge = el("div", { position: "absolute", top: `${-BH / 2}px`, width: `${BW}px`, height: `${BH}px`, borderRadius: wide ? "9px" : "8px", background: "#fff", boxShadow: "0 0 0 1px #e2e8f0 inset", display: "flex", alignItems: "center", justifyContent: "center", fontSize: wide ? "13px" : "12px", fontWeight: "600", color: "#94a3b8" }, r, num);
    const badgeOn = el("div", { position: "absolute", inset: "0", borderRadius: "inherit", background: BLUE, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", opacity: "0" }, badge, num);
    return { r, cardBox, title, act, pill, base, on, lineL, lineLOn, lineR, arrow, badge, badgeOn };
  });

  // узкая: над телефоном подпись и плашка шириной с него, как активная пилюля на планшете и десктопе
  // (Иван, 20.12). Плашка одна на все шаги и стоит на месте, меняются только тексты
  const textBox = wide ? null : el("div", { position: "absolute" }, inner);
  const CAPH = 16, CAPGAP = 6;                           // подпись и отступ до плашки
  const plate = textBox && el("div", { position: "absolute", left: "0", right: "0", top: `${CAPH + CAPGAP}px`, background: "rgba(72,174,255,.09)", boxShadow: `0 0 0 1.5px ${BLUE} inset, 0 18px 40px -22px rgba(0,82,254,.45)` }, textBox);
  const texts = textBox && plate ? steps.slice(0, N).map((s) => {
    const cap = el("p", { position: "absolute", left: "0", right: "0", top: "0", margin: "0", textAlign: "center", fontSize: "12px", lineHeight: `${CAPH}px`, color: "#64748b", whiteSpace: "nowrap", opacity: "0" }, textBox, s.title);
    const p = el("p", { position: "absolute", inset: "0", margin: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 12px", textAlign: "center", lineHeight: "16px", fontWeight: "600", color: "#0f172a", opacity: "0" }, plate);
    const act = el("span", { textWrap: "balance" }, p, s.act);
    return { cap, p, act };
  }) : [];

  // ── геометрия ──
  let STEP = 0, TAIL = 0, pinTop = ctx.head;                       // pinTop — где сцена стоит, пока листаются шаги
  let GAP = wide ? 28 : 12;                            // пилюля → пунктир, стрелка → телефон
  const layout = () => {
    const VH = stableHeight(), H = VH - ctx.head, W = track.offsetWidth;
    const PAD = wide && VH >= 480 ? 32 : 16, CAP = 16 + 16 + 8, BOTTOM = 16;
    STEP = SNAP() ? SNAP_STEP : Math.round(VH * 0.6);           // тач-экран: шаги держат точки остановки (flowSteps)
    const maxH = H - CAP - BOTTOM;
    // Иван, 19.12: карточка — по содержимому, а не на весь экран (сверху и снизу оставалась пустота).
    // Сцена стоит посередине между шапкой и низом окна
    const fit = (contentH: number) => {
      const boxH = Math.min(maxH, Math.ceil(contentH) + PAD * 2), stageH = CAP + boxH + BOTTOM;
      pinTop = ctx.head + Math.max(0, Math.round((H - stageH) / 2));
      stage.style.height = `${stageH}px`;
      TAIL = SNAP() ? 0 : Math.round(VH * 0.25);
      room.style.height = `${(N - 1) * STEP + TAIL}px`;
      box.style.top = `${CAP}px`; box.style.height = `${boxH}px`;
      inner.style.height = `${boxH - PAD * 2}px`;
    };
    // содержимое карточки: на широком планшете не шире десктопного (896), по центру
    const IW = Math.min(W - PAD * 2, 896), IH = maxH - PAD * 2;
    Object.assign(inner.style, { left: `${(W - IW) / 2}px`, top: `${PAD}px`, width: `${IW}px` });
    if (wide) {
      const scale = Math.min(0.82, IH / PH, (IW * 0.42) / PW);
      const pw = PW * scale, ph = PH * scale;
      const phoneLeft = IW - pw, ptop = 0;
      fit(ph);
      phone.style.transform = `translate(${phoneLeft}px, ${ptop}px) scale(${scale})`;
      // пилюля и пунктиры делят остаток: пилюля до 316, обе части пунктира поровну.
      // Около 768 места меньше: отступы 16 вместо 28, зато пилюля шире и длинный шаг — в две строки, а не в три
      GAP = IW < 760 ? 16 : 28;
      const room = phoneLeft - BW - GAP * 2;
      // низкое окно (телефон на боку, небольшой планшет на Android): подпись шага ложилась на соседнюю
      // пилюлю. low — подпись и пилюля плотнее, строки во всю высоту телефона; flat — места на подписи
      // совсем нет, остаются пилюли в одну строку
      const low = (ph - 74 - 46) / (N - 1) < 80, flat = low && ph / N < 68;
      const capH = low ? 16 : 20, capGap = low ? 4 : 8, over = flat ? 0 : capH + capGap;
      const CW = Math.round(Math.min(316, flat ? room - 60 : Math.max(room * 0.55, Math.min(236, room - 40))));
      const half = Math.max(16, (phoneLeft - CW - BW - GAP * 2) / 2);
      const AX = CW + GAP + half + BW / 2;
      const lowPill = Math.round(Math.min(flat ? 40 : 52, ph / N - over - (flat ? 5 : 4)));
      const top = ptop + (low ? over + lowPill / 2 : 74), bottom = ptop + ph - (low ? lowPill / 2 : 46);
      const pitch = (bottom - top) / (N - 1);
      const pillH = low ? lowPill : Math.round(Math.max(52, Math.min(76, pitch - 44)));
      const badgeH = flat ? Math.min(24, Math.floor(pitch) - 4) : BH, tiny = flat && lowPill < 22;
      rows.forEach((x, i) => {
        x.r.style.top = `${top + i * pitch}px`;
        Object.assign(x.cardBox!.style, { width: `${CW}px`, top: `${-(over + pillH / 2)}px`, gap: `${capGap}px` });
        Object.assign(x.title!.style, { display: flat ? "none" : "", fontSize: low ? "12px" : "14px", lineHeight: `${capH}px` });
        Object.assign(x.act!.style, { fontSize: tiny ? "11px" : flat ? "13px" : low ? "14px" : "15px", lineHeight: tiny ? "13px" : low ? "18px" : "20px", whiteSpace: flat ? "nowrap" : "" });
        Object.assign(x.badge.style, { height: `${badgeH}px`, top: `${-badgeH / 2}px` });
        for (const e of [x.pill!, x.base!, x.on!]) { e.style.height = `${pillH}px`; e.style.borderRadius = `${pillH / 2}px`; }
        Object.assign(x.lineL!.style, { left: `${CW + GAP}px`, width: `${Math.max(0, AX - BW / 2 - 6 - (CW + GAP))}px` });
        x.badge.style.left = `${AX - BW / 2}px`;
        const l = AX + BW / 2 + 6, w = Math.max(0, phoneLeft - GAP - l);
        Object.assign(x.lineR.style, { left: `${l}px`, width: `${Math.max(0, w - 2)}px` });
        x.arrow.style.left = `${l + w - 7}px`;
      });
      rail.style.left = `${AX - 1}px`; rail.style.top = `${top}px`; rail.style.height = `${bottom - top}px`;
    } else {
      // место под текст — по самому высокому шагу, а не с запасом на две строки
      // Размер текста общий для всех шагов: 12 px (Иван, 20.12: меньше), 11 — если не хватает двух строк.
      // Высота плашки — по самому длинному названию, поэтому при смене шагов она не скачет
      const GAPT = 20, MID = 50, LH = 16;                // от плашки до телефона; от номеров до телефона (Иван, 23.12: было до 77, сократить на треть)
      let TEXT = 0, scale = Math.min((IW - BW - MID) / PW, 0.8);   // слева — колонка номеров BW
      const measure = () => {
        textBox!.style.width = `${PW * scale}px`;
        const tallest = () => Math.max(...texts.map((t) => t.act.offsetHeight));
        const size = [12, 11].find((fs) => {
          texts.forEach((t) => { t.p.style.fontSize = `${fs}px`; });
          return tallest() <= LH * 2 + 2;
        }) ?? 11;
        textBox!.dataset.size = String(size);
        const h = Math.max(LH * 2, tallest()) + 16;
        plate!.style.height = `${h}px`; plate!.style.borderRadius = `${h / 2}px`;
        TEXT = CAPH + CAPGAP + h;
      };
      // на низком экране телефон мельче, плашка у́же, и текст может занять больше строк — пересчитываем
      for (let k = 0; k < 4; k++) {
        measure();
        const next = Math.max(0.3, Math.min((IH - TEXT - GAPT) / PH, scale));
        if (Math.abs(next - scale) < 0.001) break;
        scale = next;
      }
      measure();
      const pw = PW * scale, ph = PH * scale;
      fit(TEXT + GAPT + ph);
      // номера и телефон — одна группа по центру карточки (Иван, 23.12)
      const ptop = TEXT + GAPT, x0 = Math.max(0, (IW - BW - MID - pw) / 2), phoneLeft = x0 + BW + MID;
      // плашка с подписью — по центру всей карточки, а не телефона (Иван, 20.12, проба)
      Object.assign(textBox!.style, { left: `${(IW - pw) / 2}px`, top: "0" });
      phone.style.transform = `translate(${phoneLeft}px, ${ptop}px) scale(${scale})`;
      // 01 и 05 — там, где на левом боку корпуса начинается скругление (радиус 62 до масштаба):
      // стрелки приходят в прямой край, а не в угол (Иван, 19.12; вровень с корпусом было слишком растянуто)
      const rad = 62 * scale, y0 = ptop + rad, y1 = ptop + ph - rad;
      const pitch = (y1 - y0) / (N - 1);
      rows.forEach((x, i) => {
        x.r.style.top = `${y0 + i * pitch}px`;
        x.badge.style.left = `${x0}px`;
        const l = x0 + BW + 6, w = Math.max(0, phoneLeft - GAP - l);
        Object.assign(x.lineR.style, { left: `${l}px`, width: `${Math.max(0, w - 2)}px` });
        x.arrow.style.left = `${l + w - 7}px`;
      });
      rail.style.left = `${x0 + BW / 2 - 1}px`; rail.style.top = `${y0}px`; rail.style.height = `${y1 - y0}px`;
    }
  };
  layout();

  // те же доли шага, что на десктопе: сначала гаснет старый шаг и въезжает экран,
  // потом дорисовываются пунктир и стрелка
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
      if (x.on) {
        const glow = sub(a, 0, 0.7);
        x.on.style.opacity = glow.toFixed(3);
        x.cardBox!.style.opacity = (0.5 + 0.5 * glow).toFixed(3);
        x.lineLOn!.style.transform = `scaleX(${sub(a, 0.25, 0.7).toFixed(4)})`;
      }
      x.lineR.style.transform = `scaleX(${sub(a, 0.5, 0.95).toFixed(4)})`;
      x.arrow.style.opacity = sub(a, 0.85, 1).toFixed(3);
      x.badgeOn.style.opacity = sub(enter, 0.3, 0.8).toFixed(3);   // пройденные номера остаются синими
      const t = texts[i];
      if (t) {
        const o = (sub(enter, 0.5, 1) * (1 - sub(leave, 0, 0.5))).toFixed(3);
        const shift = `translateY(${((1 - enter) * 8 - leave * 8).toFixed(2)}px)`;
        for (const e of [t.cap, t.p]) { e.style.opacity = o; e.style.transform = shift; }
      }
    }
  };
  // место страницы, при котором блок встаёт на pinTop
  const pin = () => Math.round(pinTop - (stage.getBoundingClientRect().top - page.getBoundingClientRect().top));
  const place = () => { page.style.position = "sticky"; page.style.top = `${pin()}px`; };
  place();
  const player = flowSteps({ track: mark, count: N, pin, step: () => STEP, tail: () => TAIL, draw, onScroll: ctx.onScroll, cleanups: ctx.cleanups });
  const onResize = () => { layout(); place(); player.refit(); };
  addEventListener("resize", onResize);
  // блоки выше догрузились и сдвинули сцену — место прилипания следует за ней
  const ro = new ResizeObserver(() => { if (page.style.top !== `${pin()}px`) { place(); player.refit(); } });
  ro.observe(page);
  document.fonts?.ready.then(() => { if (track.isConnected) onResize(); });   // высота текста — по своему шрифту
  ctx.cleanups.push(() => {
    removeEventListener("resize", onResize);
    ro.disconnect(); mark.remove(); room.remove(); Object.assign(page.style, pageStyle);
    track.remove(); card.style.display = ""; label.style.display = ""; void cap;
    clipped.forEach((e) => { e.style.overflow = ""; });
  });
  return player;
}

/**
 * Обложка «Финальные экраны»: на десктопе тёмный фон сжимается в экран ноутбука, пока страница
 * стоит. Здесь ноутбук с надписью — одна картинка; тёмный фон (тот же, что на десктопе) лежит под
 * ней и по мере прокрутки стягивается в крышку, текст темнеет. Назад — разворачивается. Прокрутку не держит.
 */
export function mountTouchCover(cover: HTMLElement, ctx: Ctx): FlowSteps | undefined {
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
    // сначала все замеры, потом записи — иначе каждая строка заново пересчитывает страницу
    const rs = texts.map((p) => p.getBoundingClientRect());
    texts.forEach((p, i) => {
      const top = rs[i].top - C.top, h = rs[i].height || 1;
      const tc = clamp((T * c - top) / h);
      p.style.color = `rgb(${orig[i].map((v) => Math.round(255 + (v - 255) * tc)).join(",")})`;
    });
  };
  // Иван, 19.12: как «Основной поток» — обложка встаёт под шапкой, тот же скролл запускает превращение,
  // оно доигрывает до конца, и только потом страница едет дальше. Вверх — так же, в обратную сторону
  const player = pinScene({ box: cover.parentElement as HTMLElement, pin: () => ctx.head, dur: 0.9, draw: (u) => paint(io(u)), onScroll: ctx.onScroll, cleanups: ctx.cleanups });
  ctx.cleanups.push(() => {
    dark.remove();
    lifted.forEach((e) => { e.style.position = ""; e.style.zIndex = ""; });
    texts.forEach((p) => { p.style.color = ""; });
    lap.style.scale = ""; lap.style.transformOrigin = "";
    cover.style.position = prevPos;
  });
  return player;
}
