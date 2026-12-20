/*
 * «Основной поток», шаги (Иван, 19.12): «полумер не может быть» — один скролл ведёт ровно на один
 * шаг, и переход доигрывает сам до конца, вниз и вверх, на телефоне, планшете и десктопе.
 *
 * Картинка не привязана к доле прокрутки: прокрутка только выбирает шаг (целое число), а сам переход
 * идёт по времени. Поэтому застрять посередине нельзя, где бы страница ни остановилась.
 *
 * Сцена стоит (sticky), и место внутри её дорожки глазу не видно. Этим и пользуемся:
 *  - палец: прокрутка нативная, ничего не перехватывается. Сдвинул на TRIGGER px — шаг; сколько бы
 *    инерция ни проехала, шаг один, а когда страница встала, место незаметно ставится на этот шаг.
 *    Взмах, который унёс страницу за блок, не держим — она уезжает дальше;
 *  - колесо и тачпад (Lenis): пока сцена стоит, движение колеса — это команда «следующий» или
 *    «предыдущий». Хвост того же жеста (инерция тачпада) гасится. Крутят без остановки — шаги идут
 *    один за другим, а после последнего страница едет дальше;
 *  - клавиши и полоса прокрутки — как палец.
 */
import { glideTo, jumpTo, scrollTarget } from "@/components/SmoothScroll";

const DUR = 0.75;          // один переход, с
const TRIGGER = 24;        // палец: столько px — уже шаг
const MIN_HOLD = 450;      // колесо: раньше этого следующий шаг не начнётся, мс
const MAX_HOLD = 1100;     // колесо крутят непрерывно: столько держится шаг, мс
const IDLE = 140;          // столько без прокрутки — страница встала, мс

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Opts = {
  track: HTMLElement;
  count: number;
  pin: () => number;       // на какой высоте окна стоит сцена
  step: () => number;      // запас прокрутки на один шаг, px
  tail: () => number;      // запас после последнего шага, px
  draw: (u: number) => void;
  dur?: number;            // длина перехода, с
  /** сцена из двух состояний играет сразу, как только страница до неё доехала: тем же скроллом, без
   *  отдельного «следующего» (Иван, 19.12). Вниз — к последнему состоянию, вверх — к первому */
  auto?: boolean;
  onScroll: (() => void)[];
  cleanups: (() => void)[];
};
type Wheel = { deltaX: number; deltaY: number; event: WheelEvent | TouchEvent };

export type FlowSteps = {
  /** false — шаг колеса погашен; deltaY может быть укорочен, чтобы страница встала ровно на блок */
  wheel: (d: Wheel) => boolean;
  /** место первого шага на странице */
  first: () => number;
  /** размеры поменялись — вернуть страницу на место текущего шага */
  refit: () => void;
};

