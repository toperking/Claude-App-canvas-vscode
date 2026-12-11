/* Starts VS Code with this extension and runs suite.cjs in it.
   Uses the VS Code installed here (VSCODE_PATH, or the default per-user install on Windows)
   rather than downloading one. */
import { runTests } from "@vscode/test-electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const exe =
  process.env.VSCODE_PATH ?? path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Microsoft VS Code", "Code.exe");
if (!fs.existsSync(exe)) throw new Error(`VS Code not found at ${exe}: set VSCODE_PATH`);

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "m3e-it-"));
const workspace = path.join(scratch, "ws");
fs.mkdirSync(workspace);

try {
  await runTests({
    vscodeExecutablePath: exe,
    extensionDevelopmentPath: root,
    extensionTestsPath: path.join(root, "test", "integration", "suite.cjs"),
    extensionTestsEnv: { M3E_TEST: "1" },
    launchArgs: [workspace, "--disable-extensions", `--user-data-dir=${path.join(scratch, "user")}`, "--disable-workspace-trust"],
  });
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
