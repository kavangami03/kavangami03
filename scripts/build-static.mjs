// Builds the hand-made animated SVGs in assets/ and writes README.md.
// Everything is driven by profile.config.mjs. Run: npm run build

import * as icons from "simple-icons";
import { C, Glyphs, measure, svgDoc, cardBg, dotGrid, seal, esc, r, write } from "./lib.mjs";
import config from "../profile.config.mjs";
import { buildHero } from "./hero.mjs";

const EASE = "cubic-bezier(.22,.8,.24,1)";
const out = [];
const RAW = `https://raw.githubusercontent.com/${config.login}/${config.login}/output`;

/* -------------------------------------------------------- section titles */
async function title(slug, num, text, note) {
  const W = 1200, H = 120;
  const g = new Glyphs();
  const bg = cardBg(W, H, { radius: 24 });
  g.add("mono500", num);
  g.add("sans600", text);
  g.add("serif", note);
  const tw = (await measure("sans600", text, 44, -0.8)).width;
  const nw = (await measure("serif", note, 34)).width;
  const lineX = 112 + tw + 18 + nw + 30;
  const css = `.tl{transform-origin:0 50%;animation:growX 1.4s ${EASE} .2s both}@keyframes growX{from{transform:scaleX(0)}}
.tt{animation:fadeUp .8s ${EASE} both}@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}}
.star{transform-origin:1140px 62px;animation:spin 12s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`;
  const body = `<defs>${bg.defs}</defs>${bg.open}
<g class="tt"><text x="48" y="74" class="mono" font-weight="500" font-size="18" fill="${C.redText}">${esc(num)}</text>
<text x="112" y="76" class="sans" font-weight="600" font-size="44" letter-spacing="-0.8" fill="${C.ink}">${esc(text)}</text>
<text x="${r(112 + tw + 18)}" y="76" class="serif" font-size="34" fill="${C.muted}">${esc(note)}</text></g>
<rect class="tl fb" x="${r(lineX)}" y="61.5" width="${r(Math.max(0, 1108 - lineX))}" height="1" fill="${C.lineStrong}"/>
<path class="star" d="M1140,48 L1144,58 L1154,62 L1144,66 L1140,76 L1136,66 L1126,62 L1136,58 Z" fill="${C.redBright}"/>
${bg.close}`;
  out.push(write(`assets/title-${slug}.svg`, await svgDoc({ width: W, height: H, title: `${num} ${text}`, desc: note, glyphs: g, css, body })));
}

