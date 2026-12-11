import * as vscode from "vscode";
import { openCanvasPanel } from "./panel";
import { AppServer, startAppServer } from "./server";

const PORT_KEY = "m3e.appPort";
let server: AppServer | undefined;

async function ensureServer(context: vscode.ExtensionContext): Promise<AppServer> {
  if (server) return server;
  const root = vscode.Uri.joinPath(context.extensionUri, "media", "app").fsPath;
  server = await startAppServer(root, context.globalState.get<number>(PORT_KEY));
  /* the same port next time keeps the same origin, so the app's IndexedDB is found again */
  await context.globalState.update(PORT_KEY, server.port);
  return server;
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand("m3e.openCanvas", async () => {
      try {
        const s = await ensureServer(context);
        await openCanvasPanel(vscode.Uri.parse(`http://127.0.0.1:${s.port}/`));
      } catch (err) {
        vscode.window.showErrorMessage(`M3E Canvas could not start: ${(err as Error).message}`);
      }
    }),
    { dispose: () => void server?.close() }
  );
}

export function deactivate(): Promise<void> | undefined {
  return server?.close();
}
