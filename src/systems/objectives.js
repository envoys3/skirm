export const OBJECTIVE_RULES = Object.freeze({
  captureSeconds: 10,
  radius: 2
});

export function createObjectives() {
  return [
    { id: 'north', x: 9, y: 5, owner: null, captureTeam: null, captureProgress: 0, contested: false },
    { id: 'center', x: 9, y: 12, owner: null, captureTeam: null, captureProgress: 0, contested: false },
    { id: 'south', x: 9, y: 19, owner: null, captureTeam: null, captureProgress: 0, contested: false }
  ];
}

function inCaptureZone(unit, objective) {
  return Math.hypot(unit.x - objective.x, unit.y - objective.y) <= OBJECTIVE_RULES.radius;
}

/**
 * Presence-based objective capture. Combat units still contest the zone, but
 * only non-engaged units contribute to capture progress.
 * Progress pauses (never decays) while contested or without an eligible capturer.
 */
export function updateObjectives(objectives, units, deltaSeconds) {
  if (deltaSeconds <= 0) return [];
  const events = [];

  for (const objective of objectives) {
    const present = units.filter((unit) => unit.alive && inCaptureZone(unit, objective));
    const playerPresent = present.some((unit) => unit.team === 'player');
    const enemyPresent = present.some((unit) => unit.team === 'enemy');
    objective.contested = playerPresent && enemyPresent;

    if (objective.contested) continue;

    let capturingTeam = null;
    if (objective.owner === null) {
      if (playerPresent) capturingTeam = 'player';
      else if (enemyPresent) capturingTeam = 'enemy';
      if (capturingTeam && objective.captureTeam !== capturingTeam) {
        objective.captureTeam = capturingTeam;
        objective.captureProgress = 0;
      }
    } else {
      const opposingTeam = objective.owner === 'player' ? 'enemy' : 'player';
      const opposingPresent = opposingTeam === 'player' ? playerPresent : enemyPresent;
      if (opposingPresent) capturingTeam = opposingTeam;
      if (objective.captureTeam !== opposingTeam && capturingTeam) {
        objective.captureTeam = opposingTeam;
        objective.captureProgress = 0;
      }
    }

    if (!capturingTeam) continue;
    const eligible = present.some((unit) => unit.team === capturingTeam && !unit.combatTargetId);
    if (!eligible) continue;

    objective.captureProgress = Math.min(
      OBJECTIVE_RULES.captureSeconds,
      objective.captureProgress + deltaSeconds
    );

    if (objective.captureProgress >= OBJECTIVE_RULES.captureSeconds) {
      const previousOwner = objective.owner;
      objective.owner = capturingTeam;
      objective.captureTeam = null;
      objective.captureProgress = 0;
      events.push({ objectiveId: objective.id, previousOwner, owner: objective.owner });
    }
  }

  return events;
}

/** An owned objective pays Supply only while no enemy unit is present. */
export function isObjectiveIncomeActive(objective, units) {
  if (!objective.owner) return false;
  return !units.some((unit) => unit.alive && unit.team !== objective.owner && inCaptureZone(unit, objective));
}