/* ------------------------------------------------------ toolbox marquee */
async function stack() {
  const W = 1200, H = 228, PH = 64, GAP = 16, IS = 26;
  const g = new Glyphs();
  const bg = cardBg(W, H);
  let css = "", body = "";
  const lenis = `<path d="M2,17 C7,3 12,3 13,13 S19,23 24,9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

  for (const [rowIdx, row] of config.stack.entries()) {
    let x = 0, pills = "";
    for (const item of row) {
      g.add("sans500", item.name);
      const tw = (await measure("sans500", item.name, 22)).width;
      const w = 24 + IS + 12 + tw + 28;
      const fg = item.hot ? C.ink : C.copy;
      const icon = item.icon ? icons[`si${item.icon[0].toUpperCase()}${item.icon.slice(1)}`] : null;
      if (item.icon && !icon) console.warn(`! unknown icon ${item.icon}`);
      const glyph = icon ? `<path d="${icon.path}" fill="currentColor"/>` : lenis;
      pills += `<g transform="translate(${r(x)},0)" color="${fg}"><rect width="${r(w)}" height="${PH}" rx="${PH / 2}" fill="${item.hot ? C.red : C.surface}" ${item.hot ? "" : `stroke="${C.line}"`}/>
<g transform="translate(24,${(PH - IS) / 2}) scale(${r(IS / 24, 4)})">${glyph}</g>
<text x="${24 + IS + 12}" y="${PH / 2 + 7.5}" class="sans" font-weight="500" font-size="22" fill="${fg}">${esc(item.name)}</text></g>`;
      x += w + GAP;
    }
    const setW = x;
    const copies = Math.ceil((W * 2) / setW) + 1;
    const y = 36 + rowIdx * (PH + 28);
    const dur = r(setW / 38, 1);
    const dir = rowIdx % 2 ? `from{transform:translateX(-${r(setW)}px)}to{transform:translateX(0)}` : `to{transform:translateX(-${r(setW)}px)}`;
    css += `.row${rowIdx}{animation:row${rowIdx} ${dur}s linear infinite}@keyframes row${rowIdx}{${dir}}`;
    body += `<g transform="translate(0,${y})"><g class="row${rowIdx}">${Array.from({ length: copies }, (_, i) => `<g transform="translate(${r(i * setW)},0)">${pills}</g>`).join("")}</g></g>`;
  }
  const fade = `<linearGradient id="edge" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".08" stop-color="#fff"/><stop offset=".92" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="edgeM"><rect width="${W}" height="${H}" fill="url(#edge)"/></mask>`;
  const names = config.stack.flat().map((i) => i.name).join(", ");
  out.push(
    write(
      "assets/stack.svg",
      await svgDoc({
        width: W,
        height: H,
        title: "Toolbox",
        desc: names,
        glyphs: g,
        css,
        body: `<defs>${bg.defs}${fade}</defs>${bg.open}<g mask="url(#edgeM)">${body}</g>${bg.close}`,
      }),
    ),
  );
}

/* --------------------------------------------------------- contact card */
async function contact() {
  const { grain, ticker } = await import("./hero.mjs");
  const W = 1200, H = 470, X = 48, CREAM = C.ink;
  const g = new Glyphs();
  let css = "", defs = `<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>${grain()}`, body = "";
  const navL = "(04) — CONTACT", navR = `© ${new Date().getFullYear()} ${config.firstName.toUpperCase()} ${config.lastName.toUpperCase()}`;
  g.add("mono500", navL + navR);
  body += `<g class="fade" fill="${CREAM}" font-weight="500" font-size="13" letter-spacing="2.4"><text class="mono" x="${X}" y="52">${navL}</text>
<text class="mono" x="${W - X}" y="52" text-anchor="end">${esc(navR)}</text></g>
<rect class="hair fb" x="${X}" y="74" width="${W - X * 2}" height="1" fill="${CREAM}" opacity=".45"/>`;
  // Two giant lines: "Let's make it" / "move."
  const l1 = "Let's make it", l2 = config.headlineAccent;
  g.add("sans600", l1);
  g.add("serif", l2);
  const w1 = (await measure("sans600", l1, 128, -4)).width;
  if (X + w1 > 980) console.warn(`! contact line is ${Math.round(w1)}px`);
  const w2 = (await measure("serif", l2, 230)).width;
  const L2X = W - X - 40 - w2;
  defs += `<clipPath id="c1"><rect x="0" y="100" width="${W}" height="160"/></clipPath><clipPath id="c2"><rect x="0" y="230" width="${W}" height="230"/></clipPath>`;
  css += `.r1{animation:rise1 1.2s ${EASE} .15s both}@keyframes rise1{from{transform:translateY(150px)}}
.r2{animation:rise2 1.3s ${EASE} .4s both}@keyframes rise2{from{transform:translateY(240px)}}
.ul{stroke-dasharray:1;animation:draw 1s ${EASE} 1.2s both}@keyframes draw{from{stroke-dashoffset:1}}
.fade{animation:fadeIn 1s ${EASE} .2s both}.fade2{animation:fadeIn 1s ${EASE} .9s both}@keyframes fadeIn{from{opacity:0}}
.hair{transform-origin:0 50%;animation:growX 1.4s ${EASE} .2s both}@keyframes growX{from{transform:scaleX(0)}}`;
  body += `<g clip-path="url(#c1)"><text class="sans r1" x="${X - 6}" y="226" font-weight="600" font-size="128" letter-spacing="-4" fill="${CREAM}">${esc(l1)}</text></g>
<g clip-path="url(#c2)"><text class="serif r2" x="${r(L2X)}" y="420" font-size="230" fill="${CREAM}">${esc(l2)}</text></g>
<path class="ul" pathLength="1" d="M${r(L2X + 10)},440 C${r(L2X + w2 * 0.3)},452 ${r(L2X + w2 * 0.66)},430 ${r(L2X + w2 + 6)},442" stroke="${C.canvas}" stroke-width="5" stroke-linecap="round"/>`;
  // Links, bottom left (shown as text; the buttons below the card are the clickable ones).
  const links = Object.entries(config.links).filter(([, v]) => v).map(([k, v]) => (k === "email" ? v : v.replace(/^https?:\/\/(www\.)?/, "")));
  const lines = [`github.com/${config.login}`, ...links].slice(0, 4);
  g.add("mono500", "WHERE TO FIND ME");
  body += `<g class="fade2"><text class="mono" x="${X}" y="${318 - lines.length * 26 + 26}" font-weight="500" font-size="12" letter-spacing="2.2" fill="${CREAM}" opacity=".75">WHERE TO FIND ME</text>`;
  lines.forEach((l, i) => {
    g.add("mono400", l);
    body += `<text class="mono" x="${X}" y="${r(318 - lines.length * 26 + 56 + i * 26)}" font-size="16" fill="${CREAM}">${esc(l)}</text>`;
  });
  body += `</g>`;
  // Seal, top right.
  const s = seal({ cx: 1060, cy: 186, rad: 82, text: config.sealLong, glyphs: g, size: 13, duration: 26, id: "cseal" });
  defs += s.defs;
  css += s.css;
  body += `<g class="fade2">${s.body}</g>`;
  out.push(
    write(
      "assets/contact.svg",
      await svgDoc({
        width: W,
        height: H,
        title: `${l1} ${l2}`,
        desc: lines.join(", "),
        glyphs: g,
        css,
        body: `<defs>${defs}</defs><g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${C.red}"/>${body}<rect width="${W}" height="${H}" fill="url(#grain)"/></g>`,
      }),
    ),
  );
}

