## Latest milestone — P0 mobile HUD and wipe-recovery fixes implemented (2026-12-23)

- User's 10-match playtest exposed HUD drift/hitbox mismatch at iPhone fit zoom, HUD disappearance at 2×/3×, and an unrecoverable zero-unit economy.
- Added a dedicated unzoomed UI camera. Main battlefield camera ignores HUD; UI camera ignores world objects. HUD positions and hit-testing now use the fixed viewport. Dynamically created reinforcement queue controls are also excluded from the battlefield camera; newly spawned units are excluded from the UI camera.
- Added CSS-backed iOS safe-area insets and applied them to top HUD controls and the bottom reinforcement dock.
- Added REGROUP AT HQ control to select surviving player units and order them to a rally point near HQ.
- Added +10 Supply/minute comeback income for either team while it has zero living units, on top of 3 Supply/minute passive income. At zero objectives this is 13 Supply/minute, enough for Infantry in about 46 seconds.
- Increased spawn protection to 10 seconds and prioritised the spawn row nearest the friendly HQ.
- Added tests for comeback income and spawn changes.
- Commits on `v2`: `9bfca764`, `c7e161f2`, `3e47f19f`, `0d4c0bb4`, `7c9fdb4c`, `be2909f8`, `3e2ec513`.
- Not yet CI-tested or runtime/device-tested. A local GitHub clone could not be obtained in this environment, so do not claim tests/build passed. No deployment was triggered; preview still serves the previous deployed build. V1 `main` untouched.

## Latest milestone — Movement tuning, pause/quit menu and end-of-match results (2026-12-23)

- User reported tanks intermittently stutter/freeze, infantry move too quickly, the end-of-match (EoM) screen is missing, and requested pause/quit controls.
- Removed the separate per-frame unit-spacing correction from the live battle update loop. It could nudge moving units sideways off their route after path movement; the agreed wait-when-blocked / resume-original-path rule remains.
- Set initial class movement speeds to infantry 1.9, gun 1.55 and tank 1.35 tiles/sec (infantry fastest, tanks slowest). These are prototype tuning values, not final balance.
- Added a top-left PAUSE control. The pause menu freezes simulation and match time, offers Resume and Quit Match, and asks for confirmation before abandoning a match.
- Added a full-screen EoM overlay for Victory/Defeat/Draw with result reason, both HQ health values, time remaining and a Play Again button returning to army selection.
- Added unit speed tests and retained existing blocked-movement tests.
- Code changes are committed on `v2`; no V1 files were changed.
- Not yet run through CI, a browser playtest or a physical iPhone test. Do not describe these changes as verified or deployed until those checks occur.
- A manual CI dispatch was attempted through the GitHub UI, but GitHub did not show Run workflow because `v2-build.yml` exists only on `v2`, not the default branch. Do not copy it to `main` merely to expose the button; that would touch the V1/default branch. A normal push would also trigger the separate preview deployment workflow, so no deployment was triggered.

# SKIRM V2 — Project Log and Handover

Use this file as the concise checkpoint when continuing in a new conversation. Add newest entries at the top.

## Latest milestone — First V2 playtest and reinforcement HUD revision (2026-12-23)

- User's first playtest feedback: combat feels good; the whole battlefield is visible; the in-battle purchase controls were not apparent; tank movement feels "laggy" (meaning still needs clarification).
- Source inspection found that the original reinforcement controls existed as small text buttons pinned close to the bottom edge, without a clear backing panel or strong purchase affordance.
- Reworked the battle HUD into a fixed-screen bottom reinforcement dock with a dark backing panel, clear "+ INF 10", "+ GUN 16", "+ TANK 24" labels, larger touch padding, and dimmed styling when Supply is insufficient. Queue labels remain tappable for cancellation.
- V2-only code commit: `1d5c970277556be1354bcf993c9efedf17b58532`.
- Added V2 preview/battle HUD notes to README in commit `b4e7a27a7b673db0dde009dc46bf8a2db3c83361`.
- Build check passed: https://github.com/envoys3/skirm/actions/runs/51325583953
- Preview deployment passed: https://github.com/envoys3/skirm/actions/runs/51325584064
- Preview URL: https://envoys3.github.io/skirm/v2-preview/
- Existing V1 homepage was rechecked after deployment and still serves its original content. No V1 source files were changed by this HUD revision.
- Revised purchase dock is deployed, but user confirmation on their phone is still pending. Browser automation could inspect the canvas visually but could not perform coordinate-based clicks on canvas controls.
- Tank movement remains unchanged pending clarification: does "laggy" mean too slow, or stuttering/freezing/being blocked? Current infantry, gun and tank default to the same 2.6 tiles/sec movement speed; unit-clearance blocking and spacing correction can make a unit wait behind traffic.

## Latest milestone — Normal AI assault cycle and movement congestion

