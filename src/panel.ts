import * as crypto from "crypto";
import * as vscode from "vscode";
import { handleAppMessage } from "./messages";

/** Opens the canvas: a webview whose only content is an iframe on the local app server. */
export async function openCanvasPanel(appUrl: vscode.Uri): Promise<vscode.WebviewPanel> {
  /* in a remote window (SSH, WSL, Codespaces) the loopback port lives on the remote host */
  const external = await vscode.env.asExternalUri(appUrl);
  const origin = `${external.scheme}://${external.authority}`;

  const panel = vscode.window.createWebviewPanel("m3e.canvas", "M3E Canvas", vscode.ViewColumn.Active, {
    enableScripts: true,
    retainContextWhenHidden: true,
    localResourceRoots: [],
  });
  panel.webview.html = canvasHtml(external.toString(true), origin);
  panel.webview.onDidReceiveMessage((msg) => handleAppMessage(msg));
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
  window.addEventListener("message", (ev) => {
    if (ev.origin !== APP_ORIGIN) return;
    const d = ev.data;
    if (!d || d.source !== "m3e-app" || typeof d.type !== "string") return;
    vscode.postMessage(d);
  });
</script>
</body>
</html>`;
}
