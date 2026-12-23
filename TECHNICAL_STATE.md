## Latest implementation — Mobile HUD camera and wipe recovery (2026-12-23)

- Added a dedicated screen-space UI camera at zoom 1.0. The battlefield camera ignores HUD objects; the UI camera ignores battlefield objects. HUD rendering and pointer hit-testing therefore use the unzoomed viewport rather than battlefield zoom/scroll.
- HUD layout now uses the UI camera viewport dimensions and accounts for iOS safe-area top/bottom insets supplied through CSS environment variables.
- HUD elements include the top controls, timer, Supply/objective counters, reinforcement dock, queue controls, pause/result overlays and a new REGROUP AT HQ button. Dynamically spawned units and newly created queue controls are assigned to the appropriate camera.
- Added a REGROUP AT HQ action: selects surviving player units and orders them toward a defensive rally point near the player HQ. If no units survive, it tells the player to queue reinforcements.
- Added zero-unit comeback income: teams with no living combat units receive an additional 10 Supply/minute on top of the normal 3 Supply/minute. This applies symmetrically to player and AI and stops once a living unit exists. With no objectives, a wiped team earns 13 Supply/minute (10 Supply in about 46 seconds).
- Increased reinforcement spawn protection from 5 to 10 seconds and now prioritises the spawn row closest to the friendly HQ.
- Added automated tests for zero-unit income activation/deactivation and the revised spawn row/protection.
- Commits: HUD camera/regroup `9bfca764`, safe-area layout `be2909f8`, comeback income `c7e161f2`, safer spawning `3e47f19f`, tests `0d4c0bb4` and `7c9fdb4c`.
- **Verification status:** committed to `v2`, but not yet run through CI, browser runtime or physical iPhone testing. Do not describe the HUD coordinate fix or recovery tuning as verified until tested at 1×/2×/3× on a 390×844 device.
- V1 `main` was not modified. No deployment was triggered.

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
- `src/systems/ai.js`: single Normal opponent purchasing, objective strategy, HQ defence, opportunistic HQ assaults, retreat/regroup and composition adaptation.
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
- Normal AI uses its own 30 Supply reserve and the same queue, preparation and spawn rules as the player; no hidden income or free units.
- Normal AI has a 7-second purchase cadence, chooses counters to the player's composition, and can send up to three defenders against an immediate HQ threat (limited to one per threat).
- Normal AI spreads forces across objectives and launches opportunistic HQ assaults only when its estimated force is sufficient; it commits a minimum viable group while the remaining army continues other tasks.
- If an assault becomes unviable, the AI withdraws, regroups at a safe friendly objective or defensive position, redirects if that position becomes unsafe, and falls back toward its HQ if no safe objective exists.
- Retreating units continue moving toward their regroup point and may defend themselves against nearby attackers without deliberately kiting.
- The AI records enemy unit types responsible for assault losses and biases future reinforcement purchases toward counters after repeated evidence.
- Army selection has no difficulty selector; Normal is the only opponent for this release.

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
  - designated target priority, then nearest eligible target after destruction;
  - bounded local target acquisition;
  - movement pause/resume around local engagements, including self-defence during HQ assaults;
  - two-second gun deploy/pack-up states.
- Unit simulation includes alive/HP and combat state fields.
- HQ simulation: 1500 HP each, 5-tile defensive range, 1.5-second firing interval and class-specific damage.
- Explicit HQ assault orders: infantry deal 5 damage/1 second, guns 10 damage/2 seconds, tanks 40 damage/1.5 seconds. These are the approved first prototype values.
- Explicit HQ attack orders automatically path to a reachable firing position within the unit's own weapon range, then stop and fire; HQ tiles remain blocked. Guns deploy for two seconds before firing.
- Units on an HQ assault order can engage nearby enemy units and resume their HQ approach after combat.
- Spawn-protected units cannot damage HQs. AI explicitly attacks the player HQ when in range.
- HQ automatically targets the nearest enemy unit in range; HQ destruction resolves victory/defeat immediately (simultaneous destruction is a draw).
- Scene renders distinct infantry (five small soldier figures), gun and tank silhouettes.
- Scene renders live health bars, short firing tracers and impact flashes; gun deployment has a small visual indicator.
- Latest reinforcement HUD code commit: `1d5c970277556be1354bcf993c9efedf17b58532`.
- Latest V2 documentation commit: `b4e7a27a7b673db0dde009dc46bf8a2db3c83361`.
- Latest verified build check: https://github.com/envoys3/skirm/actions/runs/51325583953 — automated tests and production build passed.
- Latest preview deployment: https://github.com/envoys3/skirm/actions/runs/51325584064 — successful. V2 preview remains at https://envoys3.github.io/skirm/v2-preview/; the existing V1 homepage was rechecked and still serves its original content.

