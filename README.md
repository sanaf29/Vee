# Vee · Mochi edition

<img src="src/mochi.png" alt="Mochi, the Vee companion" width="160">

Vee is a floating macOS companion and shortcut launcher. Double-click Mochi to open a ring of apps and websites, then click a shortcut to launch it.

## Overview

**A little movement.** Mochi gently bobs and waves, pauses while dragged, and respects macOS Reduce Motion.

**Quick access.** The ring starts with ChatGPT, Claude, Cursor, Gemini, Perplexity and VS Code. Add, reorder or replace shortcuts in Settings.

**Make it yours.** Drag Mochi around the screen and adjust the appearance, sizes, colors, always-on-top behavior and optional login launch.

## Get started

Requirements: macOS 13 or newer, Node.js 24 with npm, and an internet connection for initial dependency and Electron downloads. Vee does not require an AI account or API key.

Get the source by cloning this repository or downloading and unzipping it. Keep the project folder together.

To build from source and install a copy on your Desktop, run `bash setup.sh --source` in the project folder. The script installs the locked dependencies, runs tests, packages and locally signs the app, then copies it to the Desktop and opens it. It stops if `Vee.app` already exists on the Desktop.

This personal build uses an ad hoc signature, not an Apple Developer ID signature or notarization. Generated builds and offline archives are not included in this repository.

Mochi appears near the bottom-right of the screen. Right-click for Settings, Reset position or Quit; reopen Vee from the Desktop.

## Customize

- Drag Vee while the ring is closed. The position is remembered. Near an edge the ring moves inward, then returns to your saved spot.
- Double-click again, press Escape, click a blank part of the ring or switch to another window to dismiss it.
- Choose the small gear beside Mochi or right-click Mochi and choose Settings. Add up to eight shortcuts. Use the arrows to reorder them clockwise from the top.
- For a website, enter the full HTTPS address. For a Mac app, choose Browse and select a trusted installed .app. Leave the icon on automatic for the app icon, or choose a symbol or emoji. Click Done, then Save changes.
- Default shortcuts check Applications, your user Applications folder and System Applications before trying the corresponding website. Cursor falls back to its product page. VS Code falls back to vscode.dev.
- Mochi gently bobs and waves, pausing while you drag. In Settings → Appearance, choose a size and click **Preview wave** to see it before saving. With macOS Reduce Motion enabled, Mochi stays still and the preview button is hidden.
- Appearance has four color choices, separate avatar and shortcut sizes, always-on-top and an opt-in login setting. The color is manual. Vee never reads your wallpaper or captures your screen.
- Settings are saved in ~/Library/Application Support/Vee/settings.json as plain text. Avoid links containing secrets. To uninstall, turn off login, quit Vee and move the app to Trash.

## Work in VS Code

The extension recommendation is OpenAI Codex (openai.chatgpt). Install it from Extensions, sign in and open the Codex icon. One useful first prompt is “Read README.md and run the tests. Explain how to change the Vee mascot and the default shortcuts.” The extension is optional.

For development, use the following commands in the project folder. The packages in `package-lock.json` come from the [npm registry](https://registry.npmjs.org/). The first Electron run or package step can also download the runtime from [Electron releases](https://github.com/electron/electron/releases).

```sh
npm ci
npm test
npm run build
npm run smoke
npm start
```

Quit the installed app before running a development copy. The smoke test uses an isolated profile and intercepts the file picker and shortcut launches. Both smoke and start rebuild the UI and clear `ELECTRON_RUN_AS_NODE` for the Electron process so they work from editor terminals.

Run `npm run package` to build a standalone app without installing it. Open `release/Vee-darwin-arm64/Vee.app` on Apple silicon or `release/Vee-darwin-x64/Vee.app` on Intel. The packager detects Apple silicon even under Intel Node. To choose an explicit target, use `npm run package -- arm64` or `npm run package -- x64`.

- src/main.tsx and src/style.css implement the launcher and settings.
- `src/mochi.png` and `assets/Vee.icns` are the matching avatar and Mac icon. The waving arm uses a clip path fitted to this pose in `src/style.css`. The earlier artwork remains in `src/vee.svg` and `assets/previous-Vee.icns`.
- electron/core.cjs holds defaults, validation and display geometry. Existing saved shortcuts override defaults.
- electron/main.cjs manages windows, settings, the native picker and app launches. electron/preload.cjs exposes the narrow renderer interface.
- package.mjs packages the compiled UI and Electron code. Each offline archive includes Electron's license and Chromium notices. The renderer notices are in public/NOTICE.txt.

## Mac checks

Before relying on login launch, try dragging to all corners, switching apps with the ring open, opening one installed app and one web link, and quitting and reopening to check saved shortcuts. Login launch, Finder behavior and real app handoff require a Mac to validate.