/* ------------------------------------------------------ contact buttons */
const LINK_META = {
  website: { label: "Website", icon: null },
  linkedin: { label: "LinkedIn", icon: null },
  email: { label: "Email", icon: "gmail" },
  x: { label: "X", icon: "x" },
};
async function buttons() {
  const made = [];
  for (const [key, value] of Object.entries(config.links)) {
    if (!value) continue;
    const g = new Glyphs();
    const label = LINK_META[key].label;
    g.add("sans500", label);
    const tw = (await measure("sans500", label, 22)).width;
    const W = Math.round(tw + 104), H = 64;
    const arrow = `<path d="M${W - 44},${H / 2 + 7} L${W - 30},${H / 2 - 7} M${W - 41},${H / 2 - 7} H${W - 30} V${H / 2 + 4}" stroke="${C.redText}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    const body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="${H / 2}" fill="${C.canvas}" stroke="${C.lineStrong}"/>
<circle cx="32" cy="${H / 2}" r="5" fill="${C.redBright}"/>
<text x="50" y="${H / 2 + 7.5}" class="sans" font-weight="500" font-size="22" fill="${C.ink}">${esc(label)}</text>${arrow}`;
    out.push(write(`assets/btn-${key}.svg`, await svgDoc({ width: W, height: H, title: label, glyphs: g, body })));
    made.push({ key, label, href: key === "email" ? `mailto:${value}` : value, w: Math.round(W * 0.62) });
  }
  return made;
}

/* -------------------------------------------------------------- README */
function readme(btns) {
  const a = config.about;
  const list = (xs) => `[${xs.map((x) => JSON.stringify(x)).join(", ")}]`;
  const contactHref = btns[0]?.href ?? `https://github.com/${config.login}?tab=repositories`;
  const btnRow = btns.length
    ? `\n<p align="center">\n${btns.map((b) => `  <a href="${b.href}"><img src="./assets/btn-${b.key}.svg" height="48" alt="${b.label}" /></a>`).join("\n")}\n</p>\n`
    : "";
  return `<!-- Generated by scripts/build-static.mjs from profile.config.mjs. Edit the config, then run npm run build. -->

<a href="https://github.com/${config.login}"><img src="./assets/hero.svg" width="100%" alt="${esc(`${config.firstName} ${config.lastName}, ${config.role}. ${config.headline} ${config.headlineAccent}`)}" /></a>

<img src="./assets/title-about.svg" width="100%" alt="01 About" />

${config.intro}

\`\`\`ts
const ${config.firstName.toLowerCase()} = {
  role: ${JSON.stringify(a.role)},
  stack: ${list(a.stack)},
  motion: ${list(a.motion)},
  standards: ${list(a.standards)},
  currently: ${JSON.stringify(a.currently)},
};
\`\`\`

<img src="./assets/title-toolbox.svg" width="100%" alt="02 Toolbox" />

<img src="./assets/stack.svg" width="100%" alt="${esc(config.stack.flat().map((i) => i.name).join(", "))}" />

<img src="./assets/title-activity.svg" width="100%" alt="03 Live activity" />

<a href="https://github.com/${config.login}?tab=overview"><img src="${RAW}/activity.svg" width="100%" alt="GitHub activity for ${config.login}: contributions, streaks, weekly activity and top languages, rebuilt daily" /></a>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${RAW}/snake-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="${RAW}/snake-light.svg" />
  <img src="${RAW}/snake-dark.svg" width="100%" alt="A snake eating the contribution graph" />
</picture>

<a href="${contactHref}"><img src="./assets/contact.svg" width="100%" alt="Let's make it move. Contact Kavan Gami." /></a>
${btnRow}`;
}

/* ----------------------------------------------------------------- run */
out.push(write("assets/hero.svg", await buildHero(config)));
await title("about", "01", "About", "who's behind the commits");
await title("toolbox", "02", "Toolbox", "what I build with");
await title("activity", "03", "Live activity", "rebuilt every day");
await stack();
await contact();
const btns = await buttons();
out.push(write("README.md", readme(btns)));
console.table(out);
