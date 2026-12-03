// Shared helpers for every SVG card: brand palette, embedded subset fonts,
// exact text measurement (HarfBuzz) and small SVG utilities.
//
// Why embedded fonts: GitHub shows README images through <img>, and an SVG
// inside <img> cannot load external fonts. Each card therefore carries a tiny
// WOFF2 subset (only the glyphs it uses) as a data URI, with system fallbacks.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import fontverter from "fontverter";
import * as hb from "harfbuzzjs";

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Palette from the avatar red #9e0d08 (kavan-color-fonts, contrast-checked).
export const C = {
  canvas: "#0f0d0a", // card background
  surface: "#1e1b18",
  surface2: "#302d29",
  line: "#302d29",
  lineStrong: "#48443f",
  ink: "#fbfaf8", // headings
  copy: "#e3e1dd", // body text, 14.9:1 on canvas
  muted: "#a5a19c", // labels, 7.6:1 on canvas
  faint: "#5e5a55", // decorative only
  red: "#9e0d08", // avatar red, large fills
  redBright: "#e15842", // graphics, strokes
  redText: "#f97c64", // small red text on dark, 6.9:1
  redSoft: "#ffa996",
  redDeep: "#621a15",
  redDark: "#430c0a",
};

const FONT_FILES = {
  sans500: ["@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff2", "KSans", 500, "normal"],
  sans600: ["@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff2", "KSans", 600, "normal"],
  serif: ["@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", "KSerif", 400, "italic"],
  mono400: ["@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2", "KMono", 400, "normal"],
  mono500: ["@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2", "KMono", 500, "normal"],
};

export const FAMILY = {
  sans: "'KSans','Instrument Sans','Segoe UI',system-ui,-apple-system,Helvetica,Arial,sans-serif",
  serif: "'KSerif','Instrument Serif',Georgia,'Times New Roman',serif",
  mono: "'KMono','JetBrains Mono',ui-monospace,SFMono-Regular,Consolas,Menlo,monospace",
};

const raw = {};
const shapers = {};
function fontBuffer(key) {
  return (raw[key] ??= fs.readFileSync(require.resolve(FONT_FILES[key][0])));
}
async function shaper(key) {
  if (!shapers[key]) {
    const sfnt = await fontverter.convert(fontBuffer(key), "sfnt");
    const face = new hb.Face(new hb.Blob(sfnt));
    shapers[key] = { font: new hb.Font(face), upem: face.upem };
  }
  return shapers[key];
}

/**
 * Measure text exactly as the embedded font renders it.
 * Returns { width, x: [left edge of each character] } in px for the given size,
 * including letter-spacing (px) after every character, like SVG does.
 */
export async function measure(key, text, size, letterSpacing = 0) {
  const { font, upem } = await shaper(key);
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(font, buf);
  const infos = buf.getGlyphInfos();
  const pos = buf.getGlyphPositions();
  const chars = [...text];
  const scale = size / upem;
  // Map UTF-16 cluster offsets to code-point indexes.
  const cuToIdx = [];
  let cu = 0;
  chars.forEach((ch, i) => {
    cuToIdx[cu] = i;
    cu += ch.length;
  });
  const x = new Array(chars.length).fill(null);
  let pen = 0;
  infos.forEach((info, g) => {
    const i = cuToIdx[info.cluster];
    if (i !== undefined && x[i] === null) x[i] = pen;
    pen += pos[g].xAdvance * scale + letterSpacing;
  });
  for (let i = 0; i < x.length; i++) if (x[i] === null) x[i] = i ? x[i - 1] : 0;
  return { width: pen - letterSpacing, x };
}

