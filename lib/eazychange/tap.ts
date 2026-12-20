/*
 * «Основной поток», шаг 2 «Создание обмена» (Иван, 20.12): один тап «пальцем» по полю кошелька,
 * чтобы привлечь внимание к выделенному полю. Играет один раз, когда экран встал; ушли с шага и
 * вернулись — ещё раз. Общий для телефона, планшета и десктопа: координаты внутри экрана 375 px.
 */

const BLUE = "#0052fe";
// поле на картинке step2.webp: 15…360 по x, 583…631 по y; картинка стоит под статус-баром 44 и поднята на 16
const FIELD = { x: 15, y: 583 + 44 - 16, w: 345, h: 48, r: 8 };
const FINGER = 52, AT = 222;                             // палец — на пустом месте поля, между адресом и иконками
const DUR = 1000, DELAY = 200, PRESS = 0.36;             // PRESS — момент касания, доля от DUR

/** layer — экран шага. Возвращает функцию: сообщать ей u (номер шага, дробный внутри перехода) */
export function walletTap(layer: HTMLElement, step: number, cleanups: (() => void)[]) {
  const mk = (style: Partial<CSSStyleDeclaration>, parent: HTMLElement) => {
    const e = document.createElement("div");
    Object.assign(e.style, { position: "absolute", pointerEvents: "none", opacity: "0" }, style);
    parent.appendChild(e);
    return e;
  };
  const field = mk({ left: `${FIELD.x}px`, top: `${FIELD.y}px`, width: `${FIELD.w}px`, height: `${FIELD.h}px`, borderRadius: `${FIELD.r}px`, opacity: "1" }, layer);
  field.setAttribute("aria-hidden", "true");
  field.dataset.walletTap = "";
  const halo = mk({ inset: "0", borderRadius: "inherit", boxShadow: `0 0 0 6px rgba(0,82,254,.28)` }, field);
  const clip = mk({ inset: "0", borderRadius: "inherit", overflow: "hidden", opacity: "1" }, field);
  const round = (d: number): Partial<CSSStyleDeclaration> => ({ left: `${AT - d / 2}px`, top: `${(FIELD.h - d) / 2}px`, width: `${d}px`, height: `${d}px`, borderRadius: "50%" });
  const wave = mk({ ...round(FINGER), background: "rgba(0,82,254,.22)" }, clip);
  const finger = mk({ ...round(FINGER), boxSizing: "border-box", background: "rgba(0,82,254,.26)", border: `2px solid ${BLUE}` }, field);

  let anims: Animation[] = [], played = false;
  const stop = () => { anims.forEach((a) => a.cancel()); anims = []; };
  const play = () => {
    stop();
    const o = { duration: DUR, delay: DELAY, easing: "linear" };
    anims = [
      // палец опускается, прижимается, отпускает
      finger.animate([
        { opacity: 0, scale: 1.5, easing: "ease-out" },
        { opacity: 1, scale: 1, offset: 0.24, easing: "ease-in-out" },
        { opacity: 1, scale: 0.74, offset: PRESS, easing: "ease-out" },
        { opacity: 1, scale: 0.96, offset: 0.56, easing: "ease-out" },
        { opacity: 0, scale: 1.15, offset: 0.82 },
        { opacity: 0, scale: 1.15 },
      ], o),
      // от касания по полю расходится волна, рамка поля коротко светится
      wave.animate([
        { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 0.5, offset: PRESS, easing: "cubic-bezier(.2,.6,.3,1)" }, { opacity: 0, scale: 9 },
      ], o),
      halo.animate([
        { opacity: 0, scale: "0.99 0.94" }, { opacity: 0, scale: "0.99 0.94", offset: PRESS, easing: "ease-out" },
        { opacity: 1, scale: 1, offset: 0.54, easing: "ease-in-out" }, { opacity: 0, scale: 1 },
      ], o),
    ];
  };
  cleanups.push(() => { stop(); field.remove(); });
  return (u: number) => {
    const d = Math.abs(u - step);
    if (d < 0.001) { if (!played) { played = true; play(); } }
    else if (d > 0.3 && played) { played = false; stop(); }   // экран уже уходит — к возвращению готовы заново
  };
}
