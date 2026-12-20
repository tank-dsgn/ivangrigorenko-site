/*
 * «Основной поток», шаг 2 «Создание обмена» (Иван, 20.12): тап «пальцем» по полю кошелька. Играет
 * вместе с появлением экрана, и поле становится активным ровно от касания: до него на месте поля
 * лежит неактивное — вырезка из экрана 1, на картинках поле стоит в одном и том же месте.
 * «Палец» — только синяя обводка, без заливки. Вернулись на шаг — тап играет снова.
 * Общий для телефона, планшета и десктопа: координаты внутри экрана 375 px.
 */

const BLUE = "#0052fe";
// поле на картинках: 15…360 по x, 583…631 по y, запас 1 px; картинка под статус-баром 44 и поднята на 16
const IMG = { w: 375, h: 783, top: 44 - 16 };
const FIELD = { x: 14, y: 582, w: 347, h: 50 };
const FINGER = 44, AT = 223;                             // палец — на пустом месте, между адресом и иконками
const DUR = 800, PRESS = 0.4;                            // PRESS — момент касания, доля от DUR

/** layer — экран шага, idle/active — картинки до и после касания. Возвращает функцию от u (номер шага, дробный внутри перехода) */
export function walletTap(layer: HTMLElement, step: number, idle: string, active: string, cleanups: (() => void)[]) {
  const mk = (style: Partial<CSSStyleDeclaration>, parent?: HTMLElement) => {
    const e = document.createElement("div");
    Object.assign(e.style, { position: "absolute", pointerEvents: "none" }, style);
    e.setAttribute("aria-hidden", "true");
    parent?.appendChild(e);
    return e;
  };
  const place: Partial<CSSStyleDeclaration> = { left: `${FIELD.x}px`, top: `${FIELD.y + IMG.top}px`, width: `${FIELD.w}px`, height: `${FIELD.h}px` };
  const crop = (src: string): Partial<CSSStyleDeclaration> => ({ backgroundImage: `url("${src}")`, backgroundSize: `${IMG.w}px ${IMG.h}px`, backgroundPosition: `${-FIELD.x}px ${-FIELD.y}px` });
  const cover = mk({ ...place, ...crop(idle) }, layer);  // неактивное поле поверх экрана 2
  // активное поле и палец — над слоем, а не в нём: слой ещё проявляется, а они видны сразу в полную силу
  const field = mk(place);
  field.dataset.walletTap = "";
  layer.after(field);
  const on = mk({ inset: "0", opacity: "0", ...crop(active) }, field);
  const finger = mk({ left: `${AT - FINGER / 2}px`, top: `${(FIELD.h - FINGER) / 2}px`, width: `${FINGER}px`, height: `${FINGER}px`, borderRadius: "50%", boxSizing: "border-box", border: `2.5px solid ${BLUE}`, opacity: "0" }, field);

  let anims: Animation[] = [], armed = true;
  const stop = () => { anims.forEach((a) => a.cancel()); anims = []; };
  const play = () => {
    stop();
    armed = false;
    const o: KeyframeAnimationOptions = { duration: DUR, easing: "linear" };
    anims = [
      finger.animate([
        { opacity: 0, scale: 1.5, easing: "ease-out" },
        { opacity: 1, scale: 1.1, offset: 0.2, easing: "ease-in" },
        { opacity: 1, scale: 0.76, offset: PRESS, easing: "ease-out" },
        { opacity: 1, scale: 1, offset: 0.6, easing: "ease-out" },
        { opacity: 0, scale: 1.4 },
      ], o),
      on.animate([{ opacity: 0 }, { opacity: 0, offset: PRESS }, { opacity: 1, offset: PRESS + 0.1 }, { opacity: 1 }], o),
    ];
    // дальше активное поле показывает сам экран 2
    anims[1].onfinish = () => { cover.style.opacity = "0"; };
  };
  const arm = () => { stop(); armed = true; cover.style.opacity = "1"; };
  cleanups.push(() => { stop(); cover.remove(); field.remove(); });

  let last = NaN;
  return (u: number) => {
    const prev = last, d = u - step;
    last = u;
    if (d <= -0.98 || d >= 0.98) { if (!armed) arm(); return; }   // на соседнем шаге поле закрыто или гаснет — готовим заново
    if (!armed) return;
    if (d > 0.15) return;                                // назад с экрана 3: ждём, пока он съедет
    if (d > -0.15 || u > prev) play();                   // вперёд — с первого кадра появления экрана
  };
}
