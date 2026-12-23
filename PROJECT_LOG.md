# SKIRM V2 — Project Log and Handover

Use this file as the concise checkpoint when continuing in a new conversation. Add newest entries at the top.

## Current checkpoint — 2026-12-23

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
- AI purchasing/decision-making and the pre-match starting army selection screen remain unimplemented.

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
- Latest verified code commit: `0387a14d8350249d60e1344b6c41f531a91aae4e`.
- Latest verified CI run: https://github.com/envoys3/skirm/actions/runs/51300875048
- CI result: success. Automated tests and production build both passed.
- Current state: early prototype with movement, camera, order designation and first deterministic combat simulation. Not yet a complete playable RTS.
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
Implement Easy/Normal AI reinforcement decisions and strategic orders. Then verify the selection-to-battle flow in a running browser and review the portrait layout on an iPhone. Player-unit HQ damage remains a separate unresolved balance decision; do not silently adopt the previously suggested values. Player-unit HQ damage remains a separate unresolved balance decision; do not silently adopt the previously suggested values because the user has not explicitly approved them. Keep proposed economy values, prices and prep times labelled untested.

### Continuity instructions
- User is new to RTS/game development; explain technical trade-offs in plain language and take responsibility for implementation details.
- User owns game design; do not silently alter agreed rules.
- Keep momentum. Avoid repetitive planning loops and unnecessary questions.
- Do not send empty progress updates. Report concrete results after actual work.
- Never claim background work; work must be performed during the active task.
- Distinguish agreed design, proposed balance, implemented code, CI-verified behavior and untested runtime/device behavior.
- If chat context is lost, read this file, then `DESIGN_SPEC.md` and `TECHNICAL_STATE.md`, then inspect the latest `v2` branch and workflow state before changing code.
- Do not upgrade/deploy/publish V2 unless the user explicitly asks.
