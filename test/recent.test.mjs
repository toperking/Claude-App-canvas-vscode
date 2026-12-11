import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const { outputFiles } = await build({ entryPoints: ["src/recent.ts"], bundle: true, format: "esm", platform: "node", write: false });
const { pushRecent, freeName } = await import("data:text/javascript," + encodeURIComponent(outputFiles[0].text));

test("pushRecent puts the newest first and drops duplicates", () => {
  assert.deepEqual(pushRecent(["a", "b", "c"], "b"), ["b", "a", "c"]);
  assert.deepEqual(pushRecent([], "x"), ["x"]);
});

test("pushRecent keeps at most max entries", () => {
  assert.deepEqual(pushRecent(["a", "b", "c"], "d", 3), ["d", "a", "b"]);
});

test("freeName picks the first free design-N.m3e, ignoring case", () => {
  assert.equal(freeName(new Set()), "design.m3e");
  assert.equal(freeName(new Set(["Design.m3e", "design-2.m3e"])), "design-3.m3e");
});
