/*
 * EazyChange на телефоне и планшете (< 1280, 17.12): те сцены десктопа, которым на узком
 * экране нужна своя раскладка. Правило Ивана: никакая анимация не держит прокрутку,
 * на тач-экранах прокрутка нативная — события не перехватываются: сцены либо идут за
 * положением страницы (sticky-дорожка «Основного потока», отматывается назад сама), либо,
 * дойдя до места, доигрывают сами по времени. Анимируются только transform, opacity, clip-path и цвет текста.
 */

import { BLUE, SCREENS, STATUS_ICONS, TOPS } from "@/lib/eazychange/flowStage";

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
 * «Основной поток» на телефоне и планшете (Иван, 18.12, по видео): как на десктопе — блок встаёт
 * под шапку и стоит, пока прокрутка ведёт по шагам; экран в телефоне сменяется следующим.
 * Слева — вертикальный таймлайн с номерами и стрелками, справа — название шага и телефон.
 * «Липкая сцена»: секция sticky внутри высокой дорожки, прогресс — доля пройденной дорожки.
 * Прокрутку не перехватывает: палец ведёт страницу как обычно, назад сцена отматывается сама.
 */
export function mountTouchFlow(label: HTMLElement, card: HTMLElement, ctx: Ctx) {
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
  const stage = el("div", { position: "sticky", width: "100%", fontFamily: font }, track);
  card.style.display = "none"; label.style.display = "none";
  card.after(track);

  const cap = el("p", { position: "absolute", left: "0", top: "16px", margin: "0", fontSize: capStyle.fontSize, lineHeight: capStyle.lineHeight, textTransform: "uppercase", color: capStyle.color, whiteSpace: "nowrap" }, stage, label.textContent ?? "");
  const box = el("div", { position: "absolute", left: "0", right: "0", background: "#fff", borderRadius: cardRadius, overflow: "hidden" }, stage);

  // таймлайн: номера на линии, между ними — стрелка вниз
  const rail = el("div", { position: "absolute", width: "2px", background: "#e2e8f0", borderRadius: "1px" }, box);
  const fill = el("div", { position: "absolute", inset: "0", background: BLUE, transformOrigin: "50% 0", transform: "scaleY(0)", borderRadius: "1px" }, rail);
  const badges = steps.slice(0, N).map((_, i) => {
    const num = String(i + 1).padStart(2, "0");
    const b = el("div", { position: "absolute", width: "36px", height: "28px", borderRadius: "8px", background: "#fff", boxShadow: "0 0 0 1px #e2e8f0 inset", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "600", color: "#94a3b8" }, box, num);
    const on = el("div", { position: "absolute", inset: "0", borderRadius: "8px", background: BLUE, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", opacity: "0" }, b, num);
    return { b, on };
  });
  const arrows = steps.slice(0, N - 1).map(() => {
    const a = el("div", { position: "absolute", width: "12px", height: "8px", background: "#fff" }, box);
    a.innerHTML = `<svg width="12" height="8" viewBox="0 0 12 8" fill="none" aria-hidden="true" style="display:block"><path d="M1.5 1.5 6 6l4.5-4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    a.style.color = "#cbd5e1";
    return a;
  });

  // название шага: подпись экрана и действие; сменяются, сдвигаясь вверх
  const textBox = el("div", { position: "absolute" }, box);
  const texts = steps.slice(0, N).map((s) => {
    const t = el("div", { position: "absolute", left: "0", right: "0", top: "0", textAlign: "center", opacity: "0" }, textBox);
    el("p", { margin: "0", fontSize: "12px", lineHeight: "16px", color: "#64748b", textTransform: "uppercase", letterSpacing: ".02em" }, t, s.title);
    el("p", { margin: "4px 0 0", fontSize: "16px", lineHeight: "22px", fontWeight: "600", color: "#0f172a" }, t, s.act);
    return t;
  });

  // телефон — тот же, что на десктопе: экран 375 × (44 + 783), рамка 11, масштаб целиком
  const SW = 375, SH = 44 + 783, BZ = 11, PW = SW + BZ * 2, PH = SH + BZ * 2;
  const phone = el("div", { position: "absolute", left: "0", top: "0", width: `${PW}px`, height: `${PH}px`, transformOrigin: "0 0", borderRadius: "62px", background: "linear-gradient(145deg,#2b2f3a,#0b0c10 40%,#1b1d24)", boxShadow: "0 40px 80px -30px rgba(13,18,46,.45), 0 0 0 1.5px #3a3f4b inset" }, box);
  const screen = el("div", { position: "absolute", left: `${BZ}px`, top: `${BZ}px`, width: `${SW}px`, height: `${SH}px`, borderRadius: "51px", overflow: "hidden", background: "#08082a", isolation: "isolate" }, phone);
  const layers = SCREENS.slice(0, N).map((src, i) => {
    const l = el("div", { position: "absolute", inset: "0", willChange: "transform", background: "#fff" }, screen);
    const bar = el("div", { position: "relative", zIndex: "1", height: "44px", background: TOPS[i], display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 28px 0 36px", boxSizing: "border-box", color: "#fff", fontFamily: "-apple-system, 'SF Pro Text', system-ui, sans-serif", fontSize: "15px", fontWeight: "600" }, l);
    bar.innerHTML = `<span>9:41</span>${STATUS_ICONS}`;
    const img = el("img", { display: "block", width: `${SW}px`, height: "783px", marginTop: i < 2 ? "-16px" : "0" }, l) as HTMLImageElement;
    img.src = src; img.alt = steps[i].act; img.decoding = "async";
    const dim = el("div", { position: "absolute", inset: "0", background: "#000", opacity: "0", pointerEvents: "none" }, l);
    return { l, dim };
  });
  el("div", { position: "absolute", left: "50%", top: `${BZ + 11}px`, width: "120px", height: "34px", marginLeft: "-60px", borderRadius: "20px", background: "#000", zIndex: "2" }, phone);

  // ── геометрия ──
  let STEP = 0;
  const layout = () => {
    const H = innerHeight - ctx.head, W = track.offsetWidth;
    const wide = W >= 600;                               // планшет и широкий телефон: больше воздуха
    const PAD = wide ? 32 : 16, CAP = 16 + 16 + 8, BOTTOM = 16;
    STEP = Math.round(innerHeight * 0.6);
    stage.style.top = `${ctx.head}px`;
    stage.style.height = `${H}px`;
    track.style.height = `${H + (N - 1) * STEP + Math.round(innerHeight * 0.25)}px`;
    const boxH = H - CAP - BOTTOM;
    box.style.top = `${CAP}px`; box.style.height = `${boxH}px`;
    const LINE = wide ? 56 : 44;                         // колонка таймлайна
    const areaL = PAD + LINE + (wide ? 24 : 12), areaW = W - areaL - PAD;
    const TEXT = wide ? 52 : 64, GAPT = wide ? 20 : 14;
    const phH = boxH - PAD * 2 - TEXT - GAPT;
    const scale = Math.max(0.3, Math.min(phH / PH, areaW / PW, wide ? 0.9 : 0.8));
    const pw = PW * scale, ph = PH * scale;
    // текст и телефон — одной группой по центру карточки по высоте
    const groupH = TEXT + GAPT + ph, top0 = Math.max(PAD, (boxH - groupH) / 2);
    // на широкой карточке таймлайн стоит рядом с телефоном, вся группа — по центру
    // (у левого края карточки он оказывался далеко от экрана)
    const SIDE = 40, groupL = wide ? Math.max(PAD, (W - (LINE + SIDE + pw)) / 2) : 0;
    const cx = wide ? groupL + LINE + SIDE + pw / 2 : areaL + areaW / 2;
    const tw = wide ? Math.max(pw + 120, 320) : areaW;
    textBox.style.left = `${cx - tw / 2}px`; textBox.style.width = `${tw}px`; textBox.style.top = `${top0}px`;
    phone.style.transform = `translate(${cx - pw / 2}px, ${top0 + TEXT + GAPT}px) scale(${scale})`;
    // номера делят высоту телефона поровну
    const lx = (wide ? groupL : PAD) + LINE / 2;
    const y0 = top0 + TEXT + GAPT + 14, y1 = top0 + TEXT + GAPT + ph - 14;
    const pitch = (y1 - y0) / (N - 1);
    badges.forEach((x, i) => { x.b.style.left = `${lx - 18}px`; x.b.style.top = `${y0 + i * pitch - 14}px`; });
    arrows.forEach((a, i) => { a.style.left = `${lx - 6}px`; a.style.top = `${y0 + (i + 0.5) * pitch - 4}px`; });
    rail.style.left = `${lx - 1}px`; rail.style.top = `${y0}px`; rail.style.height = `${y1 - y0}px`;
  };
  layout();
  const onResize = () => { layout(); paint(); };
  addEventListener("resize", onResize);

  const uNow = () => (ctx.head - track.getBoundingClientRect().top) / STEP;
  const sine = (t: number) => (1 - Math.cos(Math.PI * clamp(t))) / 2;
  const tr = (u: number, i: number) => sine((u - i - 0.15) / 0.75);
  const sub = (t: number, a: number, b: number) => sine((t - a) / (b - a));
  const draw = (u: number) => {
    let filled = 0;
    for (let i = 0; i < N - 1; i++) filled += tr(u, i);
    fill.style.transform = `scaleY(${(filled / (N - 1)).toFixed(4)})`;
    for (let i = 0; i < N; i++) {
      const enter = i === 0 ? 1 : tr(u, i - 1);
      const leave = i === N - 1 ? 0 : tr(u, i);
      const L = layers[i];
      if (i === 1) { L.l.style.transform = "none"; L.l.style.opacity = enter.toFixed(3); }   // 1 → 2: тот же экран, меняются поля
      else if (i === 0) { L.l.style.transform = "none"; L.l.style.opacity = leave > 0.999 ? "0" : "1"; }
      else L.l.style.transform = `translate3d(${((1 - enter) * 100 - leave * 30).toFixed(3)}%,0,0)`;
      L.dim.style.opacity = (i === 0 ? 0 : leave * 0.3).toFixed(3);
      badges[i].on.style.opacity = sub(enter, 0.3, 0.8).toFixed(3);   // пройденные номера остаются синими
      // название: входит снизу, уходит вверх
      const t = texts[i], a = enter * (1 - leave);
      // старое название гаснет в первой половине перехода, новое загорается во второй — не накладываются
      t.style.opacity = (sub(enter, 0.5, 1) * (1 - sub(leave, 0, 0.5))).toFixed(3);
      t.style.transform = `translateY(${((1 - enter) * 14 - leave * 14).toFixed(2)}px)`;
      if (i < N - 1) arrows[i].style.color = tr(u, i) > 0.5 ? BLUE : "#cbd5e1";
    }
  };
  // натив уже плавный; лёгкое сглаживание только против рывков (быстрый взмах пальцем)
  const TAU = 0.1;
  let uS = NaN, rafId = 0, last = 0;
  const loop = (now: number) => {
    rafId = 0;
    const target = uNow();
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (Number.isNaN(uS) || Math.abs(target - uS) > 3) uS = target;
    else uS += (target - uS) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(target - uS) < 0.0005) uS = target;
    draw(uS);
    if (uS !== target) rafId = requestAnimationFrame(loop); else last = 0;
  };
  const paint = () => {
    const r = track.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    if (!rafId) rafId = requestAnimationFrame(loop);
  };
  ctx.onScroll.push(paint);
  draw(uNow());
  screen.querySelectorAll("img").forEach((im) => (im as HTMLImageElement).decode?.().catch(() => {}));
  ctx.cleanups.push(() => {
    cancelAnimationFrame(rafId); removeEventListener("resize", onResize);
    track.remove(); card.style.display = ""; label.style.display = ""; void cap;
    clipped.forEach((e) => { e.style.overflow = ""; });
  });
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
