/*
 * Turns upstream's Chinese ("zh", Simplified) into Traditional Chinese with Taiwan usage
 * (OpenCC cn -> twp: 组件 -> 元件, 默认 -> 預設), in place, before the upstream build.
 *
 * Only text that is Chinese by position is touched, found in the syntax tree:
 *   - the value of a `zh:` property            { zh: "复制", ja: "コピー" }
 *   - the branch a `lang === "zh"` test picks  lang === "zh" ? "顶部" : ...
 *                                              if (lang === "zh") { ... }   case "zh": ...
 * Japanese shares many characters with Chinese, so converting whole files would damage it.
 * Converting twice changes nothing, so the script can run on every build.
 */
import fs from "node:fs";
import path from "node:path";
import OpenCC from "opencc-js";
import ts from "typescript";

const convert = OpenCC.Converter({ from: "cn", to: "twp" });

const isZh = (n) => n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && n.text === "zh";

/** for `a === "zh"` the branch that is Chinese when the test holds; for `!==`, when it fails */
function zhTest(expr) {
  if (!expr || !ts.isBinaryExpression(expr)) return null;
  const op = expr.operatorToken.kind;
  if (!isZh(expr.left) && !isZh(expr.right)) return null;
  if (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken) return "true";
  if (op === ts.SyntaxKind.ExclamationEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsToken) return "false";
  return null;
}

/** the parts of `file` that hold Chinese text, as syntax nodes */
function zhRegions(sf) {
  const regions = [];
  const visit = (n) => {
    if (ts.isPropertyAssignment(n) && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) && n.name.text === "zh") {
      regions.push(n.initializer);
    } else if (ts.isConditionalExpression(n)) {
      const t = zhTest(n.condition);
      if (t) regions.push(t === "true" ? n.whenTrue : n.whenFalse);
    } else if (ts.isIfStatement(n)) {
      const t = zhTest(n.expression);
      if (t === "true") regions.push(n.thenStatement);
      else if (t === "false" && n.elseStatement) regions.push(n.elseStatement);
    } else if (ts.isCaseClause(n) && isZh(n.expression)) {
      regions.push(...n.statements);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return regions;
}

/** the character ranges of literal text inside `node`: strings, template pieces, JSX text */
function textRanges(node, sf, out) {
  const walk = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      out.push([n.getStart(sf) + 1, n.getEnd() - 1]);
    } else if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n)) {
      out.push([n.getStart(sf) + 1, n.getEnd() - 2]); // ` ... ${   or   } ... ${
    } else if (ts.isTemplateTail(n)) {
      out.push([n.getStart(sf) + 1, n.getEnd() - 1]);
    } else if (ts.isJsxText(n)) {
      out.push([n.getStart(sf), n.getEnd()]);
    }
    ts.forEachChild(n, walk);
  };
  walk(node);
}

/** converts one source text; exported for the tests */
export function convertSource(text, fileName = "x.ts") {
  const kind = fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
  const ranges = [];
  for (const r of zhRegions(sf)) textRanges(r, sf, ranges);
  /* nested regions list the same literal twice: keep each range once, then edit from the end */
  const unique = [...new Map(ranges.map((r) => [r.join(":"), r])).values()].sort((a, b) => b[0] - a[0]);
  let out = text;
  for (const [s, e] of unique) {
    const before = out.slice(s, e);
    const after = convert(before);
    if (after !== before) out = out.slice(0, s) + after + out.slice(e);
  }
  return out;
}

function sources(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sources(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** converts upstream's app/, lib/ and components/ in place; returns how many files changed */
export function convertUpstream(upstream) {
  let changed = 0;
  for (const d of ["app", "lib", "components"]) {
    const dir = path.join(upstream, d);
    if (!fs.existsSync(dir)) continue;
    for (const file of sources(dir)) {
      const before = fs.readFileSync(file, "utf8");
      const after = convertSource(before, file);
      if (after !== before) {
        fs.writeFileSync(file, after);
        changed++;
      }
    }
  }
  return changed;
}