export function flowSteps({ track, count, pin, step, tail, draw, dur = DUR, auto = false, onScroll, cleanups }: Opts): FlowSteps {
  const LAST = count - 1;
  const first = () => Math.round(track.getBoundingClientRect().top + scrollY - pin());
  const rest = (k: number) => first() + k * step();
  const u = () => (scrollY - first()) / step();
  const uEnd = () => LAST + tail() / step();

  // ── картинка: идёт к выбранному шагу по времени ──
  let cur = clamp(Math.round(u()), 0, LAST), shown = cur, raf = 0, last = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const gap = cur - shown, move = (dt / dur) * Math.max(1, Math.abs(gap));   // отстала на два шага — идёт вдвое быстрее
    shown = Math.abs(gap) <= move ? cur : shown + Math.sign(gap) * move;
    draw(shown);
    if (shown !== cur) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; }
  };
  const go = (k: number, now = false) => {
    cur = clamp(k, 0, LAST);
    if (now && shown !== cur) { shown = cur; draw(shown); }
    if (shown !== cur && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  };
  draw(shown);

  // ── палец, клавиши, полоса прокрутки ──
  // from — откуда начался жест; inside — сцена уже стояла; base — с какого шага
  type Gesture = { kind: "touch" | "other" | "wheel"; from: number; inside: boolean; base: number };
  let g: Gesture | null = null, down = false, idle = 0, run = 0, prevY = scrollY, quiet = false;
  const begin = (kind: Gesture["kind"], from: number) => {
    const at = (from - first()) / step();
    g = { kind, from, inside: at >= -0.01 && at <= uEnd() + 0.01, base: cur };
  };
  const settle = () => {
    if (down) return;
    g = null;
    const at = u();
    if ((auto ? at < 0 : at <= 0) || at >= uEnd() || (cur === LAST && at >= LAST)) return;
    const y = rest(cur);
    if (Math.abs(y - scrollY) < 2) return;
    quiet = true; jumpTo(y); prevY = scrollY;             // сцена стоит — сдвиг не виден
  };
  const arm = () => { clearTimeout(idle); idle = window.setTimeout(settle, IDLE); };
  const onTouch = (e: TouchEvent) => {
    down = e.touches.length > 0;
    if (e.type === "touchstart" && e.touches.length === 1) {
      // коснулись, пока страница ещё катилась по запасу: переход доигран — сразу ставим на место шага,
      // иначе новый свайп ушёл бы в запас впустую
      const at = u();
      if (shown === cur && at > 0 && at < uEnd() && !(cur === LAST && at >= LAST) && Math.abs(rest(cur) - scrollY) > 2) {
        quiet = true; jumpTo(rest(cur)); prevY = scrollY;
      }
      begin("touch", scrollY);
    }
    if (!down) arm();
  };
  addEventListener("touchstart", onTouch, { passive: true });
  addEventListener("touchend", onTouch, { passive: true });
  addEventListener("touchcancel", onTouch, { passive: true });

  onScroll.push(() => {
    const y = scrollY, dy = y - prevY, from = prevY; prevY = y;
    if (quiet) { quiet = false; if (Math.abs(y - rest(cur)) < 2) return; }
    if (!dy) return;
    const at = u();
    if (auto) {
      run = Math.sign(dy) === Math.sign(run) ? run + dy : dy;
      if (!g) begin("other", from);
      // колесо подъезжает к месту с замедлением — играть начинаем чуть раньше полной остановки;
      // палец — только когда сцена уже стоит
      const near = g!.kind === "touch" ? 0 : innerHeight * 0.06, px = at * step(), over = px - uEnd() * step();
      const moved = Math.abs(run) >= (g!.kind === "wheel" ? 1 : TRIGGER);
      if (px < -innerHeight * 0.5) go(0, px < -innerHeight);
      else if (over > innerHeight * 0.5) go(LAST, over > innerHeight * 1.5);
      else if (moved && px > -near - 0.5 && over < near + 0.5) go(dy > 0 ? LAST : 0);
      arm();
      return;
    }
    // блок ещё ниже или уже выше — крайние шаги. Колесо могло уже выбрать следующий шаг, пока
    // страница доезжает до блока, — тогда смотрим, куда она едет, а не где сейчас
    const to = g?.kind === "wheel" ? (scrollTarget() - first()) / step() : at;
    if (at <= 0 && to <= 0) go(0, at < -2);
    else if (at >= uEnd() && to >= uEnd()) go(LAST, at > uEnd() + 2);
    if (!g) {
      // страницу поставили сразу на место внутри блока (обновили страницу) — показываем этот шаг
      if (Math.abs(dy) > step() * 1.5 && at > 0 && at < uEnd()) { go(Math.round(at), true); arm(); return; }
      begin("other", from);
    }
    if (g!.kind !== "wheel" && at > 0 && at < uEnd()) {
      if (g!.inside) {
        const d = y - g!.from, on = cur !== g!.base ? TRIGGER / 3 : TRIGGER;
        go(g!.base + (Math.abs(d) > on ? Math.sign(d) : 0));
      } else go(g!.from < first() ? 0 : LAST);            // въехали в блок — он встаёт на крайнем шаге
    }
    arm();
  });

  // ── колесо и тачпад ──
  let evt = 0, size = 0, peak = 0, dir = 0, hold = false, since = -1e9;
  const keep = (now: number) => { hold = true; since = now; peak = 0; };
  let want = -1;                                          // auto: к какому состоянию едем
  const arrive = (y: number, k: number, now: number) => { want = k; keep(now); glideTo(y, 0.5); };
  const wheel = (d: Wheel) => {
    if (d.event.type !== "wheel" || (d.event as WheelEvent).ctrlKey || !d.deltaY || Math.abs(d.deltaX) > Math.abs(d.deltaY)) return true;
    const now = d.event.timeStamp, gap = now - evt,   // время самого события: занятый поток не выглядит паузой
       a = Math.abs(d.deltaY), s = Math.sign(d.deltaY);
    // новое движение: сменили направление, была пауза или толкнули сильнее (инерция только затихает, поэтому и долгая инерция — не «крутят дальше»)
    const push = gap > 120 || a > size * 2 + 4, held = now - since;
    // auto: новый скролл действует, как только сцена доиграла (1,8 с — страховка)
    const ready = auto ? (cur === want && shown === cur) || held > 1800 : held > MIN_HOLD;
    const fresh = s !== dir || (ready && push) || (ready && held > MAX_HOLD && a >= peak * 0.6);
    peak = Math.max(peak, a);
    size = gap > 120 ? a : size * 0.7 + a * 0.3; evt = now; dir = s;
    if (!g || g.kind !== "wheel") begin("wheel", scrollY);
    arm();
    const y = scrollTarget(), top = first(), end = top + LAST * step(), edge = end + tail();   // end…edge — запас, сцена в нём ещё стоит
    if (y < top - 2 || y > edge + 2 || (s > 0 && y > end + 2)) {
      hold = false;
      if (auto) {
        // до места осталось меньше трети экрана — этот же скролл довозит до него и запускает сцену
        const reach = innerHeight * 0.3;
        if (s > 0 && y < top && y + d.deltaY >= top - reach) { arrive(top, LAST, now); return false; }
        if (s < 0 && y > edge && y + d.deltaY <= edge + reach) { arrive(edge, 0, now); return false; }
        return true;
      }
      // доехали до блока — встаём ровно на него
      if (s > 0 && y < top && y + d.deltaY >= top - 2) { d.deltaY = top - y; go(0); keep(now + 300); }
      else if (s < 0 && y > edge && y + d.deltaY <= edge + 2) { d.deltaY = edge - y; go(LAST); keep(now + 300); }
      return true;
    }
    if (hold && !fresh) return false;
    hold = false;
    // крайний шаг — страница едет дальше; запас проскакиваем, иначе первый щелчок ушёл бы впустую
    if (s > 0 && cur === LAST) { jumpTo(edge); return true; }
    if (s < 0 && cur === 0) { if (y > top + 2) jumpTo(top); return true; }
    go(cur + s); want = cur; keep(now);
    glideTo(rest(cur), 0.4);
    return false;
  };

  cleanups.push(() => {
    cancelAnimationFrame(raf); clearTimeout(idle);
    removeEventListener("touchstart", onTouch); removeEventListener("touchend", onTouch); removeEventListener("touchcancel", onTouch);
  });
  arm();
  return { wheel, first, refit: () => { draw(shown); arm(); } };
}

