import * as crypto from "crypto";
import * as vscode from "vscode";
import { handleAppMessage } from "./messages";

/** a request the app's file-mode backend sends (see media/bridge/bridge.js) */
export type HostRequest = { type: "host"; op: string; reqId: number; [key: string]: unknown };
export type HostHandler = (req: HostRequest) => Promise<unknown>;

/** the app's language for VS Code's display language: zh (Traditional in this build) or en: the only two it offers */
export function appLang(vscodeLanguage: string): string {
  const l = vscodeLanguage.toLowerCase();
  return l.startsWith("zh") ? "zh" : "en";
}

/**
 * Fills a webview with the app: an iframe on the local server, plus a relay that passes the
 * app's messages to the extension and the extension's replies back into the iframe.
 * `onHost` answers the file-mode backend; without it the app keeps designs in IndexedDB.
 */
export async function showApp(webview: vscode.Webview, appUrl: vscode.Uri, onHost?: HostHandler): Promise<vscode.Disposable> {
  const withLang = new URL(appUrl.toString(true));
  withLang.searchParams.set("m3eLang", appLang(vscode.env.language));
  appUrl = vscode.Uri.parse(withLang.href);
  /* in a remote window (SSH, WSL, Codespaces) the loopback port lives on the remote host */
  const external = await vscode.env.asExternalUri(appUrl);
  const origin = `${external.scheme}://${external.authority}`;
  webview.options = { enableScripts: true, localResourceRoots: [] };
  webview.html = canvasHtml(external.toString(true), origin);
  return webview.onDidReceiveMessage(async (msg) => {
    if (msg?.type !== "host") return handleAppMessage(msg);
    const req = msg as HostRequest;
    if (!onHost) {
      void webview.postMessage({ source: "m3e-ext", reqId: req.reqId, ok: false, error: "no file is open here" });
      return;
    }
    try {
      const result = await onHost(req);
      void webview.postMessage({ source: "m3e-ext", reqId: req.reqId, ok: true, result });
    } catch (err) {
      void webview.postMessage({ source: "m3e-ext", reqId: req.reqId, ok: false, error: (err as Error).message });
    }
  });
}

/** Opens the canvas on its own, designs kept in the app's IndexedDB. */
export async function openCanvasPanel(appUrl: vscode.Uri): Promise<vscode.WebviewPanel> {
  const panel = vscode.window.createWebviewPanel("m3e.canvas", "M3E Canvas", vscode.ViewColumn.Active, {
    enableScripts: true,
    retainContextWhenHidden: true,
  });
  panel.onDidDispose((await showApp(panel.webview, appUrl)).dispose);
  return panel;
}

function canvasHtml(src: string, origin: string): string {
  const nonce = crypto.randomBytes(16).toString("base64");
  const csp = [
    "default-src 'none'",
    `frame-src ${origin}`,
    `script-src 'nonce-${nonce}'`,
    "style-src 'unsafe-inline'",
  ].join("; ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<style>
  html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; }
  iframe { border: 0; width: 100%; height: 100%; display: block; }
</style>
</head>
<body>
<iframe id="app" src="${src}" allow="clipboard-read; clipboard-write"></iframe>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const APP_ORIGIN = ${JSON.stringify(origin)};
  const frame = document.getElementById("app");
  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || typeof d !== "object") return;
    if (ev.origin === APP_ORIGIN && ev.source === frame.contentWindow) {
      if (d.source === "m3e-app" && typeof d.type === "string") vscode.postMessage(d);
    } else if (ev.origin !== APP_ORIGIN && d.source === "m3e-ext") {
      frame.contentWindow.postMessage(d, APP_ORIGIN);
    }
  });
</script>
</body>
</html>`;
}
