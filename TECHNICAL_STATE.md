# SKIRM V2 — Technical State and Architecture

This document records the implementation state and engineering constraints. Update it after meaningful code changes and verification.

## Repository and branch safety

- Repository: https://github.com/envoys3/skirm
- V1 published page: https://envoys3.github.io/skirm/
- V1 remains on `main`; do not modify or deploy over it.
- V2 work is isolated on branch `v2`.
- Do not publish V2 to the V1 GitHub Pages site until an explicit deployment plan protects the existing V1.
- Project is an early prototype, not yet a complete playable RTS.

## Stack

- Phaser 4.3.0
- JavaScript ES modules
- Vite
- PathFinding.js 0.4.18
- Node.js test runner
- GitHub Actions workflow: `.github/workflows/v2-build.yml`
- Vite base path: `/skirm/` for the GitHub Pages project site.

## Main source layout

- `src/scenes/ArmySelectionScene.js`: pre-match composition selection UI and transition to battle.
- `src/systems/armySelection.js`: starting budget validation, composition mirroring and symmetric starting formations.
- `src/systems/armySelection.test.js`: starting composition and formation tests.
- `src/systems/ai.js`: Easy/Normal opponent purchasing, objective strategy and HQ threat response.
- `src/systems/ai.test.js`: deterministic AI decision tests.

- `src/main.js`: Phaser application bootstrap and input pointer configuration.
- `src/style.css`: page and game UI styling.
- `src/map/mapData.js`: tile map and map definitions.
- `src/systems/pathfinding.js`: A* grid routing.
- `src/systems/movement.js`: movement and group destination assignment.
- `src/systems/movement.test.js`: movement and camera/order tests.
- `src/systems/cameraControls.js`: zoom presets, clamping, anchored zoom and pinch pan math.
- `src/systems/orders.js`: move/attack order helpers.
- `src/systems/combat.js`: deterministic combat simulation.
- `src/systems/combat.test.js`: combat rule tests.
- `src/systems/hq.js`: HQ health, defensive weapons, unit HQ assault and match-result resolution.
- `src/systems/hq.test.js`: HQ weapon, unit assault, victory and timeout tests.
- `src/systems/objectives.js`: objective setup, capture/contest rules and objective income eligibility.
- `src/systems/objectives.test.js`: objective capture, contest, pause/resume and income eligibility tests.
- `src/systems/supply.js`: passive/objective Supply income and kill rewards.
- `src/systems/supply.test.js`: Supply income, contest suppression, reward and time-step tests.
- `src/systems/reinforcements.js`: purchases, simultaneous preparation timers, cancellation and spawn-slot selection.
- `src/systems/reinforcements.test.js`: queue, refunds, simultaneous timers and spawn retry tests.
- `src/units/unit.test.js`: spawn-protection countdown tests.
- `src/units/unit.js`: logical unit construction and initial class stats.
- `src/scenes/BattleScene.js`: Phaser battle scene, input, rendering and system integration.
- `index.html`: Vite entry page.
- `vite.config.js`: Vite config.
- `package.json`: scripts and dependencies.
- `.github/workflows/v2-build.yml`: CI install, test and build.

## Implemented and verified

- Pre-match army selection scene with a 70 Supply budget; any mix of infantry/guns/tanks is allowed, including zero of a type; unspent selection budget is discarded.
- Starting composition is validated in a pure system module; AI starting composition mirrors the player's exact counts.
- Starting formations use infantry forward, guns behind and tanks across the approaches, with the enemy formation mirrored 180 degrees.
- Battle starts with 30 Supply reserve per side, separate from the starting army selection budget.
- Easy/Normal AI uses its own 30 Supply reserve and the same queue, preparation and spawn rules as the player; no hidden income or free units.
- Easy AI has a 12-second purchase cadence and sends at most one defender to an immediate HQ threat; Normal has a 7-second cadence, chooses counters to the player's composition and can send up to three defenders (limited to one per threat).
- Both AI difficulties spread forces across objectives, prioritise neutral/player-held/contested points, and redirect only nearby defenders when the enemy HQ is under immediate threat.
- Army selection screen allows Easy or Normal difficulty; Easy is the default.

- Open Front 18×24 map in the prototype.
- A* routing using PathFinding.js; each search creates a fresh grid because pathfinding mutates node state.
- Diagonal movement with corner-cutting prevention.
- Group move orders assign distinct nearby reachable destination slots.
- Movement interpolation and local spacing correction; exact-overlap separation is deterministic.
- Automated routing benchmarks/tests include 30, 50 and 80 logical units.
- Tap select, drag-box select, swipe-to-ground move orders and swipe-to-enemy attack designation.
- Camera strategic/command/tactical zoom presets, pinch zoom and two-finger pan math.
- Combat data and deterministic combat tick:
  - infantry/gun/tank HP, weapon ranges and fire intervals;
  - damage matchup table;
  - designated target preference when in range;
  - bounded local target acquisition;
  - movement pause/resume around local engagements;
  - two-second gun deploy/pack-up states.
