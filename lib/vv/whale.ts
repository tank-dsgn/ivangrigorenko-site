/**
 * The whale from the VV card trailer (Animation/vv/vv-trailer.html, scene 1), drawn on a
 * canvas over the case hero in place of its still picture. 62 contours from Figma.
 *
 * - on arrival: one touch in the middle of the whale; a tremor runs from contour to
 *   contour and along each line, the contours light up and cool down;
 * - then it lives: breathes (contours part and close), drifts, and every few seconds a
 *   wave of light passes over it from tail to head.
 *
 * `paint(t)` draws the frame for t seconds after arrival. The whale is mapped onto the
 * box the picture had on the page (`box`), so the canvas lies exactly over it.
 */
import LINES from "./whaleLines.json";

type Line = { d: string; w: number; g: [number, number, number, number]; s: [number, number, string][] };
const N = LINES.length;
const P = 320;
const I0 = 31;                                                     // the contour that is touched
const MA = [-0.433555, 0.901127, -0.821995, -0.569495, 2493.53, 1098.21] as const;   // the picture's own turn
const VB = [2493.53, 2986.28] as const;                            // the svg's viewBox

const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hexA = (h: string, a: number) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.min(1, a).toFixed(3)})`; };

type Item = { path: Path2D; w: number; g: Line["g"]; s: Line["s"]; pts: Float32Array; nrm: Float32Array; len: number };
let items: Item[] | null = null;
/** Even points along a path, without the DOM: getPointAtLength on 62 long contours took
 *  seconds and froze the page swap (2026-12-11). The contours use only M, L, V, C, Z. */
function sample(d: string): [Float32Array, number] {
  const tok = d.match(/[MLVCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  const xs: number[] = [], ys: number[] = [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  const num = () => parseFloat(tok[i++]);
  const push = (px: number, py: number) => { xs.push(px); ys.push(py); };
  while (i < tok.length) {
    if (/[MLVCZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === "M") { x = num(); y = num(); sx = x; sy = y; push(x, y); cmd = "L"; }
    else if (cmd === "L") { x = num(); y = num(); push(x, y); }
    else if (cmd === "V") { y = num(); push(x, y); }
    else if (cmd === "C") {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      for (let k = 1; k <= 12; k++) {
        const t = k / 12, u = 1 - t;
        push(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
      }
      x = x3; y = y3;
    } else if (cmd === "Z") { x = sx; y = sy; push(x, y); }
    else i++;
  }
  const n = xs.length, acc = new Float64Array(n);
  for (let k = 1; k < n; k++) acc[k] = acc[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]);
  const L = acc[n - 1], pts = new Float32Array(P * 2);
  let j = 1;
  for (let k = 0; k < P; k++) {
    const at = (L * k) / P;
    while (j < n - 1 && acc[j] < at) j++;
    const seg = acc[j] - acc[j - 1] || 1, f = Math.max(0, Math.min(1, (at - acc[j - 1]) / seg));
    pts[2 * k] = xs[j - 1] + (xs[j] - xs[j - 1]) * f; pts[2 * k + 1] = ys[j - 1] + (ys[j] - ys[j - 1]) * f;
  }
  return [pts, L];
}

function build(): Item[] {
  if (items) return items;
  items = (LINES as Line[]).map((l) => {
    const [pts, len] = sample(l.d), nrm = new Float32Array(P * 2);
    for (let k = 0; k < P; k++) {
      const a = (k - 2 + P) % P, b = (k + 2) % P;
      const tx = pts[2 * b] - pts[2 * a], ty = pts[2 * b + 1] - pts[2 * a + 1], len = Math.hypot(tx, ty) || 1;
      nrm[2 * k] = -ty / len; nrm[2 * k + 1] = tx / len;
    }
    return { path: new Path2D(l.d), w: l.w, g: l.g, s: l.s, pts, nrm, len };
  });
  return items;
}

export type Box = { x: number; y: number; w: number; h: number };   // the picture's box, in canvas css px

export function makeWhale(cv: HTMLCanvasElement) {
  const it = build();
  const c = cv.getContext("2d")!;
  let k = 1, box: Box = { x: 0, y: 0, w: 1, h: 1 }, grads: CanvasGradient[] | null = null, hit = 0;
  const toBox = (x: number, y: number) => {
    const X = MA[0] * x + MA[2] * y + MA[4], Y = MA[1] * x + MA[3] * y + MA[5];
    return [box.x + (X * box.w) / VB[0], box.y + (Y * box.h) / VB[1]];
  };
  /** css size of the canvas and where the picture sits on it */
  function size(w: number, h: number, b: Box) {
    k = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    box = b; grads = null;
    // the touch: on the middle contour, at its visible edge, near the upper right of the title
    const p = it[I0].pts; let best: number[] | null = null;
    for (let q = 0; q < P; q++) {
      const [x, y] = toBox(p[2 * q], p[2 * q + 1]);
      if (x > w * 0.1 && x < w * 0.9 && y > h * 0.15 && y < h * 0.87) { const d = Math.hypot(x - w * 0.69, y - h * 0.36); if (!best || d < best[1]) best = [q, d]; }
    }
    hit = best ? best[0] : 0;
  }
  /** opts.reveal (0…1): the contours draw themselves in, one after another, each from its start;
   *  opts.touch: false — no tremor at the start, the whale only breathes and the light passes;
   *  opts.alpha: how strong the lines are;
   *  opts.wave (0…1): where a soft light runs along the strings, tail → head, set from outside
   *  (the scroll); opts.waveGain — how bright it is. Without wave the light comes every 8 s */
  function paint(t: number, opts: { reveal?: number; touch?: boolean; alpha?: number; wave?: number; waveGain?: number } = {}) {
    const reveal = opts.reveal ?? 1, touch = opts.touch ?? true, A0 = 0.56 * (opts.alpha ?? 1);
    if (!grads) grads = it.map((l) => { const G = c.createLinearGradient(...l.g); for (const [o, op, col] of l.s) G.addColorStop(o, hexA(col, op)); return G; });
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    const T0 = 0.05;
    const life = touch ? seg(t, T0 + 0.5, T0 + 1.7) : 1;
    const br = Math.sin(((t - T0) * 2 * Math.PI) / 4.5) * life;
    const dx = (8 * Math.sin((t * 2 * Math.PI) / 12) + 2.5 * Math.sin((t * 2 * Math.PI) / 14)) * life;
    const dy = 6 * Math.sin((t * 2 * Math.PI) / 9 + 1) * life;
    const sx = box.w / VB[0], sy = box.h / VB[1];
    c.lineCap = c.lineJoin = "round";
    for (let i = 0; i < N; i++) {
      const l = it[i], d = (i - 31) / 31;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.translate(box.x + dx + d * br * 6, box.y + dy + d * br * 8);
      c.scale(sx, sy); c.transform(...MA);
      c.strokeStyle = grads[i]; c.lineWidth = l.w;
      // the tremor reaches the contour with a delay, runs along the line from the touch and dies down
      const tau = t - T0 - Math.abs(i - I0) * 0.031;
      const env = touch && tau > 0 ? Math.exp(-tau / 0.6) * Math.min(1, tau / 0.06) : 0;
      let glow = touch && tau > 0 ? 6 * Math.exp(-tau / 0.8) * Math.min(1, tau / 0.08) : 0;
      // the wave of light: every 8 s, from the tail to the head
      if (opts.wave !== undefined) { const cc = opts.wave * (N + 64) - 32, zc = (N - 1 - i - cc) / 16 + 1.5; glow += (opts.waveGain ?? 2) * Math.exp(-zc * zc * 6); }
      else if (t > (touch ? 2.2 : 0)) { const pos = N - 1 - i, ph = ((t - (touch ? 2.2 : -3)) / 8) % 1, cc = ph * (N + 64) - 32, zc = (pos - cc) / 16 + 1.5; glow += 6 * Math.exp(-zc * zc * 6) * life; }
      let path: Path2D | null = null;
      if (env > 0.004) {
        const p = l.pts, n = l.nrm, A = 22 * env, front = tau * 1.1;
        const q = new Path2D();
        for (let s = 0; s <= P; s++) {
          const j = s % P; let dk = Math.abs(j - hit); dk = Math.min(dk, P - dk) / P;
          const on = cl((front - dk) / 0.04);
          const w = A * on * Math.exp(-dk * 2.2) * Math.sin(dk * 2 * Math.PI * 5 - tau * 2 * Math.PI * 3.2);
          const x = p[2 * j] + n[2 * j] * w, y = p[2 * j + 1] + n[2 * j + 1] * w;
          if (s) q.lineTo(x, y); else q.moveTo(x, y);
        }
        path = q;
      }
      const draw = path ?? l.path;
      const kr = reveal >= 1 ? 1 : cl(reveal * 1.6 - (i / (N - 1)) * 0.6);
      if (kr <= 0) continue;
      if (kr < 1) { c.setLineDash([l.len * kr, l.len]); glow += 3 * Math.sin(Math.PI * kr); }   // the tip of a drawing line glows
      c.globalAlpha = A0; c.stroke(draw);
      if (glow > 0.01) {
        c.globalCompositeOperation = "lighter";
        for (let left = glow; left > 0.005; left -= 1) { c.globalAlpha = Math.min(1, left) * A0; c.stroke(draw); }
        c.globalCompositeOperation = "source-over";
      }
      if (kr < 1) c.setLineDash([]);
    }
    c.globalAlpha = 1;
  }
  return { size, paint };
}
