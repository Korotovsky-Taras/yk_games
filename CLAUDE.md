# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Kids' games ("Гульні Якуба Коласа"): Memory (Запамінанні), Puzzle (Пазлы) and Coloring (Размалёўка). The main target is a **Windows touchscreen** running the Electron desktop app. The same build is published to GitHub Pages (https://korotovsky-taras.github.io/yk_games/), and that site is also where installed desktop apps download updates from. PWA support was dropped on purpose; `public/sw.js` only exists to unregister service workers left by the old PWA version. UI text is in Belarusian, code comments are in Russian; keep to those conventions.

It is a single npm package with one Vite build: React 19, TypeScript, Tailwind v4 and Electron. All npm dependencies are `devDependencies` on purpose: Vite bundles the web code, and electron-builder would otherwise ship `dependencies` inside `app.asar`.

## Commands

- `npm run dev`: Vite dev server (browser).
- `npm run build`: builds `dist/` and writes `dist/bundle.json` (`scripts/bundle-manifest.mjs`).
- `npm run typecheck`, `npm test` (Vitest, unit and integration), `npm run check` (both).
- `npx vitest run src/games/puzzle`: run the tests of one folder; add `-t "<name>"` to run a single test.
- `npm run test:e2e`: builds, then runs Playwright e2e in real Electron (hidden window). Use `npx playwright test e2e/update.spec.ts` to run one file against the existing `dist/`.
- `npm run desktop`: runs Electron on the current `dist/` (build first).
- `npm run deploy`: check, build, publish `dist/` to `gh-pages`. This is how a new game version, e.g. new pictures, reaches installed apps.
- `npm run desktop:dist`: check, build, then the Windows installer `release/yk-games-setup-<version>.exe`. This works from macOS without wine.

`.github/workflows/ci.yml` runs typecheck, tests, build and e2e (xvfb). `desktop.yml` builds the installer on Windows for `v*` tags.

## Architecture

- **Games are plugins.** `src/games/registry.ts` lists every game: `id`, title, icon, and a lazy `Screen`. `src/app/App.tsx` builds the routes (`#/<id>/*`) and `MainMenu` builds the menu from that list. Adding a game means adding a folder under `src/games/` and one line in the registry. A game can declare its own nested routes, as memory does with `#/memory/game`.
- **Each game folder** contains:
  - `engine/`: pure TypeScript without React, with unit tests in `engine/__tests__`;
  - `components/`: UI pieces;
  - the screen component;
  - its own assets.

  Shared UI, hooks and helpers live in `src/shared/`.
- **Assets are discovered, not listed.** Pictures come from `import.meta.glob` over `pictures/` (puzzle, coloring) or `cards/` (memory). Dropping in a file adds it to the game. Files get content hashes and `assetsInlineLimit: 0` keeps them out of the JS bundle, so an update downloads only the files that changed.
- **Puzzle:** canvas engine.
  - `layout.ts`: grid and difficulty levels, ported from the old jigsaw.
  - `edges.ts`: tab shapes and `Path2D` outlines.
  - `board.ts`: positions, groups, snapping, rotation and the win check, all in world coordinates with no DOM.
  - `PuzzleEngine.ts`: pointer events, rendering, and view scaling on resize.
- **Coloring:** `engine/mask.ts` blocks painting over black outlines. `ColoringCanvas` draws a stroke on an overlay canvas and merges it through the mask when the stroke ends. Progress is saved per picture as PNG data URLs (`engine/storage.ts`), and the old pixel-map format is migrated on load.
- **Touch first.** Input handling is pointer-events only, with `touch-action: none` on the canvases. A tap (moving less than `TAP_DISTANCE`) rotates a puzzle piece. A Windows long-press fires `contextmenu`, so the puzzle rotates on `contextmenu` only when the last pointer was a mouse. Global CSS turns off text selection, image dragging and double-tap zoom, and `App` blocks the context menu. Test interactions with real touches (`e2e/app.ts`: `touchTap`/`touchDrag` through CDP `Input.dispatchTouchEvent`), not mouse clicks.
- **Desktop wrapper (`desktop/*.cjs`):**
  - `main.cjs` serves the active bundle through the `app://local/yk_games/...` protocol. Service workers are not allowed on that scheme.
  - `updater.cjs` is Electron-free and covered by tests. It picks the newest bundle among the one in the installer (`resources/bundle`) and the downloaded ones (`userData/bundles/<version>/`).
  - On startup it downloads a newer `bundle.json` version in the background. Only files whose sha256 changed are fetched, and each one is verified. The download goes into `<version>.tmp/` and the manifest is written last.
  - The "Абнавіць дадатак" button calls `window.desktop.update()` through `preload.cjs` and reloads into the new bundle.
  - Logs go to `userData/logs/main.log`. Ctrl+Shift+L saves them and Ctrl+Shift+I opens DevTools.
  - Environment variables: `YK_UPDATE_URL` sets the update server, `YK_USER_DATA` the data dir, and `YK_E2E` gives a hidden, windowed app for tests.
- `README.md` (in Russian) is the user-facing guide to the release flow: deploy, building the installer, and CI. Keep it in sync when those flows change.
- **Compatibility constraints:**
  - Keep `productName` ("YK Games") and `appId` unchanged. They decide the install location and the `userData` folder (downloaded bundles, saved coloring progress).
  - Keep `base: '/yk_games/'` and the `bundle.json` format, and keep `window.desktop.update()` working. Already-installed 1.0.0 wrappers update through them.
