# SKIRM V2 — Project Log and Handover

Use this file as the concise checkpoint when continuing in a new conversation. Add newest entries at the top.

## Current checkpoint — 2026-12-23

### Branch and safety
- Work is on `v2`; V1 `main` is untouched.
- No V2 deployment has been made to the V1 public page.

### Latest verified state
- Latest verified commit: `edd6b2a9ec1a95ea3af51fc376644a61233a5e08`.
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
Improve combat presentation and verify it in the running scene: readable unit types, health bars/state, firing/impact feedback and clear attack behavior. Do not jump ahead into unrelated redesign or re-open already settled decisions without a concrete reason.

### Continuity instructions
- User is new to RTS/game development; explain technical trade-offs in plain language and take responsibility for implementation details.
- User owns game design; do not silently alter agreed rules.
- Keep momentum. Avoid repetitive planning loops and unnecessary questions.
- Do not send empty progress updates. Report concrete results after actual work.
- Never claim background work; work must be performed during the active task.
- Distinguish agreed design, proposed balance, implemented code, CI-verified behavior and untested runtime/device behavior.
- If chat context is lost, read this file, then `DESIGN_SPEC.md` and `TECHNICAL_STATE.md`, then inspect the latest `v2` branch and workflow state before changing code.
- Do not upgrade/deploy/publish V2 unless the user explicitly asks.
