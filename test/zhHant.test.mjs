import assert from "node:assert/strict";
import { test } from "node:test";
import { convertSource } from "../scripts/zh-hant.mjs";

test("zh properties become Traditional Chinese with Taiwan words; Japanese is left alone", () => {
  const src = 'const t = { ja: "文字色と角丸", zh: "组件 默认 文字颜色", en: "x" };';
  const out = convertSource(src);
  assert.match(out, /zh: "元件 預設 文字顏色"/);
  assert.match(out, /ja: "文字色と角丸"/);
});

test("nested zh objects and template strings are converted", () => {
  const out = convertSource("const v = { zh: { filled: \"填充\", tonal: `色调 ${n} 项目` } };");
  assert.ok(out.includes('"填充"') && out.includes("`色調 ${n} 專案`"), out);
});

test("the branch a lang test picks is converted, the others are not", () => {
  const src = 'const a = lang === "ja" ? "顶部" : lang === "zh" ? "顶部" : "top";\nif (lang === "zh") { s = "圆角"; } else { s = "圆角"; }';
  const out = convertSource(src);
  assert.equal(out, 'const a = lang === "ja" ? "顶部" : lang === "zh" ? "頂部" : "top";\nif (lang === "zh") { s = "圓角"; } else { s = "圆角"; }');
});

test("switch cases and JSX text under zh are converted", () => {
  const out = convertSource('switch (l) { case "zh": return <b>复制提示词</b>; case "ja": return <b>复制</b>; }', "x.tsx");
  assert.ok(out.includes("<b>複製提示詞</b>") && out.includes("<b>复制</b>"), out);
});

test("converting twice changes nothing", () => {
  const once = convertSource('const t = { zh: "让 AI 来画" };');
  assert.equal(convertSource(once), once);
});
