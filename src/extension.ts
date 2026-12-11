import * as fs from "fs";
import * as vscode from "vscode";
import { M3eEditorProvider } from "./m3eEditor";
import { Design, M3eFormatError, designFromShareLink, parseDesign, serializeDesign } from "./m3eFile";
import { openCanvasPanel } from "./panel";
import { AppServer, startAppServer } from "./server";

const PORT_KEY = "m3e.appPort";
let server: Promise<AppServer> | undefined;

function appUrl(context: vscode.ExtensionContext): Promise<vscode.Uri> {
  server ??= (async () => {
    const root = vscode.Uri.joinPath(context.extensionUri, "media", "app").fsPath;
    const s = await startAppServer(root, context.globalState.get<number>(PORT_KEY));
    /* the same port next time keeps the same origin, so the app's IndexedDB is found again */
    await context.globalState.update(PORT_KEY, s.port);
    return s;
  })();
  return server.then((s) => vscode.Uri.parse(`http://127.0.0.1:${s.port}/`));
}

/** asks where to save a design, writes it there and opens it on the canvas */
async function saveAndOpen(design: Design, suggested: string): Promise<void> {
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
  const target = await vscode.window.showSaveDialog({
    defaultUri: folder ? vscode.Uri.joinPath(folder, suggested) : undefined,
    filters: { [vscode.l10n.t("M3E Canvas design")]: ["m3e"] },
  });
  if (!target) return;
  await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(serializeDesign(design)));
  await vscode.commands.executeCommand("vscode.openWith", target, M3eEditorProvider.viewType);
}

const fileName = (title: unknown) =>
  ((typeof title === "string" ? title : "").trim().replace(/[\\/:*?"<>|]+/g, "-").slice(0, 60) || "design") + ".m3e";

async function importDesign(): Promise<void> {
  const pick = await vscode.window.showQuickPick(
    [
      { label: `$(link) ${vscode.l10n.t("Share link")}`, description: vscode.l10n.t("a link with #docz= or #doc="), id: "link" },
      { label: `$(file) ${vscode.l10n.t("Exported file")}`, description: vscode.l10n.t("a project file or a one-project backup (.json)"), id: "file" },
    ],
    { title: vscode.l10n.t("Import an M3E Canvas design") },
  );
  if (!pick) return;
  if (pick.id === "link") {
    const link = await vscode.window.showInputBox({ title: vscode.l10n.t("Paste the share link"), ignoreFocusOut: true });
    if (!link) return;
    const doc = designFromShareLink(link.trim());
    if (!doc) {
      vscode.window.showErrorMessage(vscode.l10n.t("That link does not carry an M3E Canvas design."));
      return;
    }
    await saveAndOpen({ doc, before: null }, fileName(doc.title));
    return;
  }
  const [file] =
    (await vscode.window.showOpenDialog({ canSelectMany: false, filters: { [vscode.l10n.t("M3E Canvas export")]: ["json", "m3e"] } })) ?? [];
  if (!file) return;
  try {
    const design = parseDesign(fs.readFileSync(file.fsPath, "utf8"));
    await saveAndOpen(design, fileName(design.doc?.title));
  } catch (err) {
    vscode.window.showErrorMessage(vscode.l10n.t("Could not import: {0}", err instanceof M3eFormatError ? err.message : (err as Error).message));
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const url = () => appUrl(context);
  const editor = M3eEditorProvider.register(url);
  if (process.env.M3E_TEST) {
    /* integration tests stand in for the canvas, which they cannot reach inside the webview */
    context.subscriptions.push(
      vscode.commands.registerCommand("m3e._test.write", (uri: string, doc: unknown) =>
        editor.provider.answer(editor.provider.documents.get(uri)!, { type: "host", op: "write", reqId: 0, doc, before: null }),
      ),
      vscode.commands.registerCommand("m3e._test.state", (uri: string) => {
        const d = editor.provider.documents.get(uri);
        return d && { design: d.design, dirty: d.dirty };
      }),
    );
  }
  context.subscriptions.push(
    editor.registration,
    vscode.commands.registerCommand("m3e.openCanvas", async () => {
      try {
        await openCanvasPanel(await url());
      } catch (err) {
        vscode.window.showErrorMessage(vscode.l10n.t("M3E Canvas could not start: {0}", (err as Error).message));
      }
    }),
    vscode.commands.registerCommand("m3e.newDesignFile", () => saveAndOpen({ doc: null, before: null }, "design.m3e")),
    vscode.commands.registerCommand("m3e.importDesign", importDesign),
    statusButton(),
    // An empty tree: the view exists only to show its welcome buttons.
    vscode.window.registerTreeDataProvider("m3e.home", { getChildren: () => [], getTreeItem: (item: vscode.TreeItem) => item }),
    { dispose: () => void server?.then((s) => s.close()) },
  );
}

/** Always-visible shortcut in the status bar that opens the canvas. */
function statusButton(): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem("m3e.status", vscode.StatusBarAlignment.Right, 100);
  item.name = "Claude App Canvas";
  item.text = "$(paintcan) " + vscode.l10n.t("Canvas");
  item.tooltip = vscode.l10n.t("Open Claude App Canvas");
  item.command = "m3e.openCanvas";
  item.show();
  return item;
}

export async function deactivate(): Promise<void> {
  await (await server)?.close();
}