- Removed Easy/Hard selection; the first release now uses one Normal AI ruleset.
- Normal AI still purchases through the shared Supply/reinforcement system and continues objective assignments while assessing HQ assault opportunities.
- AI estimates the force needed against nearby HQ defenders, commits only the minimum selected group, and leaves the rest of its army on other battlefield tasks.
- When an assault becomes unviable, survivors withdraw to a safe friendly objective/defensive position; the AI redirects if it becomes unsafe and falls back toward its HQ if no safe objective remains.
- Retreating units keep moving toward the regroup point and may engage nearby enemies under normal combat rules; they do not deliberately kite or chase.
- Regrouped units wait until sufficient strength is assembled before another assault. Repeated losses record the enemy unit types responsible and bias future purchases toward counters.
- Explicit HQ attack orders now automatically path to a reachable position within the unit's weapon range and stop to fire. HQ tiles remain impassable. HQ assault units can defend themselves against nearby enemies and resume their HQ approach afterwards.
- Combat now prioritises a designated target, then automatically switches to the nearest eligible enemy after that target is destroyed.
- Movement waits when another living unit blocks the next movement step, preserves the original route, resumes when clear and shows a small BLOCKED label after two seconds. No automatic rerouting is used.
- Automated tests have been added for HQ approach, target fallback, HQ assault self-defence, measured AI assaults, retreat/regroup, adaptation and blocked movement. CI status is recorded below after the latest run completes.
- Browser rendering and physical iPhone behaviour remain unverified.

## Current checkpoint — 2026-12-23

### Latest milestone: HQ assault and destruction damage
- Implemented the approved prototype HQ damage values: infantry 5 damage every 1 second; gun 10 every 2 seconds; tank 40 every 1.5 seconds.
- Player can designate an enemy HQ by swiping from a selected friendly unit to the HQ; attack orders are explicit and do not cause unlimited pursuit.
- Units only damage a designated enemy HQ while within their normal weapon range; they hold position outside range.
- Guns retain the existing two-second deployment requirement before firing at an HQ.
- Spawn-protected units cannot damage HQs. HQs at zero HP immediately resolve victory/defeat; existing timeout comparison remains.
- AI units explicitly attack the player HQ when it is within their weapon range; existing immediate-HQ-threat defence logic remains.
- Added tests for each unit's HQ damage, range, cooldown, gun deployment, spawn protection, dead HQs and AI HQ attack orders.
- Values are approved initial prototype balance and still need playtesting.


### Latest milestone: Easy / Normal AI opponent
- Added a deterministic AI controller that uses the same Supply balance and reinforcement queue as the player; it has no bonus income or hidden resources.
- Easy AI purchases less frequently and chooses the least represented unit type in its current force. It sends at most one unit to respond to an immediate threat near its HQ.
- Normal AI purchases more frequently and chooses counters to the player's current unit composition using the prototype counter triangle.
- Both difficulties distribute units across objectives, prioritise neutral/player-owned or contested objectives, and keep uncontested friendly objectives at lower priority.
- If player units enter the enemy HQ's defensive radius, the AI redirects only the nearest required defenders (within its difficulty limit) to respond.
- Added Easy/Normal selection to the pre-match screen; Easy is the default.
- AI decisions use existing proposed unit prices, preparation times and income. Those balance values remain untested.
- Added deterministic tests for purchasing, counter selection, objective distribution, HQ defence limits and insufficient Supply.
- CI verifies automated tests and the production build; no browser or physical iPhone runtime test has been performed.


### Latest milestone: pre-match army selection
- Added a portrait-first army selection screen before the battle scene.
- Player selects any mix of infantry (10), guns (16) and tanks (24) within a 70 Supply starting budget; any type may be zero and unused budget is discarded.
- Starting composition is validated by a pure system module and cannot exceed the budget.
- The AI receives an exact copy of the player's starting composition.
- Starting deployment uses a simple type-aware formation: infantry toward the front, guns behind, tanks spread across the approaches; enemy positions mirror the player's positions across the map.
- Battle reserve remains 30 Supply per side; the separate 70 Supply selection budget is not carried into the match.
- A match requires at least one starting unit to deploy.
- Automated tests cover budget limits, zero-count unit types, mirroring and unique formation positions.
- Selection UI and battle runtime have not yet been checked in a running browser or on a physical iPhone.


### Latest milestone: reinforcement queue and protected spawning
- Added player/AI-side purchase queues with proposed prices (infantry 10, gun 16, tank 24) and prep times (8/13/20 seconds).
- All queued preparation timers count down simultaneously.
- Player can tap an individual queue item to cancel it before spawn and receive a full refund.
- Ready units spawn in multiple valid positions near their own HQ; blocked queues wait and retry.
- Spawn slot checks avoid rocks, cover, HQ tiles and occupied positions; enemy proximity alone does not block a free slot.
- Spawned units receive five seconds of invulnerability, can move, and cannot deal or receive damage while protected.
- Added simple mobile purchase controls and queue labels to the battle HUD.
- Enemy purchases use the AI controller described in the latest milestone above; both sides use the same reinforcement queue and spawn rules.

