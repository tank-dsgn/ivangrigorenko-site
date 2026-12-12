/**
 * The 3D token pyramid from the VV card trailer (Animation/vv/vv-trailer.html, scene 2),
 * for the "Token architecture" section: three slabs fall from above one after another,
 * from the base up (Semantic → Primitive → Raw value), each lands with a flash on its
 * edges; a pool of light spreads under the pyramid.
 *
 * Drawn with three.js on a transparent canvas laid over the section, so the section's own
 * background (dark violet with the whale's lines) stays. `fit(rect)` places the finished
 * pyramid into the box of the still picture it replaces; `paint(s)` draws the frame s
 * seconds in; `corners(s)` says where each slab's right corner is, for the captions.
 */
import * as THREE from "three";

const cl = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const PH = 3.0, PR = 2.05;                 // height, base radius (to a corner)
const cuts = [0, 0.33, 0.66, 1];
const GAP = 0.13;                          // the thin gap between slabs
export const DROP = [0.15, 0.55, 0.95], FALL = 0.36;
export const LAND = DROP.map((d) => d + FALL);
export const END = 3;                      // the camera settles by then

export function makePyramid(cv: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: false });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-4, 7, 5); scene.add(key);

  const flat = (hex: number, e: number) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: e, roughness: 0.85, metalness: 0 });
  const TIERS = [
    { mat: flat(0x6526e2, 0.5), edge: 0x8b5cf6 },   // Semantic
    { mat: flat(0xa597fd, 0.5), edge: 0xc4b8ff },   // Primitive
    { mat: flat(0xe2ddff, 0.42), edge: 0xf3f0ff },  // Raw value
  ];
  const group = new THREE.Group(); scene.add(group);
  const slabs = TIERS.map((T, j) => {
    const h0 = cuts[j] * PH, h1 = cuts[j + 1] * PH, r0 = PR * (1 - cuts[j]), r1 = Math.max(0.001, PR * (1 - cuts[j + 1]));
    const geo = new THREE.CylinderGeometry(r1, r0, h1 - h0, 4, 1); geo.rotateY(Math.PI / 4); geo.translate(0, (h1 - h0) / 2, 0);
    const mesh = new THREE.Mesh(geo, T.mat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: T.edge, transparent: true, opacity: 0.35 }));
    const holder = new THREE.Group(); holder.add(mesh); holder.add(edges); group.add(holder);
    const corners = [0, 1, 2, 3].map((q) => { const a = Math.PI / 4 + q * Math.PI / 2; return new THREE.Vector3(Math.sin(a) * r0, 0, Math.cos(a) * r0); });
    return { holder, edges, h0, corners, T };
  });
  // the pool of light under the pyramid
  const fadeTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!;
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, "#fff"); g.addColorStop(0.35, "#5a5a5a"); g.addColorStop(1, "#000");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  })();
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0xa597fd, alphaMap: fadeTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; scene.add(pool);

  let W = 1, H = 1;
  const white = new THREE.Color(0xffffff);
  function pose(s: number) {
    const rad = lerp(10.9, 10.1, sm(0, 3, s)), hy = lerp(2.7, 2.35, sm(0, 3, s)), ang = Math.PI / 4 + 0.12;
    camera.position.set(Math.sin(ang) * rad, hy, Math.cos(ang) * rad);
    camera.lookAt(0, (PH + 2 * GAP) / 2, 0);
    group.rotation.y = 0.16 - Math.min(s, END) * 0.055;
    let pulse = 0;
    slabs.forEach((S, j) => {
      const u = (s - DROP[j]) / FALL, k = s - LAND[j];
      const fall = u <= 0 ? 0 : u >= 1 ? 1 : u * u * u;
      S.holder.visible = u > 0;
      S.holder.position.y = S.h0 + j * GAP + (1 - fall) * (5.2 - j * 0.4);
      S.holder.rotation.y = (1 - fall) * 0.5;
      const flash = k > 0 ? Math.exp(-k / 0.16) : 0; pulse = Math.max(pulse, flash);
      (S.edges.material as THREE.LineBasicMaterial).opacity = 0.35 + flash * 0.65;
      (S.edges.material as THREE.LineBasicMaterial).color.set(S.T.edge).lerp(white, flash);
    });
    (pool.material as THREE.MeshBasicMaterial).opacity = 0.12 * sm(LAND[0] - 0.1, LAND[0] + 0.4, s) + pulse * 0.06;
    group.updateMatrixWorld(true); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  }
  const tmp = new THREE.Vector3();
  const scr = (p: THREE.Vector3, m: THREE.Matrix4): [number, number] => { tmp.copy(p).applyMatrix4(m).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; };
  const apexLocal = new THREE.Vector3(0, PH * (1 - cuts[2]), 0);

  /** the canvas is w×h css px; the finished pyramid should fill `box` (its base and apex) */
  function fit(w: number, h: number, box: { x: number; y: number; w: number; h: number }) {
    W = w; H = h;
    const k = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(k); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.zoom = 1; camera.clearViewOffset();
    // where the finished pyramid falls with no offset, then scale and shift it into the box
    for (let pass = 0; pass < 2; pass++) {
      pose(END);
      const b = bounds();
      if (pass === 0) camera.zoom *= box.h / (b.y1 - b.y0);
      else camera.setViewOffset(w, h, (b.x0 + b.x1) / 2 - (box.x + box.w / 2), b.y1 - (box.y + box.h), w, h);
      camera.updateProjectionMatrix();
    }
  }
  function bounds() {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    slabs.forEach((S) => S.corners.forEach((p) => { const [x, y] = scr(p, S.holder.matrixWorld); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
    const [, ay] = scr(apexLocal, slabs[2].holder.matrixWorld); y0 = ay;
    return { x0, x1, y0, y1 };
  }
  function paint(s: number) { pose(s); renderer.render(scene, camera); }
  /** the right corner of each slab's bottom face (from the base up), the apex and the far-left base corner */
  function marks(): { right: [number, number][]; apex: [number, number]; left: [number, number] } {
    const right = slabs.map((S) => S.corners.map((p) => scr(p, S.holder.matrixWorld)).reduce((m, p) => (p[0] > m[0] ? p : m)));
    const apex = scr(apexLocal, slabs[2].holder.matrixWorld);
    const left = slabs[0].corners.map((p) => scr(p, slabs[0].holder.matrixWorld)).reduce((m, p) => (p[0] < m[0] ? p : m));
    return { right, apex, left };
  }
  function dispose() { renderer.dispose(); }
  return { fit, paint, marks, dispose };
}