## Important implementation behavior

- Battle HUD now has a fixed top-left PAUSE control. Pause freezes the simulation and match timer; the menu offers Resume and Quit Match, with a second confirmation before abandoning the battle.
- Match completion now opens a full-screen results overlay showing Victory/Defeat/Draw, the result reason, both HQ health values and time remaining; Play Again returns to army selection.
- The results overlay and pause menu are implemented in code but have not yet been run through a browser/device playtest.

- The initial army selection screen requires at least one unit before deployment.
- Selection screen values use the currently proposed, unbalanced unit costs: infantry 10, gun 16, tank 24.

- Unit movement now uses class-specific prototype speeds: infantry 1.9, gun 1.55, tank 1.35 tiles/sec. These are initial tuning values and need playtesting.
- The battle loop no longer runs the separate per-frame spacing correction after path movement; that correction could push moving units away from their waypoints and contribute to visible stuttering. Units still wait when another living unit blocks the next step, then resume the same path when clear.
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
- Player can purchase infantry/guns/tanks from a fixed-screen bottom reinforcement dock; buttons have larger touch padding, explicit plus signs and prices, and dim when current Supply is insufficient. Each visible queued item can be tapped to cancel for a full refund.
- The reinforcement dock has a dark backing panel and is positioned above the bottom edge to reduce overlap with mobile browser/device safe areas. Queue labels sit immediately above it.
- Spawned reinforcements receive five seconds of protection, can move, and cannot deal or receive damage during protection.
- Player units can designate enemy HQs with the existing swipe-to-attack gesture. Only explicitly ordered units attack an HQ; ordinary target acquisition remains focused on enemy units. HQ attack orders approach firing range automatically.
- AI is deterministic and uses simple heuristics; it is not yet a sophisticated opponent and has not been playtested for difficulty balance. Its cadence/defender limits are initial tuning values, not approved final balance.
- Current five-soldier infantry icon is a simple prototype silhouette, not final animated soldiers or casualty rendering.
- Current tracers/impact flashes and health bars are prototype feedback; no animated projectiles, explosions or smoke yet.
- Movement waits when another living unit blocks the next movement step; it preserves the original path, resumes when clear and shows a BLOCKED label after two seconds. No automatic detours or repathing are performed; prolonged mutual deadlocks remain possible.
- Camera initial fit behavior is prototype-only; revisit to ensure the map is not permanently shrunk to fit a phone.
- No physical iPhone test has been performed. The first user playtest confirmed that combat feels good and the whole battlefield is visible, but reported that the reinforcement purchase affordance was not obvious; the bottom dock has since been made more prominent and redeployed. User confirmation of the revised dock on-device is still pending.
- Tank movement has been reported as 'laggy'; it is not yet clear whether this means slow movement speed or stuttering/blocking. Current unit creation gives all types the same default speed (2.6 tiles/sec), and movement uses unit-clearance blocking plus per-frame local spacing. Do not change tank speed or movement rules until the symptom is clarified.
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

1. Validate the selection-to-battle flow, HQ assault/retreat cycle and blocked-unit behaviour in a running browser.
2. Revisit mobile camera/map scale and conduct real iPhone testing.
3. Improve combat presentation with casualty animation, projectiles, explosions and smoke.