/** Collects the characters each font needs, then embeds tiny subsets. */
export class Glyphs {
  constructor() {
    this.used = {};
  }
  add(key, text) {
    const set = (this.used[key] ??= new Set([" "]));
    for (const ch of String(text)) set.add(ch);
    return text;
  }
  async css() {
    const faces = [];
    for (const [key, set] of Object.entries(this.used)) {
      const [, family, weight, style] = FONT_FILES[key];
      const sub = await subsetFont(fontBuffer(key), [...set].join(""), { targetFormat: "woff2" });
      faces.push(
        `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};` +
          `src:url(data:font/woff2;base64,${sub.toString("base64")}) format('woff2')}`,
      );
    }
    return faces.join("");
  }
}

export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const r = (n, d = 2) => Number(n.toFixed(d));

/** Base CSS every card shares, including a reduced-motion switch. */
export const BASE_CSS = `
.sans{font-family:${FAMILY.sans}}
.serif{font-family:${FAMILY.serif};font-style:italic}
.mono{font-family:${FAMILY.mono}}
.fb{transform-box:fill-box}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

/** Wraps card content in a root <svg> with title, fonts and CSS. */
export async function svgDoc({ width, height, title, desc = "", glyphs, css = "", body }) {
  const fonts = await glyphs.css();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>
<style>${fonts}${BASE_CSS}${css}</style>
${body}
</svg>
`;
}

/** Rounded dark card background with a hairline border. */
export function cardBg(w, h, { radius = 28, id = "card" } = {}) {
  return {
    defs: `<clipPath id="${id}"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath>`,
    open: `<g clip-path="url(#${id})"><rect width="${w}" height="${h}" fill="${C.canvas}"/>`,
    close: `</g><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${radius - 0.5}" stroke="${C.line}"/>`,
  };
}

/** Dot grid that fades out from one point (a static mask, no colour gradient). */
export function dotGrid(w, h, { cx = 0.75, cy = 0.35, rad = 0.75, id = "dots" } = {}) {
  return {
    defs: `<pattern id="${id}" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${C.lineStrong}"/></pattern>
<radialGradient id="${id}F" cx="${cx}" cy="${cy}" r="${rad}"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="${id}M"><rect width="${w}" height="${h}" fill="url(#${id}F)"/></mask>`,
    body: `<rect width="${w}" height="${h}" fill="url(#${id})" mask="url(#${id}M)"/>`,
  };
}

/** Rotating circular text seal (a crafted graphic device). */
export function seal({ cx, cy, rad, text, glyphs, size = 11, duration = 28, id = "seal", fill = C.canvas }) {
  const tr = rad - 15;
  glyphs.add("mono500", text);
  // Fit the text exactly once around the circle: shrink the size if needed,
  // then let textLength spread the letters evenly.
  const circ = 2 * Math.PI * tr;
  const n = [...text].length;
  const fit = Math.min(size, (circ * 0.98) / (n * 0.6 * 1.12));
  return {
    defs: `<path id="${id}P" d="M ${cx - tr},${cy} a ${tr},${tr} 0 1,1 ${tr * 2},0 a ${tr},${tr} 0 1,1 -${tr * 2},0"/>`,
    css: `.${id}{transform-origin:${cx}px ${cy}px;animation:${id}R ${duration}s linear infinite}@keyframes ${id}R{to{transform:rotate(360deg)}}`,
    body: `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" stroke="${C.lineStrong}"/>
<g class="${id}"><text class="mono" font-weight="500" font-size="${r(fit)}" fill="${C.copy}"><textPath href="#${id}P" textLength="${r(circ - fit * 0.6)}" lengthAdjust="spacing">${esc(text)}</textPath></text></g>
<path d="M${cx},${cy - 13} L${cx + 3.5},${cy - 3.5} L${cx + 13},${cy} L${cx + 3.5},${cy + 3.5} L${cx},${cy + 13} L${cx - 3.5},${cy + 3.5} L${cx - 13},${cy} L${cx - 3.5},${cy - 3.5} Z" fill="${C.redBright}"/>`,
  };
}

export function write(rel, content) {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return { file: rel, kb: r(Buffer.byteLength(content) / 1024, 1) };
}
