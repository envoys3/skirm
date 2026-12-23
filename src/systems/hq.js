import { UNIT_STATS } from '../units/unit.js';

export const HQ_RULES = Object.freeze({
  maxHp: 1500,
  range: 5,
  fireInterval: 1.5,
  damage: Object.freeze({ infantry: 12, gun: 8, tank: 4 }),
  unitDamage: Object.freeze({ infantry: 5, gun: 10, tank: 40 })
});

export function createHQ({ id, team, x, y }) {
  return { id, entityType: 'hq', team, x, y, hp: HQ_RULES.maxHp, maxHp: HQ_RULES.maxHp, attackCooldown: 0, alive: true };
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** HQ weapons automatically fire at the nearest living enemy in range. */
export function updateHQCombat(hqs, units, deltaSeconds) {
  if (deltaSeconds <= 0) return [];
  const shots = [];
  for (const hq of hqs) {
    if (!hq.alive) continue;
    const target = units
      .filter((unit) => unit.alive && !unit.spawnProtected && unit.team !== hq.team && distanceBetween(hq, unit) <= HQ_RULES.range)
      .sort((a, b) => distanceBetween(hq, a) - distanceBetween(hq, b) || String(a.id).localeCompare(String(b.id)))[0];
    if (!target) continue;
    hq.attackCooldown -= deltaSeconds;
    if (hq.attackCooldown > 0) continue;
    const damage = HQ_RULES.damage[target.type];
    target.hp = Math.max(0, target.hp - damage);
    if (target.hp === 0) {
      target.alive = false;
      target.moving = false;
      target.path = [];
      target.combatTargetId = null;
    }
    shots.push({ attackerId: hq.id, targetId: target.id, damage, killed: !target.alive });
    hq.attackCooldown = HQ_RULES.fireInterval;
  }
  return shots;
}

export function getMatchResult(hqs) {
  const living = hqs.filter((hq) => hq.alive && hq.hp > 0);
  if (living.length === hqs.length) return null;
  if (living.length === 0) return 'draw';
  return living[0].team;
}

export function getTimeoutResult(hqs) {
  const destructionResult = getMatchResult(hqs);
  if (destructionResult) return destructionResult;
  const [first, second] = hqs;
  const firstHealth = first.hp / first.maxHp;
  const secondHealth = second.hp / second.maxHp;
  if (Math.abs(firstHealth - secondHealth) < 1e-9) return 'draw';
  return firstHealth > secondHealth ? first.team : second.team;
}


/**
 * Units only assault an HQ when it is their explicitly designated attack target.
 * Attack orders hold position: units outside their weapon range do not chase.
 * Guns retain their existing two-second deployment requirement.
 */
export function updateUnitHQCombat(units, hqs, deltaSeconds) {
  if (deltaSeconds <= 0) return [];
  const shots = [];

  for (const unit of units) {
    if (!unit.alive || unit.spawnProtected || unit.order?.type !== 'attack' ||
        unit.order.targetKind !== 'hq') continue;

    const target = hqs.find((hq) => hq.id === unit.order.targetId && hq.alive && hq.team !== unit.team);
    if (!target) {
      unit.order = null;
      continue;
    }
    if (Math.hypot(unit.x - target.x, unit.y - target.y) > UNIT_STATS[unit.type].range) continue;

    if (unit.type === 'gun' && unit.deploymentState !== 'deployed') {
      if (unit.deploymentState !== 'deploying') {
        unit.deploymentState = 'deploying';
        unit.deploymentTimer = 2;
      }
      unit.deploymentTimer = Math.max(0, unit.deploymentTimer - deltaSeconds);
      if (unit.deploymentTimer > 0) continue;
      unit.deploymentState = 'deployed';
    }

    unit.attackCooldown -= deltaSeconds;
    if (unit.attackCooldown > 0) continue;

    const damage = HQ_RULES.unitDamage[unit.type];
    target.hp = Math.max(0, target.hp - damage);
    if (target.hp === 0) target.alive = false;
    shots.push({ attackerId: unit.id, targetId: target.id, damage, killed: !target.alive });
    unit.attackCooldown = UNIT_STATS[unit.type].fireInterval;
  }

  return shots;
}