/**
 * Сцена из двух состояний, которая стоит на месте, пока не доиграет («Финальные экраны», Иван, 19.12:
 * «отыгрывает анимация, и тогда только мы проскролливаем»). Прилипает весь блок box вместе с тем, что
 * ниже сцены, поэтому на экране ничего не сдвигается, пока прокрутка идёт внутри запаса.
 */
export function pinScene({ box, pin, draw, dur, onScroll, cleanups }: { box: HTMLElement; pin: () => number; dur: number } & Pick<Opts, "draw" | "onScroll" | "cleanups">): FlowSteps {
  const mark = document.createElement("div"), room = document.createElement("div");
  mark.style.cssText = room.style.cssText = "flex:none;height:0";
  // Прилипание кончается вместе с родителем, поэтому запас должен быть в нём последним. Если после box
  // идут ещё секции, сцена стояла бы до их конца и «Заключение» ложилось поверх последних экранов
  // (Иван, 19.12) — тогда у сцены свой родитель
  const own = box.nextElementSibling ? document.createElement("div") : null;
  if (own) { own.style.cssText = "display:flex;flex-direction:column;flex:none;align-self:stretch;width:100%"; box.before(own); own.append(box); }
  box.before(mark); box.after(room);
  const old = { position: box.style.position, top: box.style.top };
  let STEP = 0;
  const layout = () => {
    // палец не перехватываем, поэтому запас большой: и резкий взмах не увозит страницу, пока сцена играет
    STEP = Math.round(navigator.maxTouchPoints > 0 ? Math.max(1600, innerHeight * 1.6) : innerHeight * 0.9);
    box.style.position = "sticky"; box.style.top = `${pin()}px`;
    room.style.height = `${STEP}px`;
  };
  layout();
  const player = flowSteps({ track: mark, count: 2, pin, step: () => STEP, tail: () => 0, draw, dur, auto: true, onScroll, cleanups });
  const refit = () => { layout(); player.refit(); };
  addEventListener("resize", refit);
  cleanups.push(() => { removeEventListener("resize", refit); mark.remove(); room.remove(); Object.assign(box.style, old);
    if (own) { own.before(box); own.remove(); } });
  return { ...player, refit };
}
