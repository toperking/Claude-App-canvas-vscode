import assert from "node:assert/strict";
import { test } from "node:test";
import zlib from "node:zlib";
import { designFromShareLink, parseDesign, serializeDesign, M3eFormatError } from "../src/m3eFile.ts";

const doc = { title: "Shop", groups: [], frames: [{ id: "f1", name: "Home", x: 0, y: 0 }] };

test("a design survives a round trip, and the same design gives the same text", () => {
  const text = serializeDesign({ doc, before: null });
  assert.deepEqual(parseDesign(text), { doc, before: null });
  assert.equal(serializeDesign(parseDesign(text)), text);
  assert.ok(!text.includes('"before"'), "no before key while there is no draft");
  assert.ok(text.endsWith("}\n") && text.split("\n").length > 5, "pretty-printed, so git diffs by line");
});

test("the draft's previous design is kept", () => {
  const before = { ...doc, title: "Old" };
  assert.deepEqual(parseDesign(serializeDesign({ doc, before })).before, before);
});

test("an empty file is a new design", () => {
  assert.deepEqual(parseDesign(""), { doc: null, before: null });
  assert.deepEqual(parseDesign("  \n"), { doc: null, before: null });
});

test("upstream exports open too", () => {
  assert.deepEqual(parseDesign(JSON.stringify(doc)).doc, doc);
  const backup = { kind: "m3e-canvas-projects", version: 1, exportedAt: 1, projects: [{ title: "Shop", createdAt: 1, updatedAt: 1, doc }] };
  assert.deepEqual(parseDesign(JSON.stringify(backup)).doc, doc);
  assert.throws(() => parseDesign(JSON.stringify({ ...backup, projects: [backup.projects[0], backup.projects[0]] })), /2 projects/);
});

test("what is not a design is refused, saying why", () => {
  assert.throws(() => parseDesign("{"), M3eFormatError);
  assert.throws(() => parseDesign('{"a":1}'), /not an M3E Canvas design/);
  assert.throws(() => parseDesign('{"kind":"m3e-canvas-file","version":99,"doc":null}'), /newer version/);
});

test("share links carry the design in either encoding", () => {
  const json = JSON.stringify(doc);
  const z = zlib.deflateRawSync(Buffer.from(json)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  assert.deepEqual(designFromShareLink(`https://lnkiai.github.io/m3e-canvas/#docz=${z}`), doc);
  assert.deepEqual(designFromShareLink(`https://x/#doc=${encodeURIComponent(json)}`), doc);
  assert.equal(designFromShareLink("https://x/"), null);
  assert.equal(designFromShareLink("https://x/#docz=!!!"), null);
});

test("a link from the bundled MCP server (vscode://…/open/#docz=) carries its design", () => {
  const doc = { title: "Agent", groups: [], frames: [{ id: "f1", name: "Home", x: 0, y: 0, device: "windows", w: 1366, h: 768 }] };
  const z = zlib.deflateRawSync(JSON.stringify(doc)).toString("base64url");
  /* what the URI handler gets: VS Code hands it the fragment alone */
  assert.deepEqual(designFromShareLink(`#docz=${z}`), doc);
  assert.deepEqual(designFromShareLink(`vscode://toperking.claude-app-canvas-vscode/open/#docz=${z}`), doc);
});
