/**
 * Cuts a variable .woff2 (TrueType outlines) down to the letters the pages really use (24.12).
 *
 *   node tools/font-subset.mjs public/fonts/SF-Pro_1-rest.woff2 public/fonts/SF-Pro_1-used-cyrillic.woff2 "ВходпчтеПарльйи…"
 *
 * SF Pro as Figma serves it is 380 KB of Latin and 950 KB of Cyrillic and symbols, and the Pot case
 * asked for both to draw about forty letters on the phone screens. Glyph numbers stay as they were:
 * every other glyph is left empty, so kerning, features and weights work as in the full file.
 * app/figma-fonts.css points these letters at the small files and all the rest at the full ones,
 * so a letter that is not here yet still shows, only heavier. Needs nothing installed.
 */
import fs from "fs";
import zlib from "zlib";

const TAGS = "cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill".match(/.{4} ?/g).map((s) => s.slice(0, 4));

function read(file) {
  const b = fs.readFileSync(file), n = b.readUInt16BE(12);
  let p = 48;
  const u128 = () => { let r = 0; for (;;) { const c = b[p++]; r = r * 128 + (c & 127); if (!(c & 128)) return r; } };
  const list = [];
  for (let i = 0; i < n; i++) {
    const f = b[p++], ix = f & 63, tag = ix === 63 ? b.toString("latin1", p, (p += 4)) : TAGS[ix], v = f >> 6;
    const orig = u128(), transformed = tag === "glyf" || tag === "loca" ? v !== 3 : v !== 0;
    list.push({ tag, orig, len: transformed ? u128() : orig, transformed });
  }
  const d = zlib.brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20)));
  let q = 0;
  for (const t of list) { t.data = d.subarray(q, q + t.len); q += t.len; }
  return { flavor: b.readUInt32BE(4), list };
}

function write(file, { flavor, list }) {
  const u128 = (v) => { const o = [v & 127]; while ((v = Math.floor(v / 128))) o.unshift((v & 127) | 128); return Buffer.from(o); };
  const dir = [], body = [];
  let sfnt = 12 + 16 * list.length;
  for (const t of list) {
    const ix = TAGS.indexOf(t.tag);
    dir.push(Buffer.from([(ix < 0 ? 63 : ix)]), ...(ix < 0 ? [Buffer.from(t.tag, "latin1")] : []), u128(t.orig), ...(t.transformed ? [u128(t.data.length)] : []));
    if (!t.transformed && (t.tag === "glyf" || t.tag === "loca")) throw new Error("expected a transformed glyf");
    body.push(t.data); sfnt += (t.orig + 3) & ~3;
  }
  const raw = Buffer.concat(body), D = Buffer.concat(dir);
  const c = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 22, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
  const pad = Buffer.alloc((4 - ((48 + D.length + c.length) & 3)) & 3), h = Buffer.alloc(48);
  h.write("wOF2", 0, "latin1"); h.writeUInt32BE(flavor, 4); h.writeUInt32BE(48 + D.length + c.length + pad.length, 8);
  h.writeUInt16BE(list.length, 12); h.writeUInt32BE(sfnt, 16); h.writeUInt32BE(c.length, 20); h.writeUInt16BE(1, 24);
  fs.writeFileSync(file, Buffer.concat([h, D, c, pad]));
}

function readCmap(b) {
  const m = new Map();
  for (let i = 0; i < b.readUInt16BE(2); i++) {
    const o = b.readUInt32BE(4 + i * 8 + 4), f = b.readUInt16BE(o);
    if (f === 12) for (let g = 0; g < b.readUInt32BE(o + 12); g++) {
      const [s, e, k] = [0, 4, 8].map((x) => b.readUInt32BE(o + 16 + g * 12 + x));
      for (let c = s; c <= e; c++) m.set(c, k + c - s);
    }
    if (f === 4) {
      const sc = b.readUInt16BE(o + 6) / 2;
      for (let s = 0; s < sc; s++) {
        const end = b.readUInt16BE(o + 14 + s * 2), st = b.readUInt16BE(o + 16 + sc * 2 + s * 2), del = b.readUInt16BE(o + 16 + sc * 4 + s * 2), ro = o + 16 + sc * 6 + s * 2, r = b.readUInt16BE(ro);
        for (let c = st; c <= end && c < 0xffff; c++) { let g = r ? b.readUInt16BE(ro + r + (c - st) * 2) : c; if (g || !r) g = (g + del) & 0xffff; if (g) m.set(c, g); }
      }
    }
  }
  return m;
}
function makeCmap(pairs) {
  const seg = [...pairs.sort((a, b) => a[0] - b[0]), [0xffff, 0]], n = seg.length, len = 16 + n * 8, t = Buffer.alloc(12 + len), pw = 2 ** Math.floor(Math.log2(n));
  t.writeUInt16BE(1, 2); t.writeUInt16BE(3, 4); t.writeUInt16BE(1, 6); t.writeUInt32BE(12, 8);
  [4, len, 0, n * 2, pw * 2, Math.log2(pw), n * 2 - pw * 2].forEach((v, i) => t.writeUInt16BE(v, 12 + i * 2));
  seg.forEach(([c, g], i) => { t.writeUInt16BE(c, 26 + i * 2); t.writeUInt16BE(c, 28 + n * 2 + i * 2); t.writeUInt16BE((g - c + (c === 0xffff ? 1 : 0)) & 0xffff, 28 + n * 4 + i * 2); });
  return t;
}