- Unit simulation includes alive/HP and combat state fields.
- HQ simulation: 1500 HP each, 5-tile defensive range, 1.5-second firing interval and class-specific damage.
- Explicit HQ assault orders: infantry deal 5 damage/1 second, guns 10 damage/2 seconds, tanks 40 damage/1.5 seconds. These are the approved first prototype values.
- Units must be within their own weapon range to damage a designated enemy HQ; attack orders hold position rather than chase. Guns deploy for two seconds before firing.
- Spawn-protected units cannot damage HQs. AI explicitly attacks the player HQ when in range.
- HQ automatically targets the nearest enemy unit in range; HQ destruction resolves victory/defeat immediately (simultaneous destruction is a draw).
- Scene renders distinct infantry (five small soldier figures), gun and tank silhouettes.
- Scene renders live health bars, short firing tracers and impact flashes; gun deployment has a small visual indicator.
- Latest verified code commit: `718a27c6b43f96f701edb7e5279bc318b6229d1e`.
- Latest verified GitHub Actions run: https://github.com/envoys3/skirm/actions/runs/51304157768
- That run completed successfully: automated tests and production build passed.

## Important implementation behavior

- The initial army selection screen requires at least one unit before deployment.
- Selection screen values use the currently proposed, unbalanced unit costs: infantry 10, gun 16, tank 24.

- Unit movement speed currently defaults to 2.6 tiles/sec.
- Scene caps frame delta to 0.05 seconds.
- Pathfinding path excludes the start tile.
- Combat is simulation-side, not yet a complete presentation layer.
- Attack orders hold position and do not chase a target outside range.
- Combat target acquisition is bounded to current weapon range.
- Unit health bars, infantry squad silhouettes, firing tracers and impact flashes are prototype presentation; casualty animation, projectiles, explosions and smoke remain unfinished.
- Battle scene creates player and enemy starting units from the pre-match composition; the enemy uses the same composition in a mirrored formation.
- Phaser rendering/input is integrated in `BattleScene.js`; simulation systems should remain testable as pure modules wherever practical.

## Known limitations / not yet implemented

- HQ assault values are approved prototype values but remain untested in a live browser/device match; balance may change after playtesting.
- The selection screen and battle flow have not been visually verified in a running browser or on a physical iPhone.

- The project is still an early prototype, not yet a complete playable RTS.
- Objective capture simulation is implemented: three central objectives, radius-two presence, fixed ten-second capture, contested pauses, progress persistence and objective-income eligibility.
- Scene displays objective ownership, contest state and capture progress.
- Supply balance starts at the proposed 30 reserve per side; passive income and uncontested objective income are implemented using proposed, untested rates.
- Unit kills award the proposed 30% purchase-cost reward. Player HUD displays whole-number Supply.
- Reinforcement purchase queue, proposed costs/prep times, full pre-spawn cancellation refund, multiple HQ-adjacent spawn slots and retry-when-blocked behavior are implemented.
- Player can purchase infantry/guns/tanks from the HUD; each visible queued item can be tapped to cancel for a full refund.
- Spawned reinforcements receive five seconds of protection, can move, and cannot deal or receive damage during protection.
- Player units can designate enemy HQs with the existing swipe-to-attack gesture. Only explicitly ordered units attack an HQ; ordinary target acquisition remains focused on enemy units.
- AI is deterministic and uses simple heuristics; it is not yet a sophisticated opponent and has not been playtested for difficulty balance. Its cadence/defender limits are initial tuning values, not approved final balance.
- Current five-soldier infantry icon is a simple prototype silhouette, not final animated soldiers or casualty rendering.
- Current tracers/impact flashes and health bars are prototype feedback; no animated projectiles, explosions or smoke yet.
- No robust dynamic traffic/deadlock/obstacle avoidance or automatic repathing.
- Camera initial fit behavior is prototype-only; revisit to ensure the map is not permanently shrunk to fit a phone.
- No physical iPhone/browser test has been performed.
- CI verifies automated Node tests and Vite build, not runtime visual correctness or real-device touch behavior.

## Engineering rules

- Keep gameplay simulation separate from Phaser presentation where practical.
- Add deterministic unit tests for game rules and edge cases.
- Do not claim runtime/device testing from a successful production build.
- Run the GitHub Actions workflow after meaningful code changes and inspect the latest run before reporting success.
- Keep docs in sync with the actual code and label untested values clearly.
- Do not silently change agreed design values.
- Preserve V1 `main`; all current development goes to `v2`.

## Next implementation priorities

1. Validate the selection-to-battle flow, HQ assault and Easy/Normal AI behavior in a running browser.
2. Improve combat presentation with casualty animation, projectiles, explosions and smoke.
3. Revisit mobile camera/map scale and conduct real iPhone testing.
