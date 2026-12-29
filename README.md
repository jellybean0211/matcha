# Kuro Matcha

A browser game about a black matcha cafe in a toy-brick city. You are the boss: your team runs the cafe, you decide where the money goes. Turn a profit and grow to 100 branches.

## Run

Needs Node 22.12 or later and a desktop browser with WebGL 2.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # one file: dist/index.html, opens straight from disk
```

The game saves in the browser after each purchase and each week. A file opened from disk and the dev server keep separate saves.

## Controls

Weeks run on their own. Spend at any time, also while the cafe is open.

| Input | Use |
|---|---|
| Tabs | Where the money goes: courses, wages, stock grade, upgrades, furniture, new cafes |
| `1×` to `8×` | Speed |
| Hold / Keep open | Stop the countdown to the next week |
| Mouse wheel | Zoom |
| Click a guest | Say hi. One star for the jar, once per guest |
| `Esc` | Close the panel, then pause |
| `P` | Pause |
| Click a piece in Decorate, then `R` / `Esc` | Move it between weeks, turn it, put it back |

## Tests

```
npm run typecheck
npm run test:e2e    # Playwright, needs Google Chrome installed
npm run balance     # simulates whole runs, fails when the pacing drifts
```

`/?fixture=empire-99` opens a prepared state and overwrites the save on the next purchase or week. Names are in `src/fixtures.ts`.

Rules: `docs/superpowers/specs/2026-12-27-matcha-cafe-design.md`. Code layout: `ARCHITECTURE.md`.
