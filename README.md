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

Create a production build with:

```sh
npm run build
npm run preview
```

## Current status

The first prototype includes the Phaser application shell, the agreed 18×24 Open Front map, PathFinding.js A* routing, a simulation-side unit record, and basic path-following movement for a test unit. Tap the blue unit, then tap a walkable tile to issue a move order.

This is **an early movement prototype, not yet a complete playable RTS**. Group selection, unit collision, combat, objectives, economy, AI, camera gestures and full mobile controls remain to be implemented.

Automated build workflow configuration has been added, but no successful build run has been observed yet. No physical iPhone test has been performed.
