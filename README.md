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

The first scaffold includes the Phaser application shell, the agreed 18×24 Open Front map data, and a PathFinding.js route-preview interaction.

This is **not yet a playable RTS**. Unit movement, selection groups, combat, objectives, economy, AI, camera gestures and mobile-specific controls are still to be implemented and tested.

No runtime build, browser test or physical iPhone test has been claimed yet.
