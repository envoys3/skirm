import { UNIT_STATS } from '../units/unit.js';

export const COMBAT_RULES = Object.freeze({
  damage: Object.freeze({
    infantry: Object.freeze({ infantry: 10, gun: 20, tank: 6 }),
    gun: Object.freeze({ infantry: 10, gun: 18, tank: 60 }),
    tank: Object.freeze({ infantry: 30, gun: 18, tank: 22 })
  }),
  gunDeploySeconds: 2,
  gunPackSeconds: 2
});

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function findById(units, id) {
  return units.find((unit) => unit.id === id && unit.alive);
}

function canTarget(attacker, target) {
  return target && target.alive && !target.spawnProtected && target.team !== attacker.team &&
    distanceBetween(attacker, target) <= UNIT_STATS[attacker.type].range;
}

function chooseTarget(unit, units) {
  if (unit.order?.type === 'attack') {
    const designated = findById(units, unit.order.targetId);
    if (canTarget(unit, designated)) return designated;
  }

  const current = findById(units, unit.combatTargetId);
  if (canTarget(unit, current)) return current;

  return units
    .filter((candidate) => canTarget(unit, candidate))
    .sort((a, b) => distanceBetween(unit, a) - distanceBetween(unit, b) ||
      String(a.id).localeCompare(String(b.id)))[0] ?? null;
}

/**
 * Deterministic combat tick. Movement orders are paused while a unit engages
 * an enemy inside its weapon range, then resumed when that engagement ends.
 * Attack orders hold position and never create an unlimited pursuit.
 */
export function updateCombat(units, deltaSeconds) {
  if (deltaSeconds <= 0) return [];
  const shots = [];

  for (const unit of units) {
    if (!unit.alive || unit.spawnProtected) continue;

    const target = chooseTarget(unit, units);
    if (!target) {
      unit.combatTargetId = null;
      if (unit.type === 'gun' && unit.deploymentState === 'deployed' &&
          unit.resumeMovementAfterCombat && unit.path.length > 0) {
        unit.deploymentState = 'packing';
        unit.deploymentTimer = COMBAT_RULES.gunPackSeconds;
      } else if (unit.type === 'gun' && unit.deploymentState === 'deploying') {
        unit.deploymentState = 'packed';
        unit.deploymentTimer = 0;
      } else if (unit.type === 'gun' && unit.deploymentState === 'packing') {
        unit.deploymentTimer = Math.max(0, unit.deploymentTimer - deltaSeconds);
        if (unit.deploymentTimer === 0) {
          unit.deploymentState = 'packed';
          if (unit.resumeMovementAfterCombat && unit.path.length > 0) {
            unit.moving = true;
            unit.resumeMovementAfterCombat = false;
          }
        }
      } else if (unit.resumeMovementAfterCombat && unit.path.length > 0) {
        unit.moving = true;
        unit.resumeMovementAfterCombat = false;
      }
      continue;
    }

    unit.combatTargetId = target.id;
    if (unit.moving) {
      unit.moving = false;
      unit.resumeMovementAfterCombat = (unit.order?.type === 'move' || unit.order?.targetKind === 'hq') && unit.path.length > 0;
    }

    if (unit.type === 'gun' && unit.deploymentState !== 'deployed') {
      if (unit.deploymentState !== 'deploying') {
        unit.deploymentState = 'deploying';
        unit.deploymentTimer = COMBAT_RULES.gunDeploySeconds;
      }
      unit.deploymentTimer = Math.max(0, unit.deploymentTimer - deltaSeconds);
      if (unit.deploymentTimer === 0) unit.deploymentState = 'deployed';
      if (unit.deploymentState !== 'deployed') continue;
    }

    unit.attackCooldown -= deltaSeconds;
    if (unit.attackCooldown <= 0) {
      const damage = COMBAT_RULES.damage[unit.type][target.type];
      target.hp = Math.max(0, target.hp - damage);
      if (target.hp === 0) {
        target.alive = false;
        target.moving = false;
        target.path = [];
        target.combatTargetId = null;
      }
      shots.push({ attackerId: unit.id, targetId: target.id, damage, killed: !target.alive });
      unit.attackCooldown = UNIT_STATS[unit.type].fireInterval;
    }
  }

  return shots;
}
