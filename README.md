# M3E Canvas for VS Code (Unofficial)

Sketch Material 3 Expressive screens in a VS Code tab and turn them into prompts for your AI coding tool.

This extension packages [M3E Canvas](https://github.com/lnkiai/m3e-canvas) by lnkiai so it runs inside VS Code, fully offline. **It is an unofficial community build**, not made or supported by the M3E Canvas authors. Report problems with the extension here, not upstream.

## Use

1. Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`).
2. Run **M3E: Open Canvas**.

Copying a prompt puts it on the VS Code clipboard. Links in the app open in your browser.

## How it works

- The extension serves the bundled app from a read-only server on `127.0.0.1` (loopback only, GET/HEAD only), and shows it in a webview. Nothing is sent over the network; fonts are bundled.
- The app keeps your designs in the webview's IndexedDB. The extension reuses the same port each session so they are found again. **Saving designs as files in your workspace is planned and not in this version yet**: use the app's own export to keep a copy.
- Only `http`/`https` links that are not the local server are opened outside VS Code.

## Status

Version 0.1 is a preview: the canvas runs and copying prompts works. Planned: `.m3e` files with a custom editor, send-to-Claude-Code, API keys in VS Code SecretStorage, MCP integration, theme and language that follow VS Code.

## Build from source

Needs Node 22 or 24 and git.

```sh
npm install
npm run prepare-app -- --build   # clones upstream at the pinned commit, builds it, makes media/app
npm test
npm run package                  # makes the .vsix
```

## Licence

MIT. Bundles M3E Canvas (MIT, © lnkiai), Roboto (OFL 1.1) and Material Symbols (Apache 2.0). See `LICENSE`, `NOTICE` and `licenses/`.
