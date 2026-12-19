/*
 * EazyChange, «Основной поток»: таймлайн на скролле (desktop ≥1280).
 * Иван, 11.12: вариант 2 из Figma (Animations, 54:6553) — карточки слева, линия посередине,
 * справа один iPhone. Блок встаёт под шапку, прокрутка ведёт по шагам: линия заполняется,
 * активный шаг подсвечивается, в телефоне экран сменяется следующим (push справа, как в iOS).
 * Всё — функция одного прогресса u (0…N−1), поэтому вверх отматывается точно.
 * Анимируются только transform, opacity и clip-path (заливка вертикали).
 */

type Ctx = {
  head: number;                                             // высота шапки
  onScroll: (() => void)[];
  snaps: ((y: number, dir: number) => number | null)[];
  cleanups: (() => void)[];
  slowEls: HTMLElement[];                                   // там колесо медленное
};

export const SCREENS = [1, 2, 3, 4, 5].map((i) => `/proto/eazychange/flow/step${i}.webp?v=3`);
export const TOPS = ["#08082a", "#08082a", "#0e255d", "#0e255d", "#0e255d"];   // цвет верха экрана → статус-бар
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

export const STATUS_ICONS = `<svg width="68" height="12" viewBox="0 0 68 12" fill="#fff" aria-hidden="true">
<rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
<path d="M30.5 2.2c2.3 0 4.4.9 6 2.4l1.1-1.1A10 10 0 0 0 30.5.6c-2.7 0-5.2 1.1-7.1 2.9l1.1 1.1a8.4 8.4 0 0 1 6-2.4Zm0 3.3c1.4 0 2.7.5 3.7 1.4l1.1-1.1a7 7 0 0 0-9.6 0l1.1 1.1c1-.9 2.3-1.4 3.7-1.4Zm0 3.3c.5 0 1 .2 1.4.5L30.5 11l-1.4-1.7c.4-.3.9-.5 1.4-.5Z"/>
<rect x="43.5" y=".5" width="21" height="11" rx="3.2" fill="none" stroke="#fff" stroke-opacity=".45"/><rect x="45.5" y="2.5" width="15" height="7" rx="1.6"/><rect x="65.5" y="4" width="1.6" height="4" rx=".8" fill-opacity=".45"/></svg>`;

