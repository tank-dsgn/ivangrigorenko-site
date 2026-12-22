/**
 * Smaller copies of the heaviest pictures for the phone blocks (22.12).
 *
 *   node tools/phone-pictures.mjs plan.json   →  [["/a/<hash>.webp", <width>], …]
 *
 * Several design-file pictures are 3000 px wide while a phone shows them at
 * 300–800 CSS px. For each one this writes public/m/<same path> at the width the
 * sharpest phone still needs, and points the phone blocks (`figma-page md:hidden`)
 * of components/generated at it. Tablet, desktop and the zoomed view (Lightbox)
 * keep the full picture. Run again after regenerating a page from Figma.
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const plan = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const done = [];
for (const [url, width] of plan) {
  const from = "public" + url, to = "public/m" + url;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  await sharp(from).resize({ width, kernel: "lanczos3" }).webp({ quality: 88, alphaQuality: 95, smartSubsample: true, effort: 6 }).toFile(to);
  const a = fs.statSync(from).size, b = fs.statSync(to).size;
  if (b > a * 0.75) { fs.unlinkSync(to); console.log("skip", url, a >> 10, b >> 10); continue; }
  done.push(url);
  console.log(url, a >> 10, "→", b >> 10, "KB");
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
let hits = 0;
for (const f of walk("components/generated").filter((f) => f.endsWith(".tsx"))) {
  const src = fs.readFileSync(f, "utf8");
  // cut at every breakpoint block; only the phone ones change
  const out = src.split(/(?=<div className="figma-page)/).map((part) => {
    if (!part.startsWith('<div className="figma-page md:hidden"')) return part;
    for (const url of done) part = part.replace(new RegExp(`(?<=["'(])${url.replace(/\./g, "\\.")}`, "g"), () => (hits++, "/m" + url));
    return part;
  }).join("");
  if (out !== src) fs.writeFileSync(f, out);
}
console.log("replaced", hits);
