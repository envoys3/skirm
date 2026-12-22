# SKIRM V2

A clean rebuild of SKIRM as a browser-based, mobile-first tactical RTS.

The original game remains on `main`. V2 development is isolated on the `v2` branch.

## Technology

- Phaser 4.3.0 for rendering, camera and input
- JavaScript modules
- Vite for local development and production builds
- PathFinding.js 0.4.18 for grid-based A* pathfinding

## Run locally

Requires a current Node.js LTS release.

```sh
npm install
npm run dev
```

Run movement tests and create a production build with:

```sh
npm test
npm run build
npm run preview
```

## Current status

The V2 movement prototype now includes:

- The agreed 18×24 Open Front map
- A* routing around impassable rocks and HQ tiles
- Six friendly test units and one enemy marker
- Tap-to-select individual units
- Drag-box selection for multiple friendly units
- Group move orders with distinct nearby destination slots
- Basic local spacing correction to reduce unit overlap
- Strategic, command and tactical zoom presets (1× / 2× / 3×)
- Pinch zoom and two-finger camera pan
- Zoom anchored to the gesture midpoint
- Strategic, command and tactical zoom presets (1× / 2× / 3×)
- Pinch zoom with two-finger pan
- Zoom anchored around the gesture midpoint, with preset buttons
- Automated tests for group destinations, path validity, movement completion and invalid replacement orders

GitHub Actions has successfully run the movement tests and production build for the current prototype commit.

This is **still an early movement prototype, not a complete playable RTS**. Robust traffic/path conflict handling, combat, objectives, economy, AI, swipe attack/move orders, full mobile controls and real device testing remain outstanding. No physical iPhone test has been performed.
