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
- Tap-to-select individual units and drag-box multi-selection
- Swipe from a friendly unit to ground for a move order
- Swipe from a friendly unit to an enemy to designate an attack target (combat execution not implemented yet)
- Group move orders with distinct nearby destination slots
- Local spacing correction, including deterministic handling of exact overlaps
- Automated group-routing tests at 30, 50 and 80 logical units
- Strategic, command and tactical zoom presets (1× / 2× / 3×)
- Pinch zoom and two-finger camera pan
- Zoom anchored to the gesture midpoint

GitHub Actions has successfully run the movement tests and production build for the current prototype code.

This is **still an early movement prototype, not a complete playable RTS**. Robust traffic/path conflict handling, combat, objectives, economy, AI, swipe attack/move orders, full mobile controls and real device testing remain outstanding. No physical iPhone test has been performed.
