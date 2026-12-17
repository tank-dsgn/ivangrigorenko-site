"use client";

/*
 * Сценарий страницы Ostral (десктоп от 1280 px).
 * Скролл — головка одного таймлайна, состояние целиком функция прогресса (отматывается назад).
 *
 * 1. Герой на весь экран — видео, не скролл (Иван, 15.12): при входе один раз играет начало
 *    трейлера до вспышки солнца, из вспышки возвращается первый кадр и стоит. Повтор — по наведению.
 * 2. Тёмные полосы «Описание задачи» и «Заключение» въезжают сбоку, круглая деталь крутится.
 * 3. «Экраны» — горизонтальная лента, как lusion.co/projects/ddd_2024 (Иван, 15.12): встаёт на
 *    «Авторизации», прокрутка ведёт экраны вбок, соседи видны по бокам.
 *
 * Отключается при prefers-reduced-motion и на узких экранах: остаётся свёрстанная страница.
 */
import { useEffect } from "react";

const HEAD = 80;
const VIDEO = "/video/ostral-hero.mp4";
const POSTER = "/video/ostral-hero-poster.webp";
const FLASH = "rgb(255, 237, 209)";   // средний цвет последнего кадра ролика (пик вспышки)

export default function OstralStory() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (innerWidth < 1280) return;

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
    if (design) cleanups.push(screens(design));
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
      box.style.height = `calc(100vh - ${HEAD}px)`;
      box.style.paddingBottom = "64px";   // подпись у нижнего края, ниже строки HUD из трейлера
      bg.style.visibility = "hidden";
      // надпись OSTRAL уже есть в кадре трейлера; своя остаётся для поиска и чтения с экрана
      title.style.opacity = "0";

      const video = document.createElement("video");
      video.muted = true; video.playsInline = true; video.preload = "auto"; video.src = VIDEO; video.poster = POSTER;
      video.setAttribute("aria-hidden", "true");
      Object.assign(video.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 40%", pointerEvents: "none" });
      bg.after(video);
      const flash = document.createElement("div");
      Object.assign(flash.style, { position: "absolute", inset: "0", background: FLASH, opacity: "0", pointerEvents: "none" });
      video.after(flash);

      // подпись гаснет, когда она опускает взгляд, и возвращается из вспышки
      const paint = (t: number, dur: number) => {
        const back = out(seg(t, dur + 0.45, dur + 1.15));
        if (sub) {
          sub.style.opacity = String(Math.max(1 - seg(t, 2.1, 2.6), t > dur ? back : 0));
          sub.style.translate = t > dur ? `0 ${(1 - back) * 14}px` : "";
        }
        flash.style.opacity = t <= dur ? "0" : String(1 - out(seg(t, dur, dur + 1.1)));
      };
      const reset = () => { flash.style.opacity = "0"; if (sub) { sub.style.opacity = ""; sub.style.translate = ""; } };

      let run = 0, loop = 0, playing = false;
      const play = () => {
        if (playing) return;
        const id = ++run;
        playing = true;
        video.currentTime = 0;
        let endedAt = 0;
        const frame = (now: number) => {
          if (id !== run) return;
          const dur = video.duration || 5.125;
          let t: number;
          if (!video.ended) t = video.currentTime;
          else {
            // пик вспышки: под светом ставим первый кадр — из света выходит исходная картинка
            if (!endedAt) { endedAt = now; video.currentTime = 0; }
            t = dur + (now - endedAt) / 1000;
          }
          paint(t, dur);
          if (t < dur + 1.3) loop = requestAnimationFrame(frame);
          else { reset(); playing = false; }
        };
        video.play().then(() => { if (id === run) loop = requestAnimationFrame(frame); }).catch(() => { reset(); playing = false; });
      };

      // старт после перехода от карточки (пока он идёт, у <html> класс card-dive)
      const root = document.documentElement;
      let startTimer = 0;
      const kick = () => { clearTimeout(startTimer); startTimer = window.setTimeout(play, 250); };
      let mo: MutationObserver | null = null;
      if (root.classList.contains("card-dive")) {
        mo = new MutationObserver(() => { if (!root.classList.contains("card-dive")) { mo?.disconnect(); mo = null; kick(); } });
        mo.observe(root, { attributes: true, attributeFilter: ["class"] });
      } else kick();

      // повтор — только по наведению на героя, и только когда ролик уже стоит
      const onEnter = () => play();
      sec.addEventListener("mouseenter", onEnter);

      return () => {
        run++; cancelAnimationFrame(loop); clearTimeout(startTimer); mo?.disconnect();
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
      const fit = () => {
        if (!bg) return;
        const W = bg.offsetWidth, H = bg.offsetHeight, L = bg.offsetLeft, T = bg.offsetTop, R = FR * W;
        cx = L + FX * W; cy = T + FY * H;
        Object.assign(disk.style, {
          left: `${cx - R}px`, top: `${cy - R}px`, width: `${2 * R}px`, height: `${2 * R}px`,
          backgroundSize: `${W}px ${H}px, ${W}px ${H}px`, backgroundPosition: `${-(cx - R - L)}px ${-(cy - R - T)}px`,
        });
      };
      fit();
      const ro = new ResizeObserver(fit); if (bg) ro.observe(bg);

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
      return () => { cancelAnimationFrame(loop); ro.disconnect(); disk.remove(); sec.style.translate = ""; sec.style.willChange = ""; };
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
      const items: { label: string; url: string }[] = [];
      for (const b of rest) for (const p of b.querySelectorAll<HTMLElement>("p, h1, h2, h3")) {
        const pic = p.nextElementSibling as HTMLElement | null;
        const src = pic && [pic, ...pic.querySelectorAll<HTMLElement>("*")].map((e) => e.style.backgroundImage).find((u) => u && u.includes("url("));
        if (src) items.push({ label: p.textContent || "", url: src });
      }
      if (items.length < 2) return () => {};
      rest.forEach((b) => { b.style.display = "none"; });
      // sticky не работает внутри overflow: hidden
      const prevOv = wrap.style.overflow; wrap.style.overflow = "visible";
      // Иван, 15.12: текст оторван от экранов — отступ под текстом 80 → 24, над подписью 56 → 32
      const GAP_TOP = 32;
      const prevPad = intro.style.paddingBottom; intro.style.paddingBottom = "24px";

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
        Object.assign(fig.style, { margin: "0", flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", transformOrigin: "50% 40%", willChange: "transform" });
        const cap = document.createElement("figcaption");
        Object.assign(cap.style, { fontSize: "14px", lineHeight: "20px", textTransform: "uppercase", letterSpacing: ".02em", color: "#64748b", textAlign: "center", whiteSpace: "nowrap" });
        cap.appendChild(document.createTextNode(it.label));
        const frame = document.createElement("div");
        Object.assign(frame.style, { position: "relative", width: "100%", borderRadius: "12px", overflow: "hidden", boxShadow: "0 0 0 1px #cdd0f6, 0 30px 60px -30px rgba(13,18,46,.28)", background: "#fff" });
        const pic = document.createElement("div");
        Object.assign(pic.style, { position: "absolute", inset: "0", backgroundImage: it.url, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" });
        frame.appendChild(pic);
        fig.append(cap, frame);
        track.appendChild(fig);
        return { fig, frame, cap };
      });

      // карточка ~62 % ширины окна: по бокам видно соседей, экран целиком влезает по высоте
      let itemW = 0, gap = 0, travel = 0;
      const layout = () => {
        const H = vh() - HEAD;
        const frameH = Math.min(H - GAP_TOP - 56 - 40, (innerWidth * 0.62) * 1024 / 1440);
        itemW = Math.round(frameH * 1440 / 1024);
        gap = Math.round(Math.max(48, innerWidth * 0.04));
        travel = (items.length - 1) * (itemW + gap);
        pin.style.height = `${H}px`;
        stage.style.height = `${H + travel}px`;
        track.style.gap = `${gap}px`;
        track.style.paddingLeft = `${(innerWidth - itemW) / 2}px`;
        els.forEach(({ fig, frame }) => { fig.style.width = `${itemW}px`; frame.style.height = `${frameH}px`; });
      };
      layout();
      addEventListener("resize", layout);

      let x = 0, vel = 0, lastT = performance.now(), lastX = 0, loop = 0;
      const render = () => {
        const p = clamp((HEAD - stage.getBoundingClientRect().top) / Math.max(1, travel));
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
          const grow = 0.8 + 0.2 * g;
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
  }, []);

  return null;
}