### Latest milestone: Supply economy foundation
- Added per-team Supply balances, starting at the proposed 30 reserve.
- Added proposed passive income of 3 Supply/minute and objective income of 2.5 Supply/minute per owned uncontested objective.
- Added kill rewards at the proposed 30% of defeated unit purchase cost (infantry 3, gun 5, tank 7).
- Objective income stops while an enemy unit is present in the capture zone; ownership remains unchanged.
- Integrated kill rewards and income into the battle scene and added a player Supply HUD counter.
- Economy rates remain proposed and have not been balance-tested.

### Latest milestone: objective capture
- Added the three central objectives at the approved map positions.
- Implemented radius-two presence capture, with any unit type/counting equally and a fixed ten-second capture duration.
- Capture pauses while contested or when no eligible non-fighting capturing unit remains; progress is preserved without decay.
- Current owner retains ownership until the opposing side completes capture.
- Added objective income eligibility helper: owned objectives stop paying while any enemy is present.
- Integrated ownership rings, contest indicator, capture progress bars and a player objective counter into the battle scene.
- Added automated tests for capture time, unit-count neutrality, contest, pause/resume, owner retention and income eligibility.

### Latest milestone: match timer and timeout scoring
- Added a five-minute match clock to the battle scene.
- At timeout, the winner is determined by remaining HQ health percentage; equal percentages draw.
- Immediate HQ destruction result takes precedence over timeout scoring.
- Added tests for timeout health comparison.

### Latest milestone: HQ combat and victory state
- Added HQ entities with 1500 HP, 5-tile weapon range, 1.5-second firing interval and class-based damage (infantry 12, gun 8, tank 4).
- HQ weapons automatically target the nearest living enemy in range.
- Added immediate match-result resolution when an HQ is destroyed; simultaneous destruction resolves as a draw.
- Integrated HQ shots, health bars and victory/defeat messaging into the scene.
- Added automated tests for HQ range, target priority, cooldown, damage and victory state.
- This is prototype simulation and has not yet been checked in a running browser or on a physical iPhone.

### Latest milestone: first combat presentation pass
- Added distinct visual silhouettes for infantry squads (five soldier figures), guns and tanks.
- Added live health bars, brief firing tracers and impact flashes.
- Added a small visual cue while guns are deploying/packing.
- These are prototype visuals; they have not yet been checked in a running browser or on a physical iPhone.

### Branch and safety
- Work is on `v2`; V1 `main` is untouched.
- No V2 deployment has been made to the V1 public page.

### Latest verified state
- Latest verified code commit: `718a27c6b43f96f701edb7e5279bc318b6229d1e`.
- Latest verified CI run: https://github.com/envoys3/skirm/actions/runs/51304157768
- CI result: success. Automated tests and production build passed.
- CI result: success. Automated tests and production build both passed.
- Current state: early prototype with army selection, movement, camera, objectives, Supply, reinforcements, deterministic combat and a basic Easy/Normal AI. Not yet a complete playable RTS.
- No physical iPhone test has been performed.

### Latest milestone: first combat simulation
- Added class HP, range and fire interval for infantry, guns and tanks.
- Added agreed initial damage matrix.
- Added bounded target acquisition and designated target preference when in range.
- Movement orders pause for local combat and resume after engagement ends.
- Attack orders hold position; no unlimited pursuit.
- Guns deploy and pack up over two seconds.
- Added combat tests. CI initially exposed incorrect test assumptions; those were corrected, and the latest run passed.

### Immediate next task
Validate the complete selection-to-battle flow and AI behavior in a running browser; review portrait layout and touch behavior on an iPhone. Validate HQ assault and the complete selection-to-battle flow in a running browser, then review portrait layout and touch behavior on an iPhone. Keep proposed economy values, prices and prep times labelled untested.

### Continuity instructions
- User is new to RTS/game development; explain technical trade-offs in plain language and take responsibility for implementation details.
- User owns game design; do not silently alter agreed rules.
- Keep momentum. Avoid repetitive planning loops and unnecessary questions.
- Do not send empty progress updates. Report concrete results after actual work.
- Never claim background work; work must be performed during the active task.
- Distinguish agreed design, proposed balance, implemented code, CI-verified behavior and untested runtime/device behavior.
- If chat context is lost, read this file, then `DESIGN_SPEC.md` and `TECHNICAL_STATE.md`, then inspect the latest `v2` branch and workflow state before changing code.
- Do not upgrade/deploy/publish V2 unless the user explicitly asks.
