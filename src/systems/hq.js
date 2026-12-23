import { UNIT_STATS } from '../units/unit.js';
import { findTilePath } from './pathfinding.js';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TERRAIN } from '../map/mapData.js';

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


function findHQApproachPath(unit, hq) {
  const unitTileX = Math.floor(unit.x);
  const unitTileY = Math.floor(unit.y);
  const candidates = [];
  for (let y = 0; y < MAP_HEIGHT; y += 1) {
    for (let x = 0; x < MAP_WIDTH; x += 1) {
      if (MAP_DATA[y][x] === TERRAIN.ROCK || MAP_DATA[y][x] === TERRAIN.HQ) continue;
      const hqDistance = Math.hypot(x + 0.5 - hq.x, y + 0.5 - hq.y);
      if (hqDistance <= UNIT_STATS[unit.type].range) {
        candidates.push({
          x, y,
          unitDistance: Math.hypot(x + 0.5 - unit.x, y + 0.5 - unit.y)
        });
      }
    }
  }

  // Try the closest firing tiles first and stop at the first reachable one.
  candidates.sort((a, b) => a.unitDistance - b.unitDistance);
  for (const candidate of candidates) {
    const path = findTilePath(unitTileX, unitTileY, candidate.x, candidate.y);
    if (path.length) return path;
    if (unitTileX === candidate.x && unitTileY === candidate.y) {
      return [[candidate.x, candidate.y]];
    }
  }
  return null;
}

/**
 * Explicit HQ attack orders automatically approach the nearest reachable
 * firing position, then stop and attack. They never path onto HQ tiles.
 */
export function updateUnitHQCombat(units, hqs, deltaSeconds) {
  if (deltaSeconds <= 0) return [];
  const shots = [];

  for (const unit of units) {
    if (!unit.alive || unit.spawnProtected || unit.combatTargetId || unit.order?.type !== 'attack' ||
        unit.order.targetKind !== 'hq') continue;

    const target = hqs.find((hq) => hq.id === unit.order.targetId && hq.alive && hq.team !== unit.team);
    if (!target) {
      unit.order = null;
      unit.moving = false;
      unit.path = [];
      unit.hqApproachTargetId = null;
      continue;
    }

    const inRange = Math.hypot(unit.x - target.x, unit.y - target.y) <= UNIT_STATS[unit.type].range;
    if (!inRange) {
      if (unit.hqApproachTargetId !== target.id || (!unit.moving && unit.path.length === 0)) {
        const path = findHQApproachPath(unit, target);
        if (path) {
          unit.path = path.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
          unit.moving = unit.path.length > 0;
          unit.hqApproachTargetId = target.id;
        }
      }
      continue;
    }

    unit.moving = false;
    unit.path = [];
    unit.hqApproachTargetId = target.id;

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
