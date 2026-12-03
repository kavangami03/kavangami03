// Builds dist/activity.svg: contributions, streaks, a 52-week chart and top
// languages, drawn in the profile's own style. GitHub Actions runs it daily.
//
// Data: GitHub GraphQL when GH_TOKEN is set (Actions passes one), otherwise the
// public contribution calendar (handy for a local preview without a token).
// Usage: node scripts/build-stats.mjs [--out dist]

import fs from "node:fs";
import path from "node:path";
import { C, Glyphs, measure, svgDoc, cardBg, dotGrid, esc, r, ROOT } from "./lib.mjs";
import config from "../profile.config.mjs";

const LOGIN = process.env.PROFILE_LOGIN || config.login;
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
const outDir = path.resolve(ROOT, process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "dist");
const EASE = "cubic-bezier(.22,.8,.24,1)";
const UA = { "User-Agent": `${LOGIN}-profile-cards` };

/* --------------------------------------------------------------- data */
async function gql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { ...UA, Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GraphQL: ${res.status} ${JSON.stringify(json.errors ?? json.message)}`);
  return json.data;
}

const DAYS_Q = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
const YEAR_Q = `query($login:String!){user(login:$login){createdAt contributionsCollection{
  contributionCalendar{totalContributions}
  commitContributionsByRepository(maxRepositories:100){contributions{totalCount}
    repository{languages(first:8,orderBy:{field:SIZE,direction:DESC}){totalSize edges{size node{name}}}}}}}}`;

async function fromGraphQL() {
  const { user } = await gql(YEAR_Q, { login: LOGIN });
  const days = new Map();
  let from = new Date(user.createdAt);
  const now = new Date();
  while (from < now) {
    const to = new Date(Math.min(now, new Date(from).setUTCFullYear(from.getUTCFullYear() + 1)));
    const d = await gql(DAYS_Q, { login: LOGIN, from: from.toISOString(), to: to.toISOString() });
    for (const w of d.user.contributionsCollection.contributionCalendar.weeks)
      for (const day of w.contributionDays) days.set(day.date, day.contributionCount);
    from = to;
  }
  const langs = {};
  for (const { contributions, repository } of user.contributionsCollection.commitContributionsByRepository) {
    const total = repository.languages.totalSize || 0;
    if (!total) continue;
    for (const e of repository.languages.edges) langs[e.node.name] = (langs[e.node.name] ?? 0) + (e.size / total) * contributions.totalCount;
  }
  const lastYear = user.contributionsCollection.contributionCalendar.totalContributions;
  return { days, langs, lastYear, langBasis: "BY COMMITS", createdAt: user.createdAt };
}

async function fromPublicPages() {
  const user = await (await fetch(`https://api.github.com/users/${LOGIN}`, { headers: UA })).json();
  const days = new Map();
  for (let y = new Date(user.created_at).getUTCFullYear(); y <= new Date().getUTCFullYear(); y++) {
    const html = await (await fetch(`https://github.com/users/${LOGIN}/contributions?from=${y}-01-01&to=${y}-12-31`, { headers: UA })).text();
    const dateById = new Map([...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})" id="([^"]+)"/g)].map((m) => [m[2], m[1]]));
    for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
      const date = dateById.get(m[1]);
      const n = /^(\d[\d,]*) contribution/.exec(m[2]);
      if (date) days.set(date, n ? Number(n[1].replace(/,/g, "")) : 0);
    }
  }
  // The same "N contributions in the last year" number the profile shows.
  const recent = await (await fetch(`https://github.com/users/${LOGIN}/contributions`, { headers: UA })).text();
  const lastYear = Number((/([\d,]+)\s+contributions?\s+in the last year/.exec(recent)?.[1] ?? "").replace(/,/g, "")) || undefined;
  const repos = await (await fetch(`https://api.github.com/users/${LOGIN}/repos?per_page=100`, { headers: UA })).json();
  const langs = {};
  for (const repo of repos) if (repo.language && !repo.fork) langs[repo.language] = (langs[repo.language] ?? 0) + 1;
  return { days, langs, lastYear, langBasis: "BY REPOSITORIES", createdAt: user.created_at };
}