// the glyphs a feature may put in place of the kept ones; only features that are on by themselves
// (small caps, old-style figures and the like are never switched on here)
const ON = ["calt", "ccmp", "clig", "liga", "locl", "rlig", "rclt", "rvrn", "abvm", "blwm", "mark", "mkmk"];
function closeGsub(b, keep) {
  const u = (o) => b.readUInt16BE(o), L = u(8);
  const cov = (o) => { const r = []; if (u(o) === 1) for (let i = 0; i < u(o + 2); i++) r.push(u(o + 4 + i * 2)); else for (let i = 0; i < u(o + 2); i++) for (let g = u(o + 4 + i * 6); g <= u(o + 6 + i * 6); g++) r.push(g); return r; };
  const F = u(6), on = new Set(), off = new Set();
  for (let i = 0; i < u(F); i++) {
    const f = F + u(F + 2 + i * 6 + 4), set = ON.includes(b.toString("latin1", F + 2 + i * 6, F + 6 + i * 6)) ? on : off;
    for (let j = 0; j < u(f + 2); j++) set.add(u(f + 4 + j * 2));
  }
  // lookups that a contextual one calls (SF Pro raises the colon of 9:41 this way)
  const called = (o, type) => {
    const f = u(o), r = [], recs = (q, n) => { for (let i = 0; i < n; i++) r.push(u(q + i * 4 + 2)); };
    const rule = (q) => {
      if (type === 5) return recs(q + 4 + (u(q) - 1) * 2, u(q + 2));
      let a = q + 2 + u(q) * 2; a += 2 + (u(a) - 1) * 2; a += 2 + u(a) * 2; recs(a + 2, u(a));
    };
    if (f === 3) {
      if (type === 5) recs(o + 6 + u(o + 2) * 2, u(o + 4));
      else { let a = o + 2; for (let k = 0; k < 3; k++) a += 2 + u(a) * 2; recs(a + 2, u(a)); }
    } else {
      const c = o + (f === 1 ? 4 : type === 5 ? 6 : 10);
      for (let i = 0; i < u(c); i++) { const set = u(c + 2 + i * 2); if (set) for (let j = 0; j < u(o + set); j++) rule(o + set + u(o + set + 2 + j * 2)); }
    }
    return r;
  };
  for (const i of on) {
    const lk = L + u(L + 2 + i * 2);
    for (let s = 0; s < u(lk + 4); s++) {
      let o = lk + u(lk + 6 + s * 2), type = u(lk);
      if (type === 7) { type = u(o + 2); o += b.readUInt32BE(o + 4); }
      if (type === 5 || type === 6) called(o, type).forEach((x) => on.add(x));      // a Set grows while it is walked
    }
  }
  for (let before = -1; before !== keep.size;) {
    before = keep.size;
    for (let i = 0; i < u(L); i++) {
      if (off.has(i) && !on.has(i)) continue;
      const lk = L + u(L + 2 + i * 2);
      for (let s = 0; s < u(lk + 4); s++) {
        let o = lk + u(lk + 6 + s * 2), type = u(lk);
        if (type === 7) { type = u(o + 2); o += b.readUInt32BE(o + 4); }
        if (type > 4) continue;                       // contextual ones only call the others
        cov(o + u(o + 2)).forEach((g, k) => {
          if (!keep.has(g)) return;
          if (type === 1) keep.add(u(o) === 1 ? (g + b.readInt16BE(o + 4)) & 0xffff : u(o + 6 + k * 2));
          else {
            const q = o + u(o + 6 + k * 2);
            for (let j = 0; j < u(q); j++) {
              if (type < 4) { keep.add(u(q + 2 + j * 2)); continue; }
              const l = q + u(q + 2 + j * 2);
              if (Array.from({ length: u(l + 2) - 1 }, (_, c) => u(l + 4 + c * 2)).every((c) => keep.has(c))) keep.add(u(l));
            }
          }
        });
      }
    }
  }
}

