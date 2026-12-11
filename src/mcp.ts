import * as cp from "child_process";
import * as vscode from "vscode";
import { Doc, designFromShareLink } from "./m3eFile";

/** the server's name in Claude Code, Codex and VS Code's MCP list */
export const MCP_NAME = "m3e-canvas";
const PROVIDER_ID = "m3e.mcp";

/** links the agent hands back start here, so clicking one opens the design in this VS Code */
export const linkBase = (context: vscode.ExtensionContext) => `${vscode.env.uriScheme}://${context.extension.id.toLowerCase()}/open`;

const bundled = (context: vscode.ExtensionContext) => vscode.Uri.joinPath(context.extensionUri, "media", "mcp", "server.mjs");

/**
 * Copies the bundled server to the extension's storage, where its path stays the same from one
 * extension version to the next: Claude Code and Codex keep the path they were given, and
 * after an update they start the new server without being registered again.
 */
export async function stableServer(context: vscode.ExtensionContext): Promise<vscode.Uri> {
  const dir = vscode.Uri.joinPath(context.globalStorageUri, "mcp");
  const target = vscode.Uri.joinPath(dir, "server.mjs");
  const fresh = await vscode.workspace.fs.readFile(bundled(context));
  const old = await vscode.workspace.fs.readFile(target).then(
    (b) => b,
    () => undefined,
  );
  if (!old || Buffer.compare(Buffer.from(fresh), Buffer.from(old)) !== 0) {
    await vscode.workspace.fs.createDirectory(dir);
    await vscode.workspace.fs.writeFile(target, fresh);
  }
  return target;
}

/**
 * Lists the server in VS Code's own MCP servers (MCP: List Servers), for the agents inside
 * VS Code. It runs on VS Code's own Node (ELECTRON_RUN_AS_NODE), so nothing else is needed.
 * VS Code before 1.101 has no such list; there this does nothing.
 */
export function registerInVsCode(context: vscode.ExtensionContext): vscode.Disposable | undefined {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const api = vscode as any;
  if (typeof api.lm?.registerMcpServerDefinitionProvider !== "function" || typeof api.McpStdioServerDefinition !== "function") return;
  const version = String(context.extension.packageJSON.version ?? "");
  return api.lm.registerMcpServerDefinitionProvider(PROVIDER_ID, {
    provideMcpServerDefinitions: () => [
      new api.McpStdioServerDefinition(
        "Claude App Canvas",
        process.execPath,
        [bundled(context).fsPath],
        { ELECTRON_RUN_AS_NODE: "1", M3E_CANVAS_URL: linkBase(context) },
        version,
      ),
    ],
  });
}

/** opens vscode://<this extension>/open#docz=... : the design an agent made, saved and put on the canvas */
export function linkHandler(open: (doc: Doc) => Thenable<void> | Promise<void>): vscode.UriHandler {
  return {
    async handleUri(uri) {
      if (!/^\/open\/?$/.test(uri.path)) return;
      const doc = designFromShareLink(`#${uri.fragment}`);
      if (!doc) {
        vscode.window.showErrorMessage(vscode.l10n.t("That link does not carry an M3E Canvas design."));
        return;
      }
      await open(doc);
    },
  };
}

type Result = { ok: boolean; out: string };

/** a Windows .cmd shim (claude, codex, npx) only starts through the shell, so the arguments are quoted for it */
const quote = (a: string) => (process.platform === "win32" && /[\s"&|<>^()]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);

function run(command: string, args: string[]): Promise<Result> {
  return new Promise((resolve) => {
    cp.execFile(
      command,
      args.map(quote),
      { shell: process.platform === "win32", timeout: 60_000, windowsHide: true },
      (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout}${stderr}`.trim() || (err?.message ?? "") }),
    );
  });
}

type Agent = { id: "claude" | "codex"; label: string; add: (server: string, base: string) => string[]; remove: string[] };
const AGENTS: Agent[] = [
  {
    id: "claude",
    label: "Claude Code",
    add: (server, base) => ["mcp", "add", "--scope", "user", MCP_NAME, "-e", `M3E_CANVAS_URL=${base}`, "--", "node", server],
    remove: ["mcp", "remove", "--scope", "user", MCP_NAME],
  },
  {
    id: "codex",
    label: "Codex",
    add: (server, base) => ["mcp", "add", MCP_NAME, "--env", `M3E_CANVAS_URL=${base}`, "--", "node", server],
    remove: ["mcp", "remove", MCP_NAME],
  },
];

async function pickAgents(title: string): Promise<Agent[] | undefined> {
  const found = await Promise.all(AGENTS.map((a) => run(a.id, ["--version"])));
  const items = AGENTS.map((a, i) => ({
    label: a.label,
    description: found[i].ok ? found[i].out.split(/\r?\n/)[0] : vscode.l10n.t("not found on this computer"),
    picked: found[i].ok,
    agent: a,
    ok: found[i].ok,
  }));
  if (!items.some((i) => i.ok)) {
    vscode.window.showWarningMessage(vscode.l10n.t("Neither Claude Code nor Codex was found. Install one and make sure its command (claude, codex) runs in a terminal."));
    return;
  }
  const picked = await vscode.window.showQuickPick(
    items.filter((i) => i.ok),
    { title, canPickMany: true },
  );
  return picked?.map((p) => p.agent);
}

/** registers the server with Claude Code and Codex, as each one's own `mcp add` does it */
export async function registerWithAgents(context: vscode.ExtensionContext): Promise<void> {
  const agents = await pickAgents(vscode.l10n.t("Register the M3E Canvas MCP server with"));
  if (!agents?.length) return;
  const node = await run("node", ["--version"]);
  const major = Number(/^v(\d+)/.exec(node.out)?.[1] ?? 0);
  if (!node.ok || major < 20) {
    vscode.window.showErrorMessage(vscode.l10n.t("Claude Code and Codex start the server with Node.js 20 or later, which was not found. Install Node.js and try again."));
    return;
  }
  const server = (await stableServer(context)).fsPath;
  const base = linkBase(context);
  const done: string[] = [];
  const failed: string[] = [];
  for (const a of agents) {
    /* a server of the same name from before (another path, an older setting) is replaced */
    await run(a.id, a.remove);
    const r = await run(a.id, a.add(server, base));
    (r.ok ? done : failed).push(r.ok ? a.label : `${a.label}: ${r.out}`);
  }
  if (done.length) vscode.window.showInformationMessage(vscode.l10n.t("M3E Canvas MCP server registered with {0}. Restart it to use the server.", done.join(", ")));
  if (failed.length) vscode.window.showErrorMessage(vscode.l10n.t("Could not register: {0}", failed.join(" / ")));
}

export async function unregisterFromAgents(): Promise<void> {
  const agents = await pickAgents(vscode.l10n.t("Remove the M3E Canvas MCP server from"));
  if (!agents?.length) return;
  const results = await Promise.all(agents.map((a) => run(a.id, a.remove).then((r) => `${a.label}: ${r.ok ? "OK" : r.out}`)));
  vscode.window.showInformationMessage(results.join(" / "));
}
