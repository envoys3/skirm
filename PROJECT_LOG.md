# SKIRM V2 — Project Log and Handover

Use this file as the concise checkpoint when continuing in a new conversation. Add newest entries at the top.

## Current checkpoint — 2026-12-23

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
- Latest previously verified commit: `edd6b2a9ec1a95ea3af51fc376644a61233a5e08`. The new presentation changes are awaiting CI verification.
- Latest verified CI run: https://github.com/envoys3/skirm/actions/runs/51297834234
- CI result: success. Tests and production build both passed.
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
Allow player units to designate and damage the enemy HQ. HQ damage values for infantry/gun/tank have not been agreed, so do not invent final balance values: recommend a simple starting proposal for user approval. Then implement objective capture and Supply. Do not jump ahead into unrelated redesign or re-open already settled decisions without a concrete reason.

### Continuity instructions
- User is new to RTS/game development; explain technical trade-offs in plain language and take responsibility for implementation details.
- User owns game design; do not silently alter agreed rules.
- Keep momentum. Avoid repetitive planning loops and unnecessary questions.
- Do not send empty progress updates. Report concrete results after actual work.
- Never claim background work; work must be performed during the active task.
- Distinguish agreed design, proposed balance, implemented code, CI-verified behavior and untested runtime/device behavior.
- If chat context is lost, read this file, then `DESIGN_SPEC.md` and `TECHNICAL_STATE.md`, then inspect the latest `v2` branch and workflow state before changing code.
- Do not upgrade/deploy/publish V2 unless the user explicitly asks.
