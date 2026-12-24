/**
 * The icon set coming to life, from the VV card trailer (scene 4, `drawSphere`): the
 * picture of the icons starts wrapped over a bulge and slightly enlarged, then flattens
 * out while a front of light spreads from the centre — a lilac ring on the front and a
 * white flash in the middle at the start. Ends exactly on the still picture.
 *
 * `paint(t)` draws the frame t seconds in; it is done by `END`.
 */
const cl = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const END = 1.4;

/** cv covers the box w×h (css px); the picture is drawn at `pic` (its box inside, css px) */
/** The dark set is made in advance, not in the first frame of the move, and drawn from a bitmap: the
 *  scene stuttered on an iPhone (Ivan, 23.12) and in Safari on desktop (24.12: 85 ms a frame, 170 on retina).
 *  lite (phone, tablet): also a coarser mesh, and the set at the size it is drawn */
export function makeIconSphere(cv: HTMLCanvasElement, im: HTMLImageElement, lite = false) {
  const c = cv.getContext("2d")!;
  const off = document.createElement("canvas");
  const o = off.getContext("2d")!;
  let k = 1, w = 1, h = 1, pic = { x: 0, y: 0, w: 1, h: 1 }, box = pic;
  /** box: the frame of the set (the dark ground on the canvas stays inside it; outside, the page's own ground spreads) */
  function size(cw: number, ch: number, p: typeof pic, b?: typeof pic) {
    k = Math.min(devicePixelRatio || 1, 2); w = cw; h = ch; pic = p; box = b ?? p;
    cv.width = off.width = Math.round(cw * k); cv.height = off.height = Math.round(ch * k);
    warm();
  }
  /** dark: the same unfolding, in the dark theme — the set comes out of the dome in light lines on
   *  violet, the violet ground spreads with the same front out to `reach` px (CSS) from the centre */
  // мягкий спад без видимой границы: много точек по плавной кривой вместо двух (Иван, 12.12)
  const fade = (g: CanvasGradient, rgb: string, a = 1) => { for (let i = 0; i <= 12; i++) { const u = i / 12, e = u * u * (3 - 2 * u); g.addColorStop(u, `rgba(${rgb},${(a * (1 - e)).toFixed(4)})`); } };
  function paint(T: number, opt?: { reach?: number; feather?: number; dark?: boolean; ground?: boolean }) {
    const dk = opt?.dark ? opt : undefined, FE = opt?.feather ?? 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    if (!im.complete || !im.naturalWidth || !cv.width || !cv.height) return;   // скрытая секция (смена брейкпоинта) — нечего рисовать
    if (dk && !dark) dark = makeDark();
    const src = dk ? dark! : im;
    const t = Math.max(0, T), S = pic.w / 1108;          // the trailer drew the set 1108 px wide
    const W = pic.w, H = pic.h, cx = pic.x + W / 2, cy = pic.y + H / 2;
    const kr = eOut(cl((t - 0.05) / 0.95)), rv = kr * (opt?.reach ?? 1050 * S), FEA = 140 * S, zoom = lerp(1.12, 1, kr);
    if (dk && kr > 0 && opt?.ground !== false) {   // the violet ground under the front covers the light set
      c.save(); c.setTransform(k, 0, 0, k, 0, 0);
      const gg = c.createRadialGradient(cx, cy, Math.max(0, rv - FE), cx, cy, Math.max(1, rv));   // мягкий край
      fade(gg, "31,14,63");
      c.fillStyle = gg; c.beginPath(); c.rect(box.x - 3, box.y - 3, box.w + 6, box.h + 6); c.fill(); c.restore();   // с запасом: дробный край рамки давал светлую линию снизу
    }
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, off.width, off.height); o.setTransform(k, 0, 0, k, 0, 0);
    o.globalCompositeOperation = "source-over"; o.imageSmoothingQuality = "high";
    o.save(); o.beginPath(); o.rect(box.x, box.y, box.w, box.h); o.clip();   // сам набор — в своей рамке, свечение — по всей секции
    const iw = dk ? dark!.width : im.naturalWidth, ih = dk ? dark!.height : im.naturalHeight;
    // from a bulge to flat: at first the picture is stretched over a dome, then it straightens out
    const bl = 0.85 * (1 - ease(cl((t - 0.05) / 1.15)));
    if (bl < 0.004) o.drawImage(src, cx - (W / 2) * zoom, cy - (H / 2) * zoom, W * zoom, H * zoom);
    else {
      const N = lite ? 36 : 72, M = lite ? 24 : 48, LAM = Math.PI * 0.5, PHI = (LAM * 1212) / 1788, Rs = ((W * 0.5) / Math.sin(LAM)) * zoom, Pp: number[][][] = [];
      for (let j = 0; j <= M; j++) {
        const v = (j / M) * 2 - 1, row: number[][] = [];
        for (let i = 0; i <= N; i++) {
          const u = (i / N) * 2 - 1, lam = u * LAM, phi = v * PHI;
          row.push([lerp(cx + (u * W) / 2 * zoom, cx + Rs * Math.cos(phi) * Math.sin(lam), bl), lerp(cy + (v * H) / 2 * zoom, cy + Rs * Math.sin(phi), bl), Math.cos(phi) * Math.cos(lam)]);
        }
        Pp.push(row);
      }
      const sw = iw / N, shh = ih / M;
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
        const A = Pp[j][i], B = Pp[j][i + 1], D = Pp[j + 1][i], E = Pp[j + 1][i + 1];
        const x0 = Math.min(A[0], D[0]), x1 = Math.max(B[0], E[0]), y0 = Math.min(A[1], B[1]), y1 = Math.max(D[1], E[1]);
        if (x1 - x0 < 0.3 || y1 - y0 < 0.3) continue;
        o.globalAlpha = lerp(1, Math.pow(cl((A[2] + E[2]) / 2), 0.6), bl);
        o.drawImage(src, i * sw, j * shh, sw, shh, x0 - 0.3, y0 - 0.3, x1 - x0 + 0.6, y1 - y0 + 0.6);
      }
      o.globalAlpha = 1;
    }
    o.restore();
    if (dk) {   // the dark set fades out towards its edges, as at the end of the trailer's icon scene
      o.globalCompositeOperation = "destination-in";
      o.save(); o.translate(cx, cy); o.scale(1, (H * 0.78) / (W * 0.6));
      const ge = o.createRadialGradient(0, 0, 0, 0, 0, W * 0.6 * 1.05);
      ge.addColorStop(0, "rgba(0,0,0,1)"); ge.addColorStop(0.45, "rgba(0,0,0,1)"); ge.addColorStop(1, "rgba(0,0,0,0)");
      o.fillStyle = ge; o.fillRect(-W, -W, 2 * W, 2 * W); o.restore();
      o.globalCompositeOperation = "source-over";
    }
    // the front of light: only what it has reached is shown
    if (kr < 1) {
      o.globalCompositeOperation = "destination-in";
      const g2 = o.createRadialGradient(cx, cy, Math.max(0, rv - FEA), cx, cy, Math.max(1, rv));
      fade(g2, "0,0,0");
      o.fillStyle = g2; o.fillRect(0, 0, w, h);
      o.globalCompositeOperation = "source-over";
    }
    c.drawImage(off, 0, 0);
    if (kr > 0 && kr < 1) {
      const ringA = (1 - sm(0.55, 1, kr)) * (dk ? 0.3 : 0.7), core = 1 - sm(0, 0.35, kr);
      c.save(); c.setTransform(k, 0, 0, k, 0, 0);
      const g = c.createRadialGradient(cx, cy, Math.max(0, rv - Math.max(170 * S, FE) - 60), cx, cy, rv + (dk ? 20 : 60) * S);
      g.addColorStop(0, "rgba(196,181,253,0)"); g.addColorStop(0.62, `rgba(167,139,250,${0.22 * ringA})`); g.addColorStop(0.8, `rgba(221,214,254,${0.5 * ringA})`); g.addColorStop(1, "rgba(221,214,254,0)");
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      if (core > 0) {
        const g3 = c.createRadialGradient(cx, cy, 0, cx, cy, 260 * S);
        g3.addColorStop(0, `rgba(255,255,255,${(dk ? 0.6 : 0.95) * core})`); g3.addColorStop(0.35, `rgba(196,181,253,${(dk ? 0.4 : 0.55) * core})`); g3.addColorStop(1, "rgba(196,181,253,0)");
        c.fillStyle = g3; c.fillRect(0, 0, w, h);
      }
      c.restore();
    }
  }
  // the dark theme of the set, as in the trailer's last scene: light lines on the violet of the poster
  let dark: HTMLCanvasElement | ImageBitmap | null = null, warmW = 0;
  function warm() {
    const need = lite ? Math.round(pic.w * k) : im.naturalWidth;   // desktop: the full picture, once
    if (!im.naturalWidth || need < 2 || need === warmW) return;
    warmW = need;
    const cnv = makeDark(); dark = cnv;
    // a bitmap is drawn by the GPU; the canvas above is read back by the CPU and slow to draw from
    if (typeof createImageBitmap === "function") createImageBitmap(cnv).then((b) => { if (dark === cnv) dark = b; }).catch(() => {});
  }
  function makeDark() {
    const q0 = lite ? Math.min(1, (pic.w * k * 1.12) / im.naturalWidth) : 1;
    const cnv = document.createElement("canvas"); cnv.width = Math.round(im.naturalWidth * q0); cnv.height = Math.round(im.naturalHeight * q0);
    const x = cnv.getContext("2d", { willReadFrequently: true })!; x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, cnv.width, cnv.height);
    const d = x.getImageData(0, 0, cnv.width, cnv.height), q = d.data;
    for (let i = 0; i < q.length; i += 4) {
      const r = q[i], g = q[i + 1], b = q[i + 2], a = 1 - Math.min(r, g, b) / 255;
      if (a < 0.01) { q[i + 3] = 0; continue; }
      let kr = (r - 255 * (1 - a)) / a, kg = (g - 255 * (1 - a)) / a, kb = (b - 255 * (1 - a)) / a;
      const up = 255 - Math.max(kr, kg, kb); kr += up; kg += up; kb += up;
      q[i] = kr + (255 - kr) * 0.45; q[i + 1] = kg + (255 - kg) * 0.45; q[i + 2] = kb + (255 - kb) * 0.45; q[i + 3] = Math.min(255, a * 255 * 1.05);
    }
    x.putImageData(d, 0, 0); return cnv;
  }
  const GROUND = "#1f0e3f";
  return { size, paint };
}
