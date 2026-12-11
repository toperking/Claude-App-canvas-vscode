import * as vscode from "vscode";
import { pushRecent } from "./recent";

const RECENT_KEY = "m3e.recent";
export const EDITOR_VIEW_TYPE = "m3e.designFile";

type Group = "recent" | "workspace";
export type Node = { kind: "group"; group: Group } | { kind: "file"; group: Group; uri: vscode.Uri };

/**
 * Sidebar tree: designs opened lately (kept across sessions) and every .m3e in the workspace.
 * When both are empty it returns nothing, so the view's welcome buttons show instead.
 */
export class DesignTree implements vscode.TreeDataProvider<Node>, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  private readonly subs: vscode.Disposable[] = [this.changed];
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly state: vscode.Memento) {
    const watcher = vscode.workspace.createFileSystemWatcher("**/*.m3e", false, true, false);
    this.subs.push(
      watcher,
      watcher.onDidCreate(() => this.refresh()),
      watcher.onDidDelete(() => this.refresh()),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.refresh()),
      vscode.window.tabGroups.onDidChangeTabs((e) => e.opened.forEach((t) => this.noteTab(t))),
    );
    vscode.window.tabGroups.all.forEach((g) => g.tabs.forEach((t) => this.noteTab(t)));
  }

  /** many file events arrive at once (git checkout, unzip): redraw once */
  refresh(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.changed.fire(), 150);
  }

  private noteTab(tab: vscode.Tab): void {
    if (tab.input instanceof vscode.TabInputCustom && tab.input.viewType === EDITOR_VIEW_TYPE) void this.addRecent(tab.input.uri);
  }

  private recent(): string[] {
    return this.state.get<string[]>(RECENT_KEY, []);
  }

  async addRecent(uri: vscode.Uri): Promise<void> {
    const next = pushRecent(this.recent(), uri.toString());
    if (next.join("\n") === this.recent().join("\n")) return;
    await this.state.update(RECENT_KEY, next);
    this.refresh();
  }

  async removeRecent(uri: vscode.Uri): Promise<void> {
    await this.state.update(RECENT_KEY, this.recent().filter((u) => u !== uri.toString()));
    this.refresh();
  }

  async clearRecent(): Promise<void> {
    await this.state.update(RECENT_KEY, []);
    this.refresh();
  }

  private async recentFiles(): Promise<vscode.Uri[]> {
    const uris = this.recent().map((u) => vscode.Uri.parse(u));
    const alive = await Promise.all(uris.map((u) => vscode.workspace.fs.stat(u).then(() => true, () => false)));
    return uris.filter((_, i) => alive[i]);
  }

  private async workspaceFiles(): Promise<vscode.Uri[]> {
    if (!vscode.workspace.workspaceFolders?.length) return [];
    const found = await vscode.workspace.findFiles("**/*.m3e", "**/{node_modules,.git}/**", 500);
    return found.sort((a, b) => vscode.workspace.asRelativePath(a).localeCompare(vscode.workspace.asRelativePath(b)));
  }

  async getChildren(node?: Node): Promise<Node[]> {
    if (!node) {
      const [r, w] = await Promise.all([this.recentFiles(), this.workspaceFiles()]);
      const groups: Node[] = [];
      if (r.length) groups.push({ kind: "group", group: "recent" });
      if (w.length) groups.push({ kind: "group", group: "workspace" });
      return groups;
    }
    if (node.kind === "file") return [];
    const files = node.group === "recent" ? await this.recentFiles() : await this.workspaceFiles();
    return files.map((uri) => ({ kind: "file", group: node.group, uri }));
  }

  getTreeItem(node: Node): vscode.TreeItem {
    if (node.kind === "group") {
      const item = new vscode.TreeItem(
        node.group === "recent" ? vscode.l10n.t("Recent") : vscode.l10n.t("In this workspace"),
        vscode.TreeItemCollapsibleState.Expanded,
      );
      item.id = node.group;
      item.iconPath = new vscode.ThemeIcon(node.group === "recent" ? "history" : "folder-library");
      item.contextValue = `m3eGroup.${node.group}`;
      return item;
    }
    const item = new vscode.TreeItem(node.uri, vscode.TreeItemCollapsibleState.None);
    item.id = `${node.group}:${node.uri.toString()}`;
    const rel = vscode.workspace.asRelativePath(node.uri, true);
    item.description = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : undefined;
    item.tooltip = node.uri.fsPath;
    item.contextValue = `m3eFile.${node.group}`;
    item.command = { title: vscode.l10n.t("Open"), command: "vscode.openWith", arguments: [node.uri, EDITOR_VIEW_TYPE] };
    return item;
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.subs.forEach((d) => d.dispose());
  }
}

/** a command may get a tree node, an Explorer Uri, or nothing (then: the active design tab) */
export function targetUri(arg: unknown): vscode.Uri | undefined {
  if (arg instanceof vscode.Uri) return arg;
  if (arg && typeof arg === "object" && (arg as Node).kind === "file") return (arg as { uri: vscode.Uri }).uri;
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  return input instanceof vscode.TabInputCustom && input.viewType === EDITOR_VIEW_TYPE ? input.uri : undefined;
}
