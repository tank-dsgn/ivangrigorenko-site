/**
 * Cuts a plain .ttf (not variable) down to the given letters and packs it as .woff2 (26.12).
 *
 *   node tools/ttf-subset.mjs OpenSans-Light.ttf app/fonts/OpenSans-Light-footer.woff2 "ABC…"
 *
 * For the copyright line in the footer: Open Sans Light there is one line of text, so the file holds
 * only the digits, the Latin and Russian letters and common punctuation. Glyph numbers stay as they
 * were, every other glyph is left empty, so kerning works as in the full file. The variable fonts of
 * the cases go through tools/font-subset.mjs. Needs nothing installed.
 */
import fs from "fs";
import zlib from "zlib";

const TAGS = "cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep".match(/.{4} ?/g).map((s) => s.slice(0, 4));
const [, , from, to, text] = process.argv;
const b = fs.readFileSync(from), T = {};
for (let i = 0; i < b.readUInt16BE(4); i++) {
  const o = 12 + i * 16;
  T[b.toString("latin1", o, o + 4)] = b.subarray(b.readUInt32BE(o + 8), b.readUInt32BE(o + 8) + b.readUInt32BE(o + 12));
}
if (!T.glyf || T.fvar) throw new Error("expected a static TrueType font");

const cmap = new Map(), C = T.cmap;
for (let i = 0; i < C.readUInt16BE(2); i++) {
  const o = C.readUInt32BE(8 + i * 8);
  if (C.readUInt16BE(o) !== 4) continue;
  const n = C.readUInt16BE(o + 6) / 2;
  for (let s = 0; s < n; s++) {
    const end = C.readUInt16BE(o + 14 + s * 2), st = C.readUInt16BE(o + 16 + n * 2 + s * 2), del = C.readUInt16BE(o + 16 + n * 4 + s * 2), ro = o + 16 + n * 6 + s * 2, r = C.readUInt16BE(ro);
    for (let c = st; c <= end && c < 0xffff; c++) {
      let g = r ? C.readUInt16BE(ro + r + (c - st) * 2) : c;
      if (g || !r) g = (g + del) & 0xffff;
      if (g) cmap.set(c, g);
    }
  }
}
const pairs = [...new Set(text)].map((c) => [c.codePointAt(0), cmap.get(c.codePointAt(0))]).sort((x, y) => x[0] - y[0]);
const missing = pairs.filter((p) => !p[1]);
if (missing.length) throw new Error("not in the font: " + missing.map((p) => String.fromCodePoint(p[0])).join(" "));

const n = T.maxp.readUInt16BE(4), long = T.head.readInt16BE(50) === 1;
const at = (i) => (long ? T.loca.readUInt32BE(i * 4) : T.loca.readUInt16BE(i * 2) * 2);
const keep = new Set([0, ...pairs.map((p) => p[1])]);
for (const g of keep) {                                     // a Set grows while it is walked
  const x = T.glyf.subarray(at(g), at(g + 1));
  if (!x.length || x.readInt16BE(0) >= 0) continue;
  for (let o = 10, f = 32; f & 32; ) {
    f = x.readUInt16BE(o); keep.add(x.readUInt16BE(o + 2));
    o += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 64 ? 4 : f & 128 ? 8 : 0);
  }
}
const loca = Buffer.alloc((n + 1) * 4), glyf = [];
let o = 0;
for (let i = 0; i < n; i++) {
  loca.writeUInt32BE(o, i * 4);
  if (!keep.has(i)) continue;
  const x = T.glyf.subarray(at(i), at(i + 1)), pad = Buffer.alloc((4 - (x.length & 3)) & 3);
  glyf.push(x, pad); o += x.length + pad.length;
}
loca.writeUInt32BE(o, n * 4);
T.glyf = Buffer.concat(glyf); T.loca = loca;
T.head = Buffer.from(T.head); T.head.writeInt16BE(1, 50); T.head.writeUInt32BE(0, 8);   // the browser does not check the sum
T.hmtx = Buffer.from(T.hmtx);
T.post = Buffer.from(T.post.subarray(0, 32)); T.post.writeUInt32BE(0x00030000, 0);      // no glyph names

const seg = [...pairs, [0xffff, 0]], k = seg.length, len = 16 + k * 8, pw = 2 ** Math.floor(Math.log2(k));
T.cmap = Buffer.alloc(12 + len);
T.cmap.writeUInt16BE(1, 2); T.cmap.writeUInt16BE(3, 4); T.cmap.writeUInt16BE(1, 6); T.cmap.writeUInt32BE(12, 8);
[4, len, 0, k * 2, pw * 2, Math.log2(pw), k * 2 - pw * 2].forEach((v, i) => T.cmap.writeUInt16BE(v, 12 + i * 2));
seg.forEach(([c, g], i) => {
  T.cmap.writeUInt16BE(c, 26 + i * 2); T.cmap.writeUInt16BE(c, 28 + k * 2 + i * 2);
  T.cmap.writeUInt16BE((g - c + (c === 0xffff ? 1 : 0)) & 0xffff, 28 + k * 4 + i * 2);
});

const u128 = (v) => { const r = [v & 127]; while ((v = Math.floor(v / 128))) r.unshift((v & 127) | 128); return Buffer.from(r); };
// GSUB (ligatures, alternates) is left out: it points at glyphs that are now empty
const list = [...TAGS, "GDEF", "GPOS", "gasp"].filter((t) => T[t]), dir = [], body = [];
let sfnt = 12 + 16 * list.length;
for (const t of list) {
  const ix = TAGS.indexOf(t), plain = t === "glyf" || t === "loca" ? 3 << 6 : 0;        // 3: stored as is
  dir.push(Buffer.from([(ix < 0 ? 63 : ix) | plain]), ...(ix < 0 ? [Buffer.from(t, "latin1")] : []), u128(T[t].length));
  body.push(T[t]); sfnt += (T[t].length + 3) & ~3;
}
const Z = zlib.constants, D = Buffer.concat(dir), raw = Buffer.concat(body);
const c = zlib.brotliCompressSync(raw, { params: { [Z.BROTLI_PARAM_QUALITY]: 11, [Z.BROTLI_PARAM_LGWIN]: 22, [Z.BROTLI_PARAM_MODE]: Z.BROTLI_MODE_FONT, [Z.BROTLI_PARAM_SIZE_HINT]: raw.length } });
const pad = Buffer.alloc((4 - ((48 + D.length + c.length) & 3)) & 3), h = Buffer.alloc(48);
h.write("wOF2", 0, "latin1"); h.writeUInt32BE(0x00010000, 4); h.writeUInt32BE(48 + D.length + c.length + pad.length, 8);
h.writeUInt16BE(list.length, 12); h.writeUInt32BE(sfnt, 16); h.writeUInt32BE(c.length, 20); h.writeUInt16BE(1, 24);
fs.writeFileSync(to, Buffer.concat([h, D, c, pad]));
console.log(to, (b.length / 1024).toFixed(0), "→", (fs.statSync(to).size / 1024).toFixed(1), "KB,", keep.size, "glyphs", list.map((t) => t + ":" + T[t].length).join(" "));