/* ------------------------------------------------------------ metrics */
function metrics({ days, lastYear: official }) {
  const today = new Date().toISOString().slice(0, 10);
  const list = [...days.entries()].filter(([d]) => d <= today).sort(([a], [b]) => (a < b ? -1 : 1));
  const total = list.reduce((s, [, n]) => s + n, 0);
  const yearAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const lastYear = official ?? list.filter(([d]) => d > yearAgo).reduce((s, [, n]) => s + n, 0);
  let longest = 0, run = 0;
  for (const [, n] of list) {
    run = n > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // Current streak: today may still be empty without breaking it.
  let current = 0;
  let i = list.length - 1;
  if (i >= 0 && list[i][0] === today && list[i][1] === 0) i--;
  for (; i >= 0 && list[i][1] > 0; i--) current++;
  // 52 weekly totals, oldest first, each starting on a Sunday.
  const weeks = [];
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay() - 51 * 7);
  for (let w = 0; w < 52; w++) {
    let sum = 0;
    const first = new Date(start.getTime() + w * 7 * 864e5);
    for (let d = 0; d < 7; d++) sum += days.get(new Date(first.getTime() + d * 864e5).toISOString().slice(0, 10)) ?? 0;
    weeks.push({ first, sum });
  }
  return { total, lastYear, longest, current, weeks };
}

/* ---------------------------------------------------------------- svg */
async function odometer(g, value, x, baseline, size, delay) {
  const text = value.toLocaleString("en-US");
  g.add("sans600", "0123456789,");
  let slot = 0;
  for (const d of "0123456789") slot = Math.max(slot, (await measure("sans600", d, size)).width);
  const comma = (await measure("sans600", ",", size)).width;
  const LH = Math.round(size * 1.15);
  let cx = x, css = "", body = "", k = 0;
  for (const ch of text) {
    if (ch === ",") {
      body += `<text x="${r(cx)}" y="${baseline}" class="sans" font-weight="600" font-size="${size}" fill="${C.ink}">,</text>`;
      cx += comma;
      continue;
    }
    const d = Number(ch);
    const id = `o${Math.round(x)}_${k++}`;
    const col = Array.from({ length: 20 }, (_, n) => `<text x="${r(cx + slot / 2)}" y="${baseline + n * LH}" text-anchor="middle" class="sans" font-weight="600" font-size="${size}" fill="${C.ink}">${n % 10}</text>`).join("");
    css += `.${id}{transform:translateY(-${(10 + d) * LH}px);animation:${id} ${r(1.5 + k * 0.12)}s ${EASE} ${delay}s both}@keyframes ${id}{from{transform:translateY(0)}}`;
    body += `<g class="${id}">${col}</g>`;
    cx += slot;
  }
  const clipId = `oc${Math.round(x)}`;
  return {
    css,
    width: cx - x,
    defs: `<clipPath id="${clipId}"><rect x="${x - 4}" y="${baseline - size}" width="${r(cx - x + 8)}" height="${r(size * 1.25)}"/></clipPath>`,
    body: `<g clip-path="url(#${clipId})">${body}</g>`,
  };
}

