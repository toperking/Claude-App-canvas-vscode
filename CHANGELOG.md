# Changelog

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
