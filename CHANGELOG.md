# Changelog

## 0.2.6 (2026-12-11)

- The GitHub link is removed from the canvas rail and the project list.

## 0.2.5 (2026-12-11)

- **Apple and WPF build targets** in the prompt panel, next to Android and Web. Apple asks for a native SwiftUI app for iPhone, iPad and Mac (SwiftData, Xcode archive); WPF asks for a .NET 8+ MVVM Windows desktop app (MaterialDesignInXamlToolkit, `dotnet publish`). A design whose screens are all Windows windows now defaults to WPF. The chosen target shows its name; the others are icons with a tooltip, so all four fit the panel.

## 0.2.4 (2026-12-11)

- **MCP server for AI agents, built in.** It is listed in VS Code's **MCP: List Servers** as *Claude App Canvas* and runs on VS Code's own Node, so agents inside VS Code can use it with nothing else installed. **Register MCP Server with Claude Code / Codex** (sidebar, editor title menu, Command Palette) adds it to Claude Code and Codex with their own `mcp add`; it needs Node.js 20 or later for them. The server stays at a fixed path, so an extension update needs no new registration.
- The links an agent hands back open in VS Code (`vscode://…/open#docz=…`): click one, choose where to save, and the design opens on the canvas.
- **Windows window frames**: next to Phone and Desktop, a third frame kind with a Windows 11 title bar (app name; minimize, maximize, close). Sizes 1366×768, 1920×1080, 1280×720, or **Custom** (640×480 – 3840×2160). Exported PNGs include the title bar, and the prompt asks for a resizable Windows desktop window.
- A light / dark button in the canvas toolbar.
- **Ask an AI** is removed from the canvas: designs are drawn by an agent through the MCP server.
- Display name is **Claude App Canvas** (the description still says it is not made by Anthropic).

## 0.2.3 (2026-12-11)

- The sidebar is now **Designs**: designs you opened lately (kept between sessions) and every `.m3e` in the workspace. Click one to open it on the canvas; hover for **Open as Text**, **Remove from Recent**; right-click for **Reveal in Explorer**. Title bar: new, open canvas, import, refresh, clear recent.
- A **Claude App Canvas** menu (logo icon) in every editor's title bar: open canvas, new design file, import; on a design also design mode, open as text and reveal.
- **Design mode** (Ctrl+Shift+\ on a design, or the full-screen button): the canvas fills the window; press again to restore.
- **Ctrl+Alt+M** opens the canvas from anywhere.
- Right-clicking a folder > **New Design File** creates `design.m3e` (then `design-2.m3e`, ...) right there, without a save dialog.
- `.m3e` files show their own icon in the Explorer; right-click offers **Open on Canvas** and **Open as Text** (opens as JSON).

## 0.2.2 (2026-12-11)

- An icon in the activity bar opens a **Start** view with buttons to open the canvas, create a design file and import a design; the same three actions are icon buttons in the view's title bar.
- A **Canvas** button (paint-can icon) in the status bar opens the canvas.
- **New Design File** is in the Explorer's right-click menu for folders.
- The GitHub repository is now `toperking/Claude-App-canvas-vscode` (the old address redirects).

## 0.2.1 (2026-12-11)

- Display name is now **Claude App Canvas**. Still an unofficial build of M3E Canvas; not made by Anthropic or by the M3E Canvas authors.

## 0.2.0 (2026-12-11)

- Designs are `.m3e` files: open one to edit it on the canvas; save, revert, dirty state and hot exit work as for any file. Pretty JSON, so git diffs it by line. A change on disk shows in an open canvas that has no unsaved work.
- New commands: **New Design File**, **Import Design** (share link, or a file exported from the web app).
- Interface in Traditional Chinese (Taiwan usage) or English, following VS Code's display language; Japanese and Korean removed.
- Extension ID is now `toperking.Claude-App-canvas-vscode`.

## 0.1.0 (2026-12-11)

- First preview. Command **M3E: Open Canvas** opens M3E Canvas (upstream commit 05619ef) in a VS Code tab.
- Works offline: the app and its fonts are bundled.
- Copying a prompt writes to the VS Code clipboard; external links open in the browser.
