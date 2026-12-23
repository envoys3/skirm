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

The V2 prototype now includes:

- The agreed 18×24 Open Front map
- A* routing around impassable rocks and HQ tiles
- Six friendly test units and one nearby enemy tank for combat testing
- Tap-to-select individual units and drag-box multi-selection
- Swipe from a friendly unit to ground for a move order
- Swipe from a friendly unit to an enemy to issue a hold-position attack order
- Infantry, gun and tank health, weapon ranges, fire intervals and matchup damage
- Distinct infantry squad, gun and tank silhouettes in the combat test scene
- Live health bars, brief firing tracers and impact flashes
- HQ health pools and automatic defensive weapons
- HQs target the nearest enemy in range, with type-based damage
- Five-minute match clock; at timeout, higher remaining HQ health percentage wins, equal percentages draw
- Three central objectives with presence-based capture and contest rules
- Capture progress pauses and resumes without decay; capture takes 10 seconds
- Objective ownership and capture progress are shown on the battlefield
- Supply accrues from passive income and uncontested owned objectives
- Unit kills award Supply based on the defeated unit's proposed purchase cost
- Player Supply balance is displayed in the HUD
- Infantry/gun/tank reinforcement purchases with simultaneous prep timers
- Queue cancellation gives a full refund before spawn
- Reinforcements spawn near their HQ with five seconds of invulnerability and cannot deal damage during protection
- Immediate victory/defeat when an HQ is destroyed
- Autonomous engagement of enemies inside weapon range, with movement orders resuming after combat
- Gun deployment and pack-up delays (2 seconds each)
- Combat simulation tests for target priority, range, cooldowns, damage, movement resumption and gun setup
- Group move orders with distinct nearby destination slots
- Local spacing correction, including deterministic handling of exact overlaps
- Automated group-routing tests at 30, 50 and 80 logical units
- Strategic, command and tactical zoom presets (1× / 2× / 3×)
- Pinch zoom and two-finger camera pan
- Zoom anchored to the gesture midpoint

GitHub Actions runs the automated movement/combat tests and production build on every push to `v2`.

This is **still an early prototype, not a complete playable RTS**. Robust traffic/path conflict handling, objective capture, economy, reinforcements, AI, HQ combat, full mobile controls and real device testing remain outstanding. No physical iPhone test has been performed.

## Project documentation

- [Game design specification](./DESIGN_SPEC.md) — agreed mechanics, controls and proposed balance values.
- [Technical state and architecture](./TECHNICAL_STATE.md) — source layout, implemented systems, limitations and engineering rules.
- [Project log and handover](./PROJECT_LOG.md) — latest checkpoint and next implementation task.

## V2 preview

A playable V2 preview is available at https://envoys3.github.io/skirm/v2-preview/. The V1 site remains separate at the root URL.

In-battle reinforcements are purchased from the bottom HUD.
