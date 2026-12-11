import * as vscode from "vscode";
import { safeExternalUrl } from "./urls";

/**
 * Messages the bundled app sends through media/bridge/bridge.js. The webview has already
 * checked that they came from the app's origin, but their contents are still untrusted:
 * the app is third-party code, so validate before handing anything to VS Code.
 */
export type AppMessage =
  | { source: "m3e-app"; type: "clipboard"; text: string }
  | { source: "m3e-app"; type: "openExternal"; url: string };

export async function handleAppMessage(msg: unknown): Promise<void> {
  if (!msg || typeof msg !== "object") return;
  const m = msg as Partial<AppMessage> & { type?: unknown };

  switch (m.type) {
    case "clipboard":
      if (typeof m.text === "string") await vscode.env.clipboard.writeText(m.text);
      return;
    case "openExternal": {
      const raw = (m as { url?: unknown }).url;
      if (typeof raw !== "string") return;
      const url = safeExternalUrl(raw);
      if (url) await vscode.env.openExternal(vscode.Uri.parse(url));
      return;
    }
  }
}
