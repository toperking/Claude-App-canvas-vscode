# Changelog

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
