# SKIRM V2 — Game Design Specification

This document is the durable design source of truth for SKIRM V2. Update it whenever a design decision is agreed. Do not silently change an agreed rule. If a value is still experimental, keep it labelled as proposed.

## Product vision

- Mobile-first, portrait-first browser RTS; playable on iPhone and desktop without installing an app.
- Tactical, battle-focused matches targeting approximately five minutes.
- Newcomer-friendly controls and readable battlefield action.
- Avoid traditional RTS resource farming, extensive base-building and unnecessary micromanagement.
- Visual ambition: large-feeling battles with infantry squads, guns, tanks, explosions and smoke, while keeping simulation performant.
- User owns game-design decisions; assistant handles implementation details and recommends technical solutions.

## Match structure and victory

- Primary victory: destroy the enemy HQ.
- HQ destruction causes immediate defeat; pending reinforcements are discarded.
- If the match timer expires, compare remaining HQ health percentages. Higher percentage wins; equal percentages draw.
- No fog of war; both sides have full visibility.
- No fixed troop cap.

## Map and battlefield

- Approved map: Open Front, 18 columns × 24 rows, tile size 32 px in the current prototype.
- Portrait battlefield: enemy HQ at the north/top, player HQ at south/bottom.
- HQ footprints: north x8–9,y0–1; south x8–9,y22–23.
- Three objectives in the central column, each 2×2: x8–9,y4–5; y11–12; y18–19.
- Four 2×2 rock formations: x4–5,y7–8; x12–13,y7–8; x4–5,y15–16; x12–13,y15–16.
- Four five-tile cover bars: north home y5 x13–17; north attack y10 x13–17; south attack y13 x0–4; south home y18 x0–4.
- Three routes: west and east routes four tiles wide; centre route six tiles wide.
- Intended 180° symmetry: (x,y) maps to (17−x,23−y).
- Rocks are impassable to all units. HQ tiles are blocked for pathfinding.
- Cover is fixed map scenery, not player-built or deployable. Whether cover blocks movement has not been conclusively confirmed; do not assume it does.

## Objectives and Supply

- Exactly three objectives, all along the central column: enemy-side, centre, player-side.
- Each objective has a circular capture zone approximately four tiles in diameter (radius two tiles).
- Presence-based capture: any unit type counts; one unit is sufficient; a squad counts by its logical centre.
- Capture time is always 10 seconds, regardless of unit count/type and whether neutral or enemy-owned.
- Capturing pauses if the capturing side has no eligible unit in the zone. It also pauses while enemy presence contests the zone. Progress resumes rather than resetting.
- The current owner retains ownership until the opposing team completes the full capture.
- Enemy presence contesting an owned objective stops its Supply generation.
- No capture-progress decay while paused.
- Resource name: Supply.
- Income sources: passive income, controlled objectives and combat rewards only. No harvesting.
- Proposed initial economy (not balance-tested): passive 3 Supply/min; each owned objective 2.5 Supply/min; expected combat income 4.5 Supply/min.
- Proposed combat reward: 30% of defeated unit purchase cost, rounded to nearest integer: infantry 3, gun 5, tank 7.
- Expected average 1.5 objectives gives roughly 11.25 Supply/min; over five minutes about 56.25 plus 30 reserve. All three objectives would give about 105 total; none about 67.5. These are planning estimates, not measured match outcomes.

## Pre-match army selection and reinforcements

- Player chooses starting composition before the match.
- Starting selection budget: 70 Supply; any mix, including zero of a type. Unused budget is discarded.
- AI mirrors the player's exact starting composition, then makes its own reinforcement decisions.
- Battle reserve: 30 Supply.
- Proposed prices: infantry 10, gun 16, tank 24.
- Proposed preparation times: infantry 8 seconds, gun 13 seconds, tank 20 seconds. Timers run simultaneously.
- Multiple purchases can be queued.
- Cancelling before spawn gives a full refund. Spawned units cannot be cancelled.
- Reinforcements spawn near their own HQ at multiple valid positions; no forward spawn points.
- Spawn protection: five seconds, invulnerable, may move, cannot deal damage, and occupies space.
- If no valid spawn position exists, the reinforcement waits and retries.
- Enemy proximity alone does not block spawning; HQ being under attack does not block spawning.
- Reinforcements stay near HQ until commanded, but can respond to nearby threats under normal local combat rules.

## Units and combat

### Logical unit scale
- Infantry is one logical squad represented visually by five soldiers.
- All soldiers in a squad share one HP pool, one command and one simulation/pathfinding entity. Do not create five independent pathfinding agents for a squad.
- Casualty visuals should disappear at HP thresholds as the shared squad loses health.
- A gun and a tank each count as one logical unit.
- No fixed troop cap; benchmark 30, 50 and 80 logical units.