export function mountFlowStage(label: HTMLElement, card: HTMLElement, ctx: Ctx) {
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
  ctx.slowEls.push(track);

  // подпись блока едет со сценой
  const cap = el("p", { position: "absolute", left: "0", top: `${CAP_TOP}px`, margin: "0", fontSize: "14px", lineHeight: "20px", textTransform: "uppercase", color: "#64748b", whiteSpace: "nowrap" }, stage, label.textContent ?? "");
  // Иван, 11.12: весь блок на белой карточке, как «Персона №1/№2»: подпись над карточкой (8 px), радиус 24, внутренний отступ 32
  const box = el("div", { position: "absolute", left: "0", top: `${BOX_TOP}px`, width: "960px", background: "#fff", borderRadius: "24px" }, stage);
  const inner = el("div", { position: "absolute", left: `${PAD}px`, top: `${PAD}px`, width: `${W}px` }, box);

  // телефон: экран 375 × (44 статус-бар + 783), рамка 11, всё масштабируется целиком
  const SW = 375, SH = 44 + 783, BZ = 11, PW = SW + BZ * 2, PH = SH + BZ * 2;
  const phone = el("div", { position: "absolute", width: `${PW}px`, height: `${PH}px`, transformOrigin: "100% 50%", borderRadius: "62px", background: "linear-gradient(145deg,#2b2f3a,#0b0c10 40%,#1b1d24)", boxShadow: "0 40px 80px -30px rgba(13,18,46,.45), 0 0 0 1.5px #3a3f4b inset" }, inner);
  const screen = el("div", { position: "absolute", left: `${BZ}px`, top: `${BZ}px`, width: `${SW}px`, height: `${SH}px`, borderRadius: "51px", overflow: "hidden", background: "#08082a", isolation: "isolate" }, phone);
  const layers = SCREENS.slice(0, N).map((src, i) => {
    const l = el("div", { position: "absolute", inset: "0", willChange: "transform", background: "#fff" }, screen);
    const bar = el("div", { position: "relative", zIndex: "1", height: "44px", background: TOPS[i], display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 28px 0 36px", boxSizing: "border-box", color: "#fff", fontFamily: "-apple-system, 'SF Pro Text', system-ui, sans-serif", fontSize: "15px", fontWeight: "600" }, l);
    bar.innerHTML = `<span>9:41</span>${STATUS_ICONS}`;
    // Иван, 12.12: экраны 1 и 2 подняты на 16 px — кнопка «Exchange now» уходила в скругление рамки
    const img = el("img", { display: "block", width: `${SW}px`, height: "783px", marginTop: i < 2 ? "-16px" : "0" }, l) as HTMLImageElement;
    img.src = src; img.alt = steps[i].act; img.decoding = "async";
    const dim = el("div", { position: "absolute", inset: "0", background: "#000", opacity: "0", pointerEvents: "none" }, l);
    return { l, dim };
  });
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
    el("p", { position: "absolute", inset: "0", margin: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 28px", textAlign: "center", fontSize: "16px", lineHeight: "22px", fontWeight: "600", color: "#0f172a" }, pill, s.act);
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
    return { r, cardBox, t, pill, base, on, lineLOn, lineR, arrow, badgeOn };
  });

  // ── геометрия ────────────────────────────────────────────────────────
  let H = 0, STEP = 0, scale = 1, phoneLeft = 0;
  const layout = () => {
    H = vh() - ctx.head;
    STEP = Math.round(vh() * 0.7);
    const END = Math.round(vh() * 0.3);
    stage.style.top = `${ctx.head}px`;
    stage.style.height = `${H}px`;
    track.style.height = `${H + (N - 1) * STEP + END}px`;
    const boxH = H - BOX_TOP - 24, innerH = boxH - PAD * 2;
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
    const top = cy - ph / 2 + 74, bottom = cy + ph / 2 - 46;   // карточка: 66 над осью строки, 38 под ней
    const pitch = (bottom - top) / (N - 1);
    // на низких экранах пилюля ниже, чтобы между строками оставался воздух (подпись 20 + 8 + пилюля + 16)
    const pillH = Math.round(Math.max(56, Math.min(76, pitch - 44)));
    rows.forEach((x, i) => {
      x.r.style.top = `${top + i * pitch}px`;
      x.cardBox.style.top = `${-(28 + pillH / 2)}px`;
      for (const e of [x.pill, x.base, x.on]) { e.style.height = `${pillH}px`; e.style.borderRadius = `${pillH / 2}px`; }
      const w = Math.max(0, phoneLeft - GAP - (AX + 22));
      x.lineR.style.width = `${w - 2}px`;
      x.arrow.style.left = `${AX + 22 + w - 7}px`;   // кончик на phoneLeft − GAP
    });
    rail.style.top = `${top}px`;
    rail.style.height = `${bottom - top}px`;
      };
  layout();
  addEventListener("resize", layout);
  ctx.cleanups.push(() => removeEventListener("resize", layout));

  // u: 0 — блок встал под шапку; i — экран i в покое; переход i → i+1 занимает почти весь шаг [i+0.12, i+0.95].
  // Иван, 11.12: «добавь плавности». Поэтому: (1) переход растянут на весь шаг и идёт по синусоиде,
  // а не по крутой кубике; (2) рисуем не сам скролл, а сглаженный по времени прогресс (damp с учётом dt):
  // рывок колеса или докатывание доходят до сцены мягко; (3) части шага расходятся во времени —
  // сначала гаснет старый шаг и въезжает экран, потом дорисовывается пунктир и стрелка.
  const uNow = () => (ctx.head - track.getBoundingClientRect().top) / STEP;
  const sine = (t: number) => (1 - Math.cos(Math.PI * clamp(t))) / 2;
  const tr = (u: number, i: number) => sine((u - i - 0.12) / 0.83);
  const sub = (t: number, a: number, b: number) => sine((t - a) / (b - a));

  const draw = (u: number) => {
    let filled = 0;
    for (let i = 0; i < N - 1; i++) filled += tr(u, i);
    fill.style.clipPath = `inset(0 0 ${((1 - filled / (N - 1)) * 100).toFixed(2)}% 0)`;
    for (let i = 0; i < N; i++) {
      const enter = i === 0 ? 1 : tr(u, i - 1);
      const leave = i === N - 1 ? 0 : tr(u, i);
      const a = enter * (1 - leave);
      const L = layers[i];
      // экран не прячем visibility: перерисовка большой картинки в момент появления давала рывок.
      // Ушедший за край экран просто обрезан рамкой телефона
      // 1 → 2 — тот же экран, меняются только активные поля: без выезда, плавной сменой
      if (i === 1) { L.l.style.transform = "none"; L.l.style.opacity = enter.toFixed(3); }
      else if (i === 0) { L.l.style.transform = "none"; L.l.style.opacity = leave > 0.999 ? "0" : "1"; }  // под экраном 2 не выглядывает при переходе 2 → 3
      else L.l.style.transform = `translate3d(${((1 - enter) * 100 - leave * 30).toFixed(3)}%,0,0)`;
      L.dim.style.opacity = String((i === 0 ? 0 : leave * 0.3).toFixed(3));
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

  // сглаживание по времени: половина пути к цели примерно за 140 мс, одинаково на 60 и 120 Гц
  const TAU = 0.2;
  let uS = NaN, rafId = 0, last = 0;
  const loop = (now: number) => {
    rafId = 0;
    const target = uNow();
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (Number.isNaN(uS) || Math.abs(target - uS) > 3) uS = target;   // прыжок (якорь, перезагрузка) — без догонялок
    else uS += (target - uS) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(target - uS) < 0.0005) uS = target;
    draw(uS);
    if (uS !== target) rafId = requestAnimationFrame(loop); else last = 0;
  };
  const paint = () => {
    const r = track.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh() + 200) return;
    if (!rafId) rafId = requestAnimationFrame(loop);
  };
  ctx.onScroll.push(paint);
  ctx.cleanups.push(() => cancelAnimationFrame(rafId));
  draw(uNow());
  // картинки декодируем заранее, чтобы первое появление экрана не дёргалось
  screen.querySelectorAll("img").forEach((im) => (im as HTMLImageElement).decode?.().catch(() => {}));

  // доводка: отпустил колесо посреди перехода — экран докатывается до следующего шага в ту же сторону
  const REST = 0.05;
  ctx.snaps.unshift((y, dir) => {
    const u = uNow();
    const last = N - 1 + REST;
    // чуть не доехали до сцены сверху — доводим до первого шага; дальше до сцены и после неё не держим
    if (dir > 0 && u > -0.35 && u < REST - 0.03) return y + (REST - u) * STEP;
    if (u <= 0.02 || u >= last - 0.01) return null;
    const k = dir > 0 ? Math.ceil(u - REST - 0.02) : Math.floor(u - REST + 0.02);
    const target = clamp(k, 0, N - 1) + REST;
    if (Math.abs(target - u) < 0.03) return null;
    return y + (target - u) * STEP;
  });

  ctx.cleanups.push(() => { track.remove(); card.style.display = ""; label.style.display = ""; void cap; });
}
