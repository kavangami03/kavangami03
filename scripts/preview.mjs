// Local preview: lays README.md out like a GitHub profile page (dark theme)
// and saves a full-page screenshot to .preview/profile.png.
// Usage: npm run preview   (run `npm run build` and `npm run stats -- --out .preview/dist` first)

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { ROOT } from "./lib.mjs";
import config from "../profile.config.mjs";

const md = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
const RAW = `https://raw.githubusercontent.com/${config.login}/${config.login}/output/`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Tiny converter for this README: HTML blocks pass through, plain lines become
// paragraphs, the ```ts block becomes <pre>.
let html = "";
const blocks = md.replace(/<!--[\s\S]*?-->/g, "").split(/\n{2,}/);
for (const b of blocks) {
  const t = b.trim();
  if (!t) continue;
  if (t.startsWith("```")) html += `<pre><code>${esc(t.replace(/^```\w*\n|```$/g, ""))}</code></pre>`;
  else if (t.startsWith("<")) html += `<p>${t}</p>`;
  else html += `<p>${t}</p>`;
}
html = html
  .replaceAll(`${RAW}activity.svg`, "dist/activity.svg")
  .replace(/<picture>[\s\S]*?<\/picture>/, `<div class="snake">contribution snake appears here after the first GitHub Action run</div>`)
  .replaceAll('src="./assets/', `src="${pathToFileURL(path.join(ROOT, "assets")).href}/`);

const avatar = fs.existsSync(path.join(ROOT, "brand/avatar.png")) ? pathToFileURL(path.join(ROOT, "brand/avatar.png")).href : "";
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#0d1117;color:#e6edf3;font:16px/1.5 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
.wrap{max-width:1280px;margin:32px auto;display:grid;grid-template-columns:296px 1fr;gap:24px;padding:0 24px}
.side img{width:296px;height:296px;border-radius:50%;border:1px solid #30363d}
.side h1{margin:16px 0 0;font-size:24px}.side .login{color:#9198a1;font-size:20px;font-weight:300}
.box{border:1px solid #3d444d;border-radius:6px;padding:24px}
.box .file{font:12px ui-monospace,monospace;color:#9198a1;margin-bottom:16px}
.box p{margin:0 0 16px}.box img{max-width:100%;display:inline-block;vertical-align:middle}
pre{background:#151b23;border-radius:6px;padding:16px;font:13.6px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;overflow:auto;margin:0 0 16px}
.snake{border:1px dashed #3d444d;border-radius:6px;padding:28px;text-align:center;color:#9198a1;font-size:13px;margin-bottom:16px}
</style></head><body><div class="wrap">
<div class="side">${avatar ? `<img src="${avatar}">` : ""}<h1>${config.firstName} ${config.lastName}</h1><div class="login">${config.login}</div></div>
<div class="box"><div class="file">${config.login} / README.md</div>${html}</div></div></body></html>`;

const dir = path.join(ROOT, ".preview");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "profile.html"), page);
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await tab.goto(pathToFileURL(path.join(dir, "profile.html")).href);
// Browsers only animate images that are on screen, so make the window as tall
// as the page, reload, and let every card play its intro.
const height = await tab.evaluate(() => document.documentElement.scrollHeight);
await tab.setViewportSize({ width: 1280, height });
await tab.reload();
await tab.waitForTimeout(6000);
await tab.screenshot({ path: path.join(dir, "profile.png"), fullPage: true });
await browser.close();
console.log("Preview: .preview/profile.html and .preview/profile.png");