### Proposed initial unit stats (not balance-tested)
| Type | HP | Range (tiles) | Fire interval |
|---|---:|---:|---:|
| Infantry | 100 | 2 | 1.0 s |
| Gun | 140 | 5 | 2.0 s |
| Tank | 260 | 3 | 1.5 s |

### Proposed damage per shot (not balance-tested)
| Attacker → Target | Infantry | Gun | Tank |
|---|---:|---:|---:|
| Infantry | 10 | 20 | 6 |
| Gun | 10 | 18 | 60 |
| Tank | 30 | 18 | 22 |

- Soft counter triangle: infantry counters guns; guns counter tanks; tanks counter infantry.
- Infantry and tanks stop to fire.
- Guns require two seconds to deploy and two seconds to pack up; guns must be stationary to fire.
- Each HQ has 1500 HP, a 5-tile defensive range, a 1.5-second firing interval and automatically targets the nearest eligible enemy.
- HQ defensive damage per shot: infantry 12, gun 8, tank 4.
- Explicit unit-to-HQ assault damage (approved first prototype values): infantry 5 every 1 second; gun 10 every 2 seconds; tank 40 every 1.5 seconds. These values still require live-match balance testing.
- Units explicitly ordered to attack an HQ automatically approach a reachable position within their own weapon range, stop there and fire. They do not path onto HQ tiles.

## Unit autonomy and orders

- Bounded target acquisition; no endless pursuit.
- Attack order: the explicitly designated enemy is prioritised while eligible. If it is destroyed, the unit automatically engages the nearest remaining eligible enemy within acquisition range. Attack orders do not chase a distant unit target.
- Movement order: unit advances toward destination, engages enemies that enter weapon range, then resumes its destination when the engagement ends.
- Units on an HQ assault order still defend themselves against nearby enemy units, then resume their HQ approach after the engagement.
- Congestion: preserve the original route/formation. If another unit blocks the next movement step, wait; do not calculate a detour or alternate route. Resume the same route when clear. After 2 seconds blocked, show a small BLOCKED indicator above that unit.
- A unit does not pursue enemies indefinitely.
- New player commands override autonomy. A new movement order immediately disengages from current combat and replaces the old order.
- Tanks stop to fight enemies they encounter, then resume their movement order.
- Do not add advanced cover-seeking, flanking or complicated tactical AI without an explicit design review.

## Cover

- Fixed map objects only: e.g. sandbags, low walls and ruins. No player-built/deployable cover.
- Cover requires physical positioning behind the object, with the object between the unit and attacker.
- 30% incoming damage reduction against north–south attacks only; east–west attacks bypass cover.
- Guns and tanks can fire over cover. Infantry behind cover cannot fire.
- An attack order makes the entire infantry squad leave cover; it does not automatically return.
- Squad is one logical entity; no per-soldier exposure calculation.
- Cover effects do not stack.

## HQ defence and AI

- HQs have the defensive weapon described above.
- The first release has one opponent difficulty: Normal only. No Easy or Hard selector is shown.
- Normal AI is opportunistic: it seeks worthwhile HQ assault openings while continuing to contest objectives and defend its own HQ.
- It commits only the minimum force it judges necessary for a viable assault; the rest of its army continues other tasks.
- If an assault becomes unviable, it withdraws rather than feeding units into the defence. Retreating units continue toward their regroup point and may return fire against nearby threats under normal combat rules; they do not deliberately kite or chase.
- Regroup at the nearest safe friendly objective or defensive position. If that point becomes unsafe, reassess and redirect to another safe position. If none is available, fall back toward the friendly HQ as a last resort.
- Regrouped units wait until sufficient strength is assembled before another assault is attempted.
- Normal AI adapts future assault composition based on repeated evidence about which enemy unit types caused losses. This is deterministic rule-based behaviour, not machine learning.
- AI continues to contest objectives and responds to immediate threats near its own HQ; it must not blindly abandon the battlefield to rush the enemy HQ.

## Controls and camera

- Portrait-first layout; do not silently switch to an adaptive landscape-first design.
- Battlefield should scroll vertically as needed. Do not permanently shrink the whole map merely to fit an iPhone screen.
- Camera supports pan, pinch zoom and three presets: strategic 1×, command 2×, tactical 3×.
- Two-finger drag pans; pinch zooms. One-finger gestures select and issue orders.
- Tap friendly unit to select; drag empty map area to box-select.
- Swipe from a friendly unit/selected group to ground issues a move order.
- Swipe from friendly unit/selected group to enemy issues an attack order and displays an arrow/preview.
- Avoid adding a separate order-mode button.
- Basic unit autonomy reduces the need for constant micromanagement.

## Design guardrails

- Keep the game understandable to a new RTS player.
- Prefer readable tactical choices over complicated menus.
- Preserve the intended large battlefield feel without excessive independent simulation entities.
- Any new balancing values must be labelled proposed until tested in actual matches.
- Do not treat an implementation detail as an agreed game rule unless it is recorded here.