// glyf as woff2 stores it: seven streams; each glyph's pieces are cut out of them
function parseGlyf(b) {
  const n = b.readUInt16BE(4), size = Array.from({ length: 7 }, (_, i) => b.readUInt32BE(8 + i * 4)), S = [];
  let o = 36;
  for (const s of size) { S.push(b.subarray(o, o + s)); o += s; }
  const [nc, np, fl, gl, co, bb, ins] = S, at = [0, 0, 0, 0, 4 * ((n + 31) >> 5), 0], out = [];
  const u255 = (buf, k) => { const c = buf[at[k]++]; if (c === 253) { at[k] += 2; return buf.readUInt16BE(at[k] - 2); } if (c === 255) return 253 + buf[at[k]++]; if (c === 254) return 506 + buf[at[k]++]; return c; };
  for (let i = 0; i < n; i++) {
    const c = nc.readInt16BE(i * 2), s = [...at], parts = [];
    let hasIns = c > 0;
    if (c > 0) {
      let pts = 0;
      for (let k = 0; k < c; k++) pts += u255(np, 0);
      for (let k = 0; k < pts; k++) { const f = fl[at[1]++] & 127; at[2] += f < 84 ? 1 : f < 120 ? 2 : f < 124 ? 3 : 4; }
    } else if (c < 0) {
      for (let f = 32; f & 32;) {
        f = co.readUInt16BE(at[3]); parts.push(co.readUInt16BE(at[3] + 2));
        at[3] += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 64 ? 4 : f & 128 ? 8 : 0);
        if (f & 256) hasIns = true;
      }
    }
    if (hasIns) at[5] += u255(gl, 2);
    const box = (bb[i >> 3] >> (7 - (i & 7))) & 1;
    if (box) at[4] += 8;
    out.push({ c, parts, box, cut: [np, fl, gl, co, bb, ins].map((x, k) => x.subarray(s[k], at[k])) });
  }
  return { head: b.subarray(0, 8), glyphs: out, tail: b.subarray(o) };
}
function buildGlyf({ head, glyphs, tail }, keep) {
  const n = glyphs.length, nc = Buffer.alloc(n * 2), map = Buffer.alloc(4 * ((n + 31) >> 5)), S = [[], [], [], [], [map], []];
  glyphs.forEach((g, i) => {
    if (!keep.has(i)) return;
    nc.writeInt16BE(g.c, i * 2);
    if (g.box) map[i >> 3] |= 128 >> (i & 7);
    g.cut.forEach((x, k) => S[k].push(x));
  });
  const bufs = [nc, ...S.map((s) => Buffer.concat(s))], sz = Buffer.alloc(28);
  bufs.forEach((x, i) => sz.writeUInt32BE(x.length, i * 4));
  return Buffer.concat([head, sz, ...bufs, tail]);
}
function buildGvar(b, keep) {
  const n = b.readUInt16BE(12), long = b.readUInt16BE(14) & 1, data = b.readUInt32BE(16), at = (i) => data + (long ? b.readUInt32BE(20 + i * 4) : b.readUInt16BE(20 + i * 2) * 2);
  const shared = b.subarray(b.readUInt32BE(8), b.readUInt32BE(8) + b.readUInt16BE(6) * b.readUInt16BE(4) * 2);
  const h = Buffer.alloc(20 + (n + 1) * 4), body = [];
  b.copy(h, 0, 0, 20); h.writeUInt32BE(h.length, 8); h.writeUInt16BE(1, 14); h.writeUInt32BE(h.length + shared.length, 16);
  let o = 0;
  for (let i = 0; i < n; i++) { h.writeUInt32BE(o, 20 + i * 4); if (keep.has(i)) { const x = b.subarray(at(i), at(i + 1)); body.push(x); o += x.length; } }
  h.writeUInt32BE(o, 20 + n * 4);
  return Buffer.concat([h, shared, ...body]);
}

const [, , from, to, text] = process.argv;
const font = read(from), T = Object.fromEntries(font.list.map((t) => [t.tag, t]));
const cmap = readCmap(T.cmap.data), pairs = [...new Set(text)].map((c) => c.codePointAt(0)).map((c) => [c, cmap.get(c)]);
const missing = pairs.filter((p) => !p[1]);
if (missing.length) throw new Error("not in the font: " + missing.map((p) => String.fromCodePoint(p[0])).join(" "));
const keep = new Set([0, ...pairs.map((p) => p[1])]);
closeGsub(T.GSUB.data, keep);
const glyf = parseGlyf(T.glyf.data);
for (const g of keep) glyf.glyphs[g].parts.forEach((p) => keep.add(p));    // a Set grows while it is walked
T.glyf.data = buildGlyf(glyf, keep);
T.gvar.data = buildGvar(T.gvar.data, keep); T.gvar.orig = T.gvar.data.length;
T.cmap.data = makeCmap(pairs); T.cmap.orig = T.cmap.data.length;
T.head.data = Buffer.from(T.head.data); T.head.data.writeUInt32BE(0, 8);     // the browser does not check the sum
write(to, font);
const range = pairs.map((p) => p[0]).sort((a, b) => a - b).reduce((r, c) => (r.at(-1)?.[1] === c - 1 ? (r.at(-1)[1] = c) : r.push([c, c]), r), []).map(([a, b]) => "U+" + a.toString(16).toUpperCase().padStart(4, "0") + (b > a ? "-" + b.toString(16).toUpperCase().padStart(4, "0") : ""));
console.log(to, fs.statSync(from).size >> 10, "→", fs.statSync(to).size >> 10, "KB,", keep.size, "glyphs\nunicode-range:", range.join(","));
