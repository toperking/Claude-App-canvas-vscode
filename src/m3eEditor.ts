import * as crypto from "crypto";
import * as vscode from "vscode";
import { Design, isDoc, parseDesign, serializeDesign } from "./m3eFile";
import { HostRequest, showApp } from "./panel";

/** One open `.m3e` file. `design` is what the canvas shows; `savedText` is the file as
 *  last read or written, in the extension's own spelling, so the two compare exactly. */
class M3eDocument implements vscode.CustomDocument {
  readonly webviews = new Set<vscode.Webview>();
  private watcher: vscode.FileSystemWatcher | undefined;

  constructor(
    readonly uri: vscode.Uri,
    public design: Design,
    public savedText: string,
  ) {}

  /** the project id the app knows this file by; distinct per file, so two open files never
   *  share the app's per-project lock and neither opens read-only */
  get projectId(): string {
    return "vsc-" + crypto.createHash("sha256").update(this.uri.toString()).digest("hex").slice(0, 20);
  }

  get text(): string {
    return serializeDesign(this.design);
  }

  get dirty(): boolean {
    return this.text !== this.savedText;
  }

  watch(onChange: () => void): void {
    if (this.uri.scheme !== "file") return;
    this.watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.joinPath(this.uri, ".."), this.uri.path.split("/").pop()!));
    this.watcher.onDidChange(onChange);
  }

  /** shows the design as it now is: the app reads it again from the start */
  reloadViews(): void {
    for (const w of this.webviews) void w.postMessage({ source: "m3e-ext", type: "reload" });
  }

  onDispose: (() => void) | undefined;

  dispose(): void {
    this.watcher?.dispose();
    this.onDispose?.();
  }
}

async function readText(uri: vscode.Uri): Promise<string> {
  if (uri.scheme === "untitled") return "";
  return new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
}

const encode = (text: string) => new TextEncoder().encode(text);

export class M3eEditorProvider implements vscode.CustomEditorProvider<M3eDocument> {
  static readonly viewType = "m3e.designFile";

  private readonly changed = new vscode.EventEmitter<vscode.CustomDocumentContentChangeEvent<M3eDocument>>();
  readonly onDidChangeCustomDocument = this.changed.event;

  /** the files open now, by URI; the integration tests reach them through test-only commands */
  readonly documents = new Map<string, M3eDocument>();

  /** `appUrl` starts the local server on first use */
  constructor(private readonly appUrl: () => Promise<vscode.Uri>) {}

  static register(appUrl: () => Promise<vscode.Uri>): { provider: M3eEditorProvider; registration: vscode.Disposable } {
    const provider = new M3eEditorProvider(appUrl);
    const registration = vscode.window.registerCustomEditorProvider(M3eEditorProvider.viewType, provider, {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: false,
    });
    return { provider, registration };
  }

  async openCustomDocument(uri: vscode.Uri, context: vscode.CustomDocumentOpenContext): Promise<M3eDocument> {
    /* after a crash or a hot exit the unsaved design is in the backup; the file still holds the saved one */
    const design = parseDesign(await readText(context.backupId ? vscode.Uri.parse(context.backupId) : uri));
    let savedText = serializeDesign(design);
    if (context.backupId) {
      try {
        savedText = serializeDesign(parseDesign(await readText(uri)));
      } catch {
        savedText = "";
      }
    }
    const doc = new M3eDocument(uri, design, savedText);
    doc.watch(() => void this.onDiskChange(doc));
    this.documents.set(uri.toString(), doc);
    doc.onDispose = () => this.documents.delete(uri.toString());
    return doc;
  }

  async resolveCustomEditor(document: M3eDocument, panel: vscode.WebviewPanel): Promise<void> {
    const id = encodeURIComponent(document.projectId);
    const base = await this.appUrl();
    const url = vscode.Uri.parse(`${base.toString(true).replace(/\/$/, "")}/?p=${id}&m3eHost=${id}`);
    document.webviews.add(panel.webview);
    const relay = await showApp(panel.webview, url, (req) => this.answer(document, req));
    panel.onDidDispose(() => {
      document.webviews.delete(panel.webview);
      relay.dispose();
    });
  }

  /** what the app's file-mode backend asks of the file */
  async answer(document: M3eDocument, req: HostRequest): Promise<unknown> {
    if (req.op === "load") return { doc: document.design.doc, before: document.design.before };
    if (req.op !== "write") throw new Error(`unknown request ${req.op}`);

    const doc = req.doc === null || isDoc(req.doc) ? req.doc : undefined;
    const before = req.before === null || isDoc(req.before) ? req.before : undefined;
    if (doc === undefined || before === undefined) throw new Error("the canvas sent something that is not a design");

    const wasNew = document.design.doc === null && !document.dirty;
    document.design = { doc, before };
    if (!document.dirty) return null;
    if (wasNew && document.uri.scheme === "file") {
      /* a new file's first write is the starting design the app fills in: keep it as the
         file's content rather than greet the author with an unsaved file */
      await this.write(document, document.uri);
      return null;
    }
    this.changed.fire({ document });
    return null;
  }

  private async write(document: M3eDocument, target: vscode.Uri): Promise<void> {
    const text = document.text;
    await vscode.workspace.fs.writeFile(target, encode(text));
    if (target.toString() === document.uri.toString()) document.savedText = text;
  }

  /** the file changed outside the canvas (git checkout, another editor): show it, unless
   *  the canvas holds unsaved work, which VS Code then reports as a conflict on save */
  private async onDiskChange(document: M3eDocument): Promise<void> {
    if (document.dirty) return;
    let design: Design;
    try {
      design = parseDesign(await readText(document.uri));
    } catch {
      return;
    }
    const text = serializeDesign(design);
    if (text === document.savedText) return;
    document.design = design;
    document.savedText = text;
    document.reloadViews();
  }

  saveCustomDocument(document: M3eDocument): Thenable<void> {
    return this.write(document, document.uri);
  }

  saveCustomDocumentAs(document: M3eDocument, destination: vscode.Uri): Thenable<void> {
    return this.write(document, destination);
  }

  async revertCustomDocument(document: M3eDocument): Promise<void> {
    document.design = parseDesign(await readText(document.uri));
    document.savedText = document.text;
    document.reloadViews();
  }

  async backupCustomDocument(document: M3eDocument, context: vscode.CustomDocumentBackupContext): Promise<vscode.CustomDocumentBackup> {
    await vscode.workspace.fs.writeFile(context.destination, encode(document.text));
    return {
      id: context.destination.toString(),
      delete: () => void vscode.workspace.fs.delete(context.destination).then(undefined, () => {}),
    };
  }
}
