import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { resolveRequestPath, contentType } from "../src/paths.ts";
import { safeExternalUrl } from "../src/urls.ts";
import { rewrite } from "../scripts/prepare-app.mjs";

const root = path.resolve("media/app");

test("request paths map onto the export like a static host", () => {
  assert.equal(resolveRequestPath(root, "/"), path.join(root, "index.html"));
  assert.equal(resolveRequestPath(root, "/projects/"), path.join(root, "projects", "index.html"));
  assert.equal(resolveRequestPath(root, "/index.txt?_rsc=1"), path.join(root, "index.txt"));
  assert.equal(resolveRequestPath(root, "/a%20b.js"), path.join(root, "a b.js"));
});

test("request paths never leave the root", () => {
  for (const p of ["/../package.json", "/..%2f..%2fpackage.json", "/%2e%2e/x", "/..\\..\\x", "/a%00.js", "/%E0%A4%A"]) {
    const r = resolveRequestPath(root, p);
    assert.ok(r === null || r.startsWith(root + path.sep), `${p} -> ${r}`);
  }
});

test("payloads are served as text/plain, as Next's export client expects", () => {
  assert.match(contentType("x/index.txt"), /^text\/plain/);
  assert.match(contentType("x.WOFF2"), /^font\/woff2/);
});

test("only web pages that are not the local server may open outside", () => {
  assert.equal(safeExternalUrl("https://github.com/lnkiai/m3e-canvas"), "https://github.com/lnkiai/m3e-canvas");
  assert.equal(safeExternalUrl("http://example.com/"), "http://example.com/");
  for (const bad of ["file:///C:/Windows/system32/calc.exe", "vscode://x", "ms-settings:", "javascript:alert(1)", "http://127.0.0.1:5000/", "http://localhost/", "http://[::1]/", "not a url"]) {
    assert.equal(safeExternalUrl(bad), null, bad);
  }
});

test("font stylesheets are pointed at local copies in every encoding", () => {
  const html = '<head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&amp;display=swap"/>';
  const rsc = '"href":"https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400..700,0..1,0&display=block"';
  const esc = '"https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700\\u0026display=swap"';
  const out = rewrite(html, true);
  assert.ok(out.includes("/__m3e/fonts/roboto.css") && !out.includes("googleapis"));
  assert.ok(out.startsWith('<head><script src="/__m3e/bridge.js"></script>'));
  assert.equal(rewrite(out, true), out, "rewriting twice changes nothing");
  assert.equal(rewrite(rsc, false), '"href":"/__m3e/fonts/symbols.css"');
  assert.equal(rewrite(esc, false), '"/__m3e/fonts/roboto.css"');
});
