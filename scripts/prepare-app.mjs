/*
 * Turns the upstream static export (upstream/out) into the app the extension serves (media/app):
 *   - fonts: the Google Fonts stylesheets are downloaded once into vendor/fonts and the pages
 *     point at local copies, so the canvas works offline;
 *   - bridge: /__m3e/bridge.js is injected first in every page's <head>.
 * Upstream source is never edited. Usage:
 *   node scripts/prepare-app.mjs [--build]   (--build runs the upstream build first)
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { convertUpstream } from "./zh-hant.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UPSTREAM = path.join(ROOT, "upstream");
const OUT = path.join(UPSTREAM, "out");
const APP = path.join(ROOT, "media", "app");
const FONT_CACHE = path.join(ROOT, "vendor", "fonts");

/** the stylesheets upstream links, and the local file each becomes */
const FONTS = [
  {
    name: "roboto",
    url: "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap",
    prefix: "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700",
    tail: "display=swap",
  },
  {
    name: "symbols",
    url: "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400..700,0..1,0&display=block",
    prefix: "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400..700,0..1,0",
    tail: "display=block",
  },
];
/* Google serves woff2 only to browsers it recognises */
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function ensureFonts() {
  fs.mkdirSync(FONT_CACHE, { recursive: true });
  for (const f of FONTS) {
    const cssFile = path.join(FONT_CACHE, `${f.name}.css`);
    if (fs.existsSync(cssFile)) continue;
    console.log(`downloading ${f.name} fonts`);
    let css = await (await fetch(f.url, { headers: { "User-Agent": UA } })).text();
    /* a variable font is one file listed under every weight: fetch each address once */
    const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))];
    for (const [i, url] of urls.entries()) {
      const file = `${f.name}-${i}${path.extname(new URL(url).pathname) || ".woff2"}`;
      const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
      fs.writeFileSync(path.join(FONT_CACHE, file), buf);
      css = css.replaceAll(url, `/__m3e/fonts/${file}`);
    }
    fs.writeFileSync(cssFile, css);
  }
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** rewrites one page or RSC payload; exported shape kept simple so it can be unit-tested */
export function rewrite(text, isHtml) {
  for (const f of FONTS) {
    const re = new RegExp(escapeRe(f.prefix) + `(?:(?:&amp;|&|\\\\u0026)${escapeRe(f.tail)})?`, "g");
    text = text.replace(re, `/__m3e/fonts/${f.name}.css`);
  }
  /* preconnect hints are left alone: they fetch nothing, and the inline RSC payload lists them
     too, so removing them from the HTML alone would make hydration see a different <head> */
  if (isHtml && !text.includes("/__m3e/bridge.js")) {
    text = text.replace(/<head>/, '<head><script src="/__m3e/bridge.js"></script>');
  }
  return text;
}

/** the upstream commit this extension is built and tested against; bump it on purpose */
export const UPSTREAM_REPO = "https://github.com/lnkiai/m3e-canvas.git";
export const UPSTREAM_COMMIT = "05619efc47e53e11476cd6b8869db42e50ae8f43";

function ensureUpstream() {
  if (!fs.existsSync(path.join(UPSTREAM, "package.json"))) {
    console.log(`cloning upstream at ${UPSTREAM_COMMIT.slice(0, 7)}`);
    fs.mkdirSync(UPSTREAM, { recursive: true });
    const git = (args) => execSync(`git ${args}`, { cwd: UPSTREAM, stdio: "inherit" });
    git("init -q");
    git(`remote add origin ${UPSTREAM_REPO}`);
    git(`fetch -q --depth 1 origin ${UPSTREAM_COMMIT}`);
    git("checkout -q FETCH_HEAD");
  }
  const head = execSync("git rev-parse HEAD", { cwd: UPSTREAM }).toString().trim();
  if (head !== UPSTREAM_COMMIT) console.warn(`warning: upstream/ is at ${head}, expected ${UPSTREAM_COMMIT}`);
}

/** Applies patches/*.patch to upstream/, each once. A patch that neither applies nor is
 *  already in place means upstream changed under it: stop rather than build something else. */
function applyPatches() {
  const dir = path.join(ROOT, "patches");
  if (!fs.existsSync(dir)) return;
  const quiet = (args) => {
    try {
      execSync(`git ${args}`, { cwd: UPSTREAM, stdio: "pipe" });
      return true;
    } catch {
      return false;
    }
  };
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".patch")).sort()) {
    const file = path.join(dir, name);
    if (quiet(`apply --reverse --check "${file}"`)) continue;
    if (!quiet(`apply --check "${file}"`)) throw new Error(`patch ${name} does not apply to upstream/ any more: update it by hand`);
    execSync(`git apply "${file}"`, { cwd: UPSTREAM, stdio: "inherit" });
    console.log(`applied ${name}`);
  }
}

async function main() {
  if (process.argv.includes("--build")) {
    ensureUpstream();
    applyPatches();
    /* the VS Code build speaks Traditional Chinese (Taiwan) where upstream has Simplified */
    console.log(`zh -> zh-Hant: ${convertUpstream(UPSTREAM)} files converted`);
    execSync("npm ci", { cwd: UPSTREAM, stdio: "inherit" });
    /* NODE_ENV=development (set machine-wide on some PCs) breaks `next build` prerendering */
    execSync("npm run build", { cwd: UPSTREAM, stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } });
    /* the MCP server an AI agent talks to, bundled into one file the extension ships */
    execSync("node packages/mcp/build.mjs", { cwd: UPSTREAM, stdio: "inherit" });
  }
  const mcp = path.join(UPSTREAM, "packages", "mcp", "dist", "server.mjs");
  if (!fs.existsSync(mcp)) throw new Error("upstream/packages/mcp/dist/server.mjs is missing: run with --build");
  fs.mkdirSync(path.join(ROOT, "media", "mcp"), { recursive: true });
  fs.copyFileSync(mcp, path.join(ROOT, "media", "mcp", "server.mjs"));
  if (!fs.existsSync(path.join(OUT, "index.html"))) {
    throw new Error("upstream/out is missing: run with --build, or `npm run build` in upstream/ with NODE_ENV=production");
  }
  await ensureFonts();

  fs.rmSync(APP, { recursive: true, force: true });
  fs.cpSync(OUT, APP, { recursive: true });
  fs.mkdirSync(path.join(APP, "__m3e", "fonts"), { recursive: true });
  fs.cpSync(FONT_CACHE, path.join(APP, "__m3e", "fonts"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "media", "bridge", "bridge.js"), path.join(APP, "__m3e", "bridge.js"));

  let changed = 0;
  for (const file of walk(APP)) {
    const ext = path.extname(file);
    if (ext !== ".html" && ext !== ".txt") continue;
    const before = fs.readFileSync(file, "utf8");
    const after = rewrite(before, ext === ".html");
    if (after !== before) {
      fs.writeFileSync(file, after);
      changed++;
    }
  }
  const left = walk(APP).filter((f) => /\.(html|txt)$/.test(f) && fs.readFileSync(f, "utf8").includes("fonts.googleapis.com/css"));
  if (left.length) throw new Error(`Google Fonts links left in: ${left.join(", ")}`);
  console.log(`media/app ready: ${changed} files rewritten`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
