/**
 * Writes the descriptions of the meaningful pictures of the cases (tools/picture-texts.json) into the
 * generated pages: for search engines and for people who use a screen reader (Ivan, 25.12). Nothing changes
 * on screen. Decorative pictures stay without a description. Run again after regenerating from Figma or
 * after changing a text:  node tools/picture-texts.mjs
 */
import fs from "fs";
const texts = JSON.parse(fs.readFileSync("tools/picture-texts.json", "utf8")), root = "components/generated/";
for (const [name, pics] of Object.entries(texts)) for (const lang of ["ru", "en"]) {
  const dir = `${root}${name}-${lang}/`, seen = new Set();
  let n = 0;
  const say = (file) => { const t = pics[file]?.[lang]; if (t) { seen.add(file); n++; if (/["<>{}&]/.test(t)) throw new Error(`not for an attribute: ${t}`); } return t; };
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
    const old = fs.readFileSync(dir + f, "utf8");
    const now = old
      .replace(/<img\s[^>]*?src="([^"]+)"[^>]*?>/g, (all, src) => { const t = say(src.split("/").pop()); return t ? all.replace(/\salt="[^"]*"/, "").replace(/\s+aria-hidden="true"/, "").replace(/(src="[^"]+")/, `$1 alt="${t}"`) : all; })
      // a picture as the background of an empty box
      .replace(/<div(?: role="img" aria-label="[^"]*")? (style=\{\{[^{}]*?url\(([^)]+)\)[^{}]*\}\}) \/>/g, (all, style, src) => { const t = say(src.split("/").pop()); return t ? `<div role="img" aria-label="${t}" ${style} />` : all; });
    if (now !== old) fs.writeFileSync(dir + f, now);
  }
  console.log(`${name}-${lang}: ${n} pictures`, "not on the page:", Object.keys(pics).filter((p) => !seen.has(p)).join(" ") || "-");
}
