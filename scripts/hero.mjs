// The hero poster: the avatar's red as a full-bleed background, giant
// editorial type, a rotating seal, film grain, typing line and ticker band.

import { C, Glyphs, measure, svgDoc, seal, esc, r } from "./lib.mjs";

const EASE = "cubic-bezier(.22,.8,.24,1)";
const CREAM = C.ink;

/** Cheap film grain: a small tile of random specks (no filters, so animation stays smooth). */
export function grain(id = "grain", count = 170, size = 96, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let dots = "";
  for (let i = 0; i < count; i++) {
    const light = rnd() > 0.45;
    dots += `<rect x="${r(rnd() * size)}" y="${r(rnd() * size)}" width="1.3" height="1.3" fill="${light ? "#fff" : "#000"}" opacity="${r(0.05 + rnd() * (light ? 0.1 : 0.16))}"/>`;
  }
  return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${dots}</pattern>`;
}

/** Infinite ticker band of words with drawn stars between them. */
export async function ticker(g, words, { y, h, size, bg, fg, star, pxPerSec = 60, id = "tick", W = 1200 }) {
  let x = 0, set = "";
  for (const w of words) {
    const label = w.toUpperCase();
    g.add("sans600", label);
    const tw = (await measure("sans600", label, size, 1)).width;
    set += `<text x="${r(x)}" y="${r(h / 2 + size * 0.36)}" class="sans" font-weight="600" font-size="${size}" letter-spacing="1" fill="${fg}">${esc(label)}</text>`;
    x += tw + 30;
    const cx = x + 9, cy = h / 2;
    set += `<path d="M${r(cx)},${r(cy - 10)} L${r(cx + 3)},${r(cy - 3)} L${r(cx + 10)},${r(cy)} L${r(cx + 3)},${r(cy + 3)} L${r(cx)},${r(cy + 10)} L${r(cx - 3)},${r(cy + 3)} L${r(cx - 10)},${r(cy)} L${r(cx - 3)},${r(cy - 3)} Z" fill="${star}"/>`;
    x += 48;
  }
  const copies = Math.ceil(W / x) + 1;
  return {
    css: `.${id}{animation:${id} ${r(x / pxPerSec, 1)}s linear infinite}@keyframes ${id}{to{transform:translateX(-${r(x)}px)}}`,
    body: `<g transform="translate(0,${y})"><rect width="${W}" height="${h}" fill="${bg}"/><g class="${id}">${Array.from({ length: copies }, (_, i) => `<g transform="translate(${r(i * x)},0)">${set}</g>`).join("")}</g></g>`,
  };
}

/** Letters that rise out of a clip line, one by one, keeping real kerning. */
async function riseLine(g, { text, key, cls, x, y, size, ls = 0, fill, delay, stagger = 0.06, id }) {
  g.add(key, text);
  const m = await measure(key, text, size, ls);
  let css = "", body = "";
  [...text].forEach((ch, i) => {
    if (ch === " ") return;
    css += `.${id}${i}{animation:rise${id} 1.2s ${EASE} ${r(delay + i * stagger)}s both}`;
    body += `<text class="${cls} ${id}${i}" x="${r(x + m.x[i])}" y="${y}" font-weight="${key === "sans600" ? 600 : 400}" font-size="${size}" ${ls ? `letter-spacing="${ls}"` : ""} fill="${fill}">${esc(ch)}</text>`;
  });
  css += `@keyframes rise${id}{from{transform:translateY(${Math.round(size * 1.05)}px)}}`;
  const clip = `<clipPath id="${id}C"><rect x="0" y="${r(y - size * 1.02)}" width="1200" height="${r(size * 1.25)}"/></clipPath>`;
  return { css, defs: clip, body: `<g clip-path="url(#${id}C)">${body}</g>`, width: m.width };
}

export async function buildHero(config) {
  const W = 1200, H = 600, X = 48;
  const g = new Glyphs();
  let css = "", defs = "", body = "";

  defs += `<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>${grain()}`;

  // Top "nav" row with a drawn hairline.
  const navL = `${config.firstName} ${config.lastName}`.toUpperCase();
  const navC = config.role.toUpperCase();
  const navR = (config.company || config.location || `@${config.login}`).toUpperCase();
  g.add("mono500", navL + navC + navR);
  css += `.nav{animation:fadeIn 1s ${EASE} .1s both}.hair{transform-origin:0 50%;animation:growX 1.4s ${EASE} .2s both}`;
  body += `<g class="nav" fill="${CREAM}" font-weight="500" font-size="13" letter-spacing="2.4">
<text class="mono" x="${X}" y="52">${esc(navL)}</text>
<text class="mono" x="${W / 2}" y="52" text-anchor="middle">${esc(navC)}</text>
<text class="mono" x="${W - X}" y="52" text-anchor="end">${esc(navR)}</text></g>
<rect class="hair fb" x="${X}" y="74" width="${W - X * 2}" height="1" fill="${CREAM}" opacity=".45"/>`;

  // Giant name: sans first name, serif italic last name.
  const l1 = await riseLine(g, { text: config.firstName, key: "sans600", cls: "sans", x: X - 8, y: 318, size: 236, ls: -9, fill: CREAM, delay: 0.25, id: "a" });
  const l2 = await riseLine(g, { text: config.lastName, key: "serif", cls: "serif", x: 430, y: 524, size: 268, fill: CREAM, delay: 0.55, stagger: 0.08, id: "b" });
  if (X + l1.width > 700) console.warn(`! first name is ${Math.round(l1.width)}px wide`);
  if (430 + l2.width > W - 40) console.warn(`! last name is ${Math.round(l2.width)}px wide`);
  css += l1.css + l2.css;
  defs += l1.defs + l2.defs;
  body += l1.body + l2.body;

  // Intro block, top right.
  const IX = 760;
  const lab = "(00) — HELLO";
  g.add("mono500", lab);
  g.add("sans500", config.headline);
  g.add("serif", config.headlineAccent);
  const hw = (await measure("sans500", "that ", 30)).width;
  const words = config.headline.split(" ");
  const first = words.slice(0, -1).join(" ");
  const last = words.at(-1) + " ";
  g.add("sans500", first + last);
  const lw = (await measure("sans500", last, 30)).width;
  const aw = (await measure("serif", config.headlineAccent, 38)).width;
  css += `.intro{animation:fadeUp 1s ${EASE} 1s both}.ul{stroke-dasharray:1;animation:draw 1s ${EASE} 1.7s both}`;
  body += `<g class="intro"><text class="mono" x="${IX}" y="128" font-weight="500" font-size="13" letter-spacing="2.4" fill="${CREAM}" opacity=".75">${lab}</text>
<text class="sans" x="${IX}" y="178" font-weight="500" font-size="30" fill="${CREAM}">${esc(first)}</text>
<text class="sans" x="${IX}" y="218" font-weight="500" font-size="30" fill="${CREAM}">${esc(last)}<tspan class="serif" font-size="38">${esc(config.headlineAccent)}</tspan></text></g>
<path class="ul" pathLength="1" d="M${r(IX + lw)},228 C${r(IX + lw + aw * 0.3)},234 ${r(IX + lw + aw * 0.65)},222 ${r(IX + lw + aw + 4)},229" stroke="${C.canvas}" stroke-width="3" stroke-linecap="round"/>`;
  void hw;

  // Typing line under the intro.
  const TS = 17, TY = 278, adv = (await measure("mono400", "0", TS)).width;
  const tx0 = IX + adv * 2;
  const TYPE = 60, HOLD = 1700, DEL = 28, GAP = 420, DELAY = 1.8;
  const events = [], chars = [];
  let t = 0;
  config.typing.forEach((line, k) => {
    g.add("mono400", line);
    const L = [...line];
    const typedAt = (j) => t + (j + 1) * TYPE;
    const delStart = t + L.length * TYPE + HOLD;
    const goneAt = (j) => delStart + (L.length - j) * DEL;
    L.forEach((ch, j) => {
      chars.push({ ch, k, j, on: typedAt(j), off: goneAt(j) });
      events.push([typedAt(j), j + 1]);
    });
    for (let j = L.length - 1; j >= 0; j--) events.push([goneAt(j), j]);
    t = delStart + L.length * DEL + GAP;
  });
  const T = t, pct = (ms) => r((ms / T) * 100, 3);
  g.add("mono500", ">");
  body += `<g class="intro"><text x="${IX}" y="${TY}" class="mono" font-weight="500" font-size="${TS}" fill="${C.canvas}">&gt;</text>`;
  chars.forEach(({ ch, k, j, on, off }, i) => {
    if (ch === " ") return;
    css += `.c${i}{opacity:${k === 0 ? 1 : 0};animation:k${i} ${T}ms step-end ${DELAY}s infinite both}@keyframes k${i}{0%{opacity:0}${pct(on)}%{opacity:1}${pct(off)}%{opacity:0}}`;
    body += `<text class="mono c${i}" x="${r(tx0 + j * adv)}" y="${TY}" font-size="${TS}" fill="${CREAM}">${esc(ch)}</text>`;
  });
  const frames = ["0%{transform:translateX(0)}", ...events.map(([ms, n]) => `${pct(ms)}%{transform:translateX(${r(n * adv)}px)}`)].join("");
  css += `.caret{transform:translateX(${r([...config.typing[0]].length * adv)}px);animation:caret ${T}ms step-end ${DELAY}s infinite both}@keyframes caret{${frames}}
.blink{animation:blink 1.05s steps(1) infinite}@keyframes blink{50%{opacity:0}}`;
  body += `<g class="caret"><rect class="blink" x="${r(tx0 + 1)}" y="${TY - TS + 2}" width="${r(adv - 1)}" height="${TS + 3}" fill="${CREAM}"/></g></g>`;

  // Rotating seal in the empty lower-left, overlapping the poster grid.
  const s = seal({ cx: 206, cy: 432, rad: 88, text: config.sealLong, glyphs: g, size: 13, duration: 26, fill: C.canvas });
  defs += s.defs;
  css += s.css + `.sealIn{animation:sealIn 1.2s ${EASE} .9s both}@keyframes sealIn{from{opacity:0;transform:scale(.6) rotate(-40deg)}}`;
  body += `<g class="sealIn" style="transform-origin:206px 432px">${s.body}</g>`;

  // Ticker band.
  const tk = await ticker(g, ["Next.js", "React", "TypeScript", "GSAP", "Lenis", "Tailwind CSS", "Framer Motion", "Three.js"], {
    y: H - 56, h: 56, size: 22, bg: C.canvas, fg: CREAM, star: C.redBright, pxPerSec: 55, W,
  });
  css += tk.css;

  css += `
@keyframes fadeIn{from{opacity:0}}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}}
@keyframes growX{from{transform:scaleX(0)}}
@keyframes draw{from{stroke-dashoffset:1}}`;

  const name = `${config.firstName} ${config.lastName}`;
  return svgDoc({
    width: W,
    height: H,
    title: `${name}: ${config.role}`,
    desc: `${config.headline} ${config.headlineAccent} ${config.typing.join(". ")}.`,
    glyphs: g,
    css,
    body: `<defs>${defs}</defs><g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="${C.red}"/>
${body}${tk.body}
<rect width="${W}" height="${H}" fill="url(#grain)" pointer-events="none"/></g>`,
  });
}
