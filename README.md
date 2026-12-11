# Claude App Canvas (Unofficial)

Sketch Material 3 Expressive screens in VS Code, save them as `.m3e` files in your workspace, and turn them into prompts for your AI coding tool. Interface in Traditional Chinese (Taiwan) or English.

在 VS Code 裡設計 Material 3 Expressive 畫面，存成工作區裡的 `.m3e` 檔，再轉成給 AI 寫程式用的提示詞。介面為繁體中文（台灣用語）或英文。

Claude App Canvas packages [M3E Canvas](https://github.com/lnkiai/m3e-canvas) by lnkiai so it runs inside VS Code, fully offline. **It is an unofficial community build**, not made or supported by Anthropic or by the M3E Canvas authors. Report problems with the extension here, not upstream.

## Use

| Command 命令 | What it does |
|---|---|
| **M3E: New Design File** 新增設計檔 | Creates a `.m3e` file and opens it on the canvas |
| *(open any `.m3e` file)* | Opens on the canvas. `Ctrl+S` saves, *Revert File* goes back, unsaved work survives a restart |
| **M3E: Import Design** 匯入設計 | Turns a share link (`#docz=` / `#doc=`) or a file exported from the web app into a `.m3e` file |
| **M3E: Open Canvas** 開啟畫布 | The canvas without a file: designs stay in the canvas's own browser storage, as on the website |

`.m3e` files are pretty-printed JSON, so `git diff` shows what changed. When a file changes on disk (a `git checkout`, say) and the canvas has no unsaved work, the canvas shows the new version.

Copying a prompt puts it on the VS Code clipboard. Links open in your browser.

## Languages 語言

The interface follows VS Code's display language: Chinese for `zh-*`, English otherwise. You can switch between the two in the canvas. Upstream's Simplified Chinese is converted to Traditional Chinese with Taiwan usage (OpenCC `cn → twp`) at build time; Japanese and Korean are not offered in this build.

## How it works

- The bundled app is served from a read-only server on `127.0.0.1` (loopback only, GET/HEAD only) and shown in a webview. Nothing is sent over the network; fonts are bundled.
- Two small patches to upstream (`patches/`): the app accepts a storage backend from the host page, which is how a canvas reads and writes its `.m3e` file; and the language list holds Chinese and English.
- Only `http`/`https` links that are not the local server are opened outside VS Code.

## Build from source

Needs Node 22 or 24 and git.

```sh
npm install
npm run prepare-app -- --build   # clones upstream at the pinned commit, patches, converts to Traditional Chinese, builds
npm test                         # unit tests
npm run test:integration         # runs VS Code (the installed one; VSCODE_PATH to choose)
npm run package                  # makes the .vsix
```

## Licence

MIT. Bundles M3E Canvas (MIT, © lnkiai), Roboto (OFL 1.1) and Material Symbols (Apache 2.0). Uses OpenCC data (Apache 2.0) at build time. See `LICENSE`, `NOTICE` and `licenses/`.