async function render(data, m) {
  const W = 1200, H = 600, X = 64, IW = 1072;
  const g = new Glyphs();
  const bg = cardBg(W, H);
  const dots = dotGrid(W, H, { cx: 0.9, cy: 0.05, rad: 0.5, id: "adots" });
  let css = "", defs = "", body = "";

  // Header
  const updated = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase();
  const left = `LIVE  ·  UPDATED ${updated}`;
  const right = `@${LOGIN}`;
  g.add("mono500", left + right);
  css += `.pulse{animation:pulse 1.6s ease-in-out infinite}@keyframes pulse{50%{opacity:.25}}`;
  body += `<circle class="pulse" cx="${X + 5}" cy="57" r="5" fill="${C.redBright}"/>
<text x="${X + 20}" y="62" class="mono" font-weight="500" font-size="14" letter-spacing="2" fill="${C.redText}">${esc(left)}</text>
<text x="${X + IW}" y="62" text-anchor="end" class="mono" font-weight="500" font-size="14" letter-spacing="1" fill="${C.muted}">${esc(right)}</text>`;

  // Tiles with rolling numbers
  const tiles = [
    ["CONTRIBUTIONS · 12 MO", m.lastYear, ""],
    ["ALL TIME", m.total, ""],
    ["CURRENT STREAK", m.current, m.current === 1 ? "day" : "days"],
    ["LONGEST STREAK", m.longest, m.longest === 1 ? "day" : "days"],
  ];
  const TW = (IW - 3 * 16) / 4, TY = 92, TH = 132;
  for (const [i, [label, value, unit]] of tiles.entries()) {
    const tx = X + i * (TW + 16);
    g.add("mono500", label);
    g.add("sans500", unit);
    const od = await odometer(g, value, tx + 26, TY + 100, 58, r(0.25 + i * 0.15));
    css += od.css + `.tile${i}{animation:fadeUp .8s ${EASE} ${r(0.1 + i * 0.1)}s both}`;
    defs += od.defs;
    body += `<g class="tile${i}"><rect x="${r(tx)}" y="${TY}" width="${r(TW)}" height="${TH}" rx="18" fill="${C.surface}" stroke="${C.line}"/>
<rect x="${r(tx + 26)}" y="${TY + 24}" width="18" height="3" rx="1.5" fill="${C.redBright}"/>
<text x="${r(tx + 52)}" y="${TY + 30}" class="mono" font-weight="500" font-size="12.5" letter-spacing="1.4" fill="${C.muted}">${esc(label)}</text>
${od.body}${unit ? `<text x="${r(tx + 26 + od.width + 10)}" y="${TY + 100}" class="sans" font-weight="500" font-size="20" fill="${C.muted}">${unit}</text>` : ""}</g>`;
  }

  // 52-week bar chart
  const CY = 262, CT = 300, CB = 438, CH = CB - CT;
  const chartLabel = "WEEKLY CONTRIBUTIONS  ·  LAST 52 WEEKS";
  g.add("mono500", chartLabel);
  body += `<text x="${X}" y="${CY + 8}" class="mono" font-weight="500" font-size="12.5" letter-spacing="1.4" fill="${C.muted}">${chartLabel}</text>`;
  const max = Math.max(1, ...m.weeks.map((w) => w.sum));
  const sorted = [...m.weeks.map((w) => w.sum)].filter(Boolean).sort((a, b) => a - b);
  const q = (p) => sorted[Math.floor(p * (sorted.length - 1))] ?? 0;
  const tone = (v) => (v === 0 ? C.surface2 : v >= q(0.9) ? C.redBright : v >= q(0.6) ? C.red : v >= q(0.3) ? C.redDeep : C.lineStrong);
  const step = IW / 52, bw = step - 5;
  let peak = null;
  m.weeks.forEach((w, i) => {
    const h = w.sum ? Math.max(4, (w.sum / max) * CH) : 3;
    const bx = X + i * step;
    if (w.sum === max && !peak) peak = { x: bx + bw / 2, y: CB - h, v: w.sum };
    css += `.w${i}{transform-origin:50% 100%;animation:growY .9s ${EASE} ${r(0.5 + i * 0.022)}s both}`;
    body += `<rect class="w${i} fb" x="${r(bx)}" y="${r(CB - h)}" width="${r(bw)}" height="${r(h)}" rx="${r(Math.min(4, bw / 2))}" fill="${tone(w.sum)}"/>`;
  });
  // Baseline, month labels, peak marker, scanning line.
  body += `<rect x="${X}" y="${CB + 6}" width="${IW}" height="1" fill="${C.line}"/>`;
  let lastMonth = -1;
  m.weeks.forEach((w, i) => {
    const mo = w.first.getUTCMonth();
    if (mo !== lastMonth && i > 0 && i < 51) {
      const name = w.first.toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
      g.add("mono400", name);
      body += `<text x="${r(X + i * step)}" y="${CB + 28}" class="mono" font-size="11.5" letter-spacing="1" fill="${C.muted}">${name}</text>`;
    }
    lastMonth = mo;
  });
  if (peak) {
    const label = `PEAK ${peak.v}`;
    g.add("mono500", label);
    const lw = (await measure("mono500", label, 12, 1)).width;
    const lx = Math.min(Math.max(peak.x - lw / 2 - 10, X), X + IW - lw - 20);
    css += `.peak{animation:fadeUp .6s ${EASE} 1.8s both}`;
    body += `<g class="peak"><rect x="${r(lx)}" y="${r(peak.y - 34)}" width="${r(lw + 20)}" height="24" rx="12" fill="${C.canvas}" stroke="${C.redBright}"/>
<text x="${r(lx + 10)}" y="${r(peak.y - 18)}" class="mono" font-weight="500" font-size="12" letter-spacing="1" fill="${C.ink}">${label}</text></g>`;
  }
  css += `.scan{animation:scan 7s linear 2.4s infinite both}@keyframes scan{0%{opacity:0;transform:translateX(0)}6%{opacity:1}94%{opacity:1}100%{opacity:0;transform:translateX(${IW}px)}}`;
  body += `<rect class="scan" x="${X}" y="${CT - 6}" width="1.5" height="${CH + 12}" fill="${C.redSoft}" opacity="0"/>`;

  // Languages
  const LY = 500;
  const entries = Object.entries(data.langs).sort((a, b) => b[1] - a[1]);
  const sum = entries.reduce((s, [, v]) => s + v, 0) || 1;
  const top = entries.slice(0, 5);
  const rest = entries.slice(5).reduce((s, [, v]) => s + v, 0);
  if (rest > 0) top.push(["Other", rest]);
  const tones = [C.redBright, C.redText, C.redSoft, C.copy, C.muted, C.faint];
  const langLabel = `TOP LANGUAGES  ·  ${data.langBasis}, 12 MO`;
  g.add("mono500", langLabel);
  body += `<text x="${X}" y="${LY}" class="mono" font-weight="500" font-size="12.5" letter-spacing="1.4" fill="${C.muted}">${esc(langLabel)}</text>`;
  defs += `<clipPath id="lbar"><rect x="${X}" y="${LY + 16}" width="${IW}" height="12" rx="6"/></clipPath>`;
  let lx = X, legendX = X;
  let bar = "", legend = "";
  for (const [i, [name, v]] of top.entries()) {
    const w = (v / sum) * IW;
    css += `.l${i}{transform-origin:0 50%;animation:growX .9s ${EASE} ${r(1.2 + i * 0.12)}s both}`;
    bar += `<rect class="l${i} fb" x="${r(lx)}" y="${LY + 16}" width="${r(Math.max(w - 3, 2))}" height="12" fill="${tones[i]}"/>`;
    lx += w;
    const pctTxt = `${name} ${Math.round((v / sum) * 100)}%`;
    g.add("mono400", pctTxt);
    legend += `<rect x="${r(legendX)}" y="${LY + 46}" width="10" height="10" rx="2" fill="${tones[i]}"/>
<text x="${r(legendX + 18)}" y="${LY + 56}" class="mono" font-size="13.5" fill="${C.copy}">${esc(pctTxt)}</text>`;
    legendX += 18 + (await measure("mono400", pctTxt, 13.5)).width + 28;
  }
  body += `<g clip-path="url(#lbar)"><rect x="${X}" y="${LY + 16}" width="${IW}" height="12" fill="${C.surface2}"/>${bar}</g>${legend}`;

  css += `@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}}
@keyframes growY{from{transform:scaleY(0)}}@keyframes growX{from{transform:scaleX(0)}}`;

  return svgDoc({
    width: W,
    height: H,
    title: `GitHub activity for ${LOGIN}`,
    desc: `${m.lastYear} contributions in the last 12 months, ${m.total} all time. Current streak ${m.current} days, longest ${m.longest} days. Top languages: ${top.map(([n, v]) => `${n} ${Math.round((v / sum) * 100)}%`).join(", ")}.`,
    glyphs: g,
    css,
    body: `<defs>${bg.defs}${dots.defs}${defs}</defs>${bg.open}${dots.body}${body}${bg.close}`,
  });
}

/* ---------------------------------------------------------------- run */
let data;
try {
  data = TOKEN ? await fromGraphQL() : await fromPublicPages();
} catch (err) {
  if (!TOKEN) throw err;
  console.warn(`GraphQL failed (${err.message}); using the public calendar instead.`);
  data = await fromPublicPages();
}
const m = metrics(data);
fs.mkdirSync(outDir, { recursive: true });
const svg = await render(data, m);
fs.writeFileSync(path.join(outDir, "activity.svg"), svg);
console.log(
  `activity.svg (${r(Buffer.byteLength(svg) / 1024, 1)} KB) · source ${TOKEN ? "GraphQL" : "public calendar"} · ` +
    `12 mo ${m.lastYear} · all time ${m.total} · streak ${m.current}/${m.longest} · langs ${Object.keys(data.langs).length}`,
);
