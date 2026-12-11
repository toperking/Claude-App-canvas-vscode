/* Runs inside VS Code (see run.mjs). The canvas in the webview cannot be reached from here,
   so the test-only commands stand in for its writes; everything else is VS Code's own. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vscode = require("vscode");

const exec = (...args) => vscode.commands.executeCommand(...args);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = (title) => ({ title, groups: [], frames: [{ id: "f1", name: "Home", x: 0, y: 0 }] });
const onDisk = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const tabDirty = () => vscode.window.tabGroups.activeTabGroup.activeTab?.isDirty;

async function until(check, what) {
  for (let i = 0; i < 50; i++) {
    if (await check()) return;
    await sleep(100);
  }
  assert.fail(`timed out waiting for ${what}`);
}

const cases = [];
const test = (name, fn) => cases.push({ name, fn });

const dir = () => vscode.workspace.workspaceFolders[0].uri.fsPath;

test("an upstream export opens unchanged and clean", async () => {
  const file = path.join(dir(), "a.m3e");
  fs.writeFileSync(file, JSON.stringify(doc("A")));
  const key = vscode.Uri.file(file).toString();
  await exec("vscode.openWith", vscode.Uri.file(file), "m3e.designFile");
  const st = await exec("m3e._test.state", key);
  assert.deepStrictEqual(st.design.doc, doc("A"));
  assert.strictEqual(st.dirty, false);

  await exec("m3e._test.write", key, doc("A"));
  assert.strictEqual((await exec("m3e._test.state", key)).dirty, false, "the same design again is no edit");
});

test("an edit makes the file dirty; save writes it and cleans it", async () => {
  const file = path.join(dir(), "a.m3e");
  const key = vscode.Uri.file(file).toString();
  await exec("m3e._test.write", key, doc("B"));
  assert.strictEqual((await exec("m3e._test.state", key)).dirty, true);
  await until(() => tabDirty() === true, "the tab to show unsaved work");

  await exec("workbench.action.files.save");
  await until(async () => (await exec("m3e._test.state", key)).dirty === false, "save");
  const saved = onDisk(file);
  assert.strictEqual(saved.kind, "m3e-canvas-file");
  assert.strictEqual(saved.version, 1);
  assert.strictEqual(saved.doc.title, "B");
  assert.ok(fs.readFileSync(file, "utf8").split("\n").length > 5, "pretty JSON, diffable by line");
});

test("revert brings back the saved design", async () => {
  const file = path.join(dir(), "a.m3e");
  const key = vscode.Uri.file(file).toString();
  await exec("m3e._test.write", key, doc("C"));
  await exec("workbench.action.files.revert");
  await until(async () => (await exec("m3e._test.state", key)).design.doc.title === "B", "revert");
  assert.strictEqual((await exec("m3e._test.state", key)).dirty, false);
});

test("a change on disk (git checkout) shows in the open file", async () => {
  const file = path.join(dir(), "a.m3e");
  const key = vscode.Uri.file(file).toString();
  fs.writeFileSync(file, JSON.stringify({ kind: "m3e-canvas-file", version: 1, doc: doc("D") }, null, 2));
  await until(async () => (await exec("m3e._test.state", key)).design.doc.title === "D", "the file to be read again");
  assert.strictEqual((await exec("m3e._test.state", key)).dirty, false);
});

test("a new empty file keeps the canvas's starting design without asking to save", async () => {
  const file = path.join(dir(), "new.m3e");
  fs.writeFileSync(file, "");
  const key = vscode.Uri.file(file).toString();
  await exec("vscode.openWith", vscode.Uri.file(file), "m3e.designFile");
  await exec("m3e._test.write", key, doc("Seed"));
  assert.strictEqual((await exec("m3e._test.state", key)).dirty, false);
  assert.strictEqual(onDisk(file).doc.title, "Seed");
});

exports.run = async () => {
  const failures = [];
  for (const c of cases) {
    try {
      await c.fn();
      console.log(`  ✔ ${c.name}`);
    } catch (err) {
      console.log(`  ✖ ${c.name}\n    ${err.message}`);
      failures.push(c.name);
    }
  }
  if (failures.length) throw new Error(`${failures.length} of ${cases.length} failed`);
};
