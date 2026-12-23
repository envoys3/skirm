import { UNIT_STATS } from '../units/unit.js';
import { HQ_RULES } from './hq.js';
import { issueMoveOrder } from './movement.js';
import { issueAttackOrder } from './orders.js';
import { purchaseReinforcement } from './reinforcements.js';
import { SUPPLY_RULES } from './supply.js';

export const AI_RULES = Object.freeze({
  normal: Object.freeze({
    purchaseInterval: 7,
    orderInterval: 1.5,
    maxHQDefenders: 3,
    assaultStagingRange: 12.5,
    regroupSafetyRange: 3.5
  })
});

const UNIT_TYPES = Object.freeze(['infantry', 'gun', 'tank']);
const COUNTER_FOR = Object.freeze({ infantry: 'gun', gun: 'tank', tank: 'infantry' });
const UNIT_POWER = Object.freeze({ infantry: 1, gun: 1.4, tank: 2.1 });
const HQ_DEFENCE_POWER = 2;

export function createAIState() {
  return {
    difficulty: 'normal',
    purchaseTimer: 0,
    orderTimer: 0,
    objectiveAssignments: new Map(),
    hqAssault: null,
    retreating: new Map(),
    regroupTarget: null,
    assaultLosses: { infantry: 0, gun: 0, tank: 0 }
  };
}

function countByType(units, team) {
  const counts = { infantry: 0, gun: 0, tank: 0 };
  for (const unit of units) {
    if (unit.team === team && unit.alive) counts[unit.type] += 1;
  }
  return counts;
}

/** Normal AI counters the player's force and learns from repeated assault losses. */
export function chooseAIReinforcementType({ playerUnits, enemyUnits, enemyQueue = [], supply, assaultLosses = {} }) {
  const affordable = UNIT_TYPES.filter((type) => supply >= SUPPLY_RULES.unitCosts[type]);
  if (!affordable.length) return null;

  const playerCounts = countByType(playerUnits, 'player');
  const enemyCounts = countByType(enemyUnits, 'enemy');
  for (const item of enemyQueue) enemyCounts[item.type] += 1;

  const scores = affordable.map((type) => ({
    type,
    score: playerCounts[COUNTER_FOR[type]] / (1 + enemyCounts[type]) +
      ((assaultLosses[COUNTER_FOR[type]] ?? 0) >= 2 ? 1.5 : 0),
    cost: SUPPLY_RULES.unitCosts[type]
  })).sort((a, b) => b.score - a.score || a.cost - b.cost);
  if (scores[0]?.score > 0) return scores[0].type;

  const total = UNIT_TYPES.reduce((sum, type) => sum + enemyCounts[type], 0);
  return affordable.map((type) => ({
    type,
    score: enemyCounts[type] / Math.max(1, total),
    cost: SUPPLY_RULES.unitCosts[type]
  })).sort((a, b) => a.score - b.score || a.cost - b.cost)[0].type;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isMovingTo(unit, tileX, tileY) {
  return unit.order?.type === 'move' &&
    unit.order.destination?.x === tileX &&
    unit.order.destination?.y === tileY;
}

function getImmediateHQThreats(hqs, units) {
  const enemyHQ = hqs.find((hq) => hq.team === 'enemy');
  if (!enemyHQ) return [];
  return units.filter((unit) =>
    unit.alive && !unit.spawnProtected && unit.team === 'player' &&
    distance(unit, enemyHQ) <= HQ_RULES.range
  );
}

function issueDefenceOrders(units, threats) {
  if (!threats.length) return new Set();
  const defenders = units
    .filter((unit) => unit.alive && !unit.spawnProtected && unit.team === 'enemy')
    .sort((a, b) => {
      const da = Math.min(...threats.map((threat) => distance(a, threat)));
      const db = Math.min(...threats.map((threat) => distance(b, threat)));
      return da - db || String(a.id).localeCompare(String(b.id));
    })
    .slice(0, Math.min(threats.length, AI_RULES.normal.maxHQDefenders));

  const assigned = new Set();
  for (const defender of defenders) {
    const target = [...threats].sort((a, b) =>
      distance(defender, a) - distance(defender, b) ||
      String(a.id).localeCompare(String(b.id))
    )[0];
    assigned.add(defender.id);
    if (distance(defender, target) <= UNIT_STATS[defender.type].range) {
      if (defender.order?.type !== 'attack' || defender.order.targetId !== target.id) {
        issueAttackOrder([defender], target);
      }
    } else if (!isMovingTo(defender, Math.floor(target.x), Math.floor(target.y))) {
      issueMoveOrder(defender, Math.floor(target.x), Math.floor(target.y));
    }
  }
  return assigned;
}

function objectivePriority(objective, units) {
  const playerPresent = units.some((unit) => unit.alive && unit.team === 'player' &&
    distance(unit, objective) <= 2.8);
  if (objective.owner === 'player') return 10;
  if (objective.captureTeam === 'player' && objective.captureProgress > 0) return 9.5;
  if (objective.owner === null) return 8;
  if (playerPresent || objective.contested) return 7;
  return 2;
}

function chooseObjective(state, unit, objectives, units, assignmentCounts) {
  return objectives.map((objective) => {
    const currentAssignment = state.objectiveAssignments.get(unit.id) === objective.id;
    const score = objectivePriority(objective, units) +
      (currentAssignment ? 1.25 : 0) -
      distance(unit, objective) * 0.25 -
      (assignmentCounts.get(objective.id) ?? 0) * 4;
    return { objective, score };
  }).sort((a, b) => b.score - a.score ||
    String(a.objective.id).localeCompare(String(b.objective.id)))[0]?.objective;
}

function unitPower(unit) {
  return UNIT_POWER[unit.type] ?? 1;
}

function getHQDefencePower(playerHQ, units) {
  const defenders = units.filter((unit) =>
    unit.alive && !unit.spawnProtected && unit.team === 'player' &&
    distance(unit, playerHQ) <= HQ_RULES.range + 2
  );
  return HQ_DEFENCE_POWER + defenders.reduce((sum, unit) => sum + unitPower(unit), 0);
}

function getAssaultRequirement(playerHQ, units) {
  return getHQDefencePower(playerHQ, units) * 1.15 + 1.5;
}

function chooseRegroupTarget(reference, objectives, units) {
  const safe = objectives.filter((objective) =>
    objective.owner !== 'player' &&
    !units.some((unit) => unit.alive && unit.team === 'player' &&
      distance(unit, objective) <= AI_RULES.normal.regroupSafetyRange)
  );
  safe.sort((a, b) => {
    const aFriendly = a.owner === 'enemy' ? 0 : 1;
    const bFriendly = b.owner === 'enemy' ? 0 : 1;
    return aFriendly - bFriendly || distance(reference, a) - distance(reference, b);
  });
  return safe[0] ?? null;
}

function fallbackRegroupPoint() {
  // Safe fallback lane immediately south of the enemy HQ.
  return { id: 'enemy-hq-fallback', x: 9.5, y: 3.5, tileX: 9, tileY: 3 };
}

function issueRegroupOrders(state, units, objectives, playerHQ) {
  const retreaters = units.filter((unit) =>
    unit.alive && unit.team === 'enemy' && state.retreating.has(unit.id)
  );
  if (!retreaters.length) {
    state.regroupTarget = null;
    return 0;
  }

  const reference = {
    x: retreaters.reduce((sum, unit) => sum + unit.x, 0) / retreaters.length,
    y: retreaters.reduce((sum, unit) => sum + unit.y, 0) / retreaters.length
  };
  const current = state.regroupTarget?.objectiveId
    ? objectives.find((objective) => objective.id === state.regroupTarget.objectiveId)
    : null;
  const targetUnsafe = state.regroupTarget && units.some((unit) =>
    unit.alive && unit.team === 'player' &&
    distance(unit, state.regroupTarget) <= AI_RULES.normal.regroupSafetyRange
  );
  const currentUnsafe = (current && current.owner === 'player') || targetUnsafe;

  if (!state.regroupTarget || currentUnsafe) {
    const next = chooseRegroupTarget(reference, objectives, units);
    state.regroupTarget = next
      ? { objectiveId: next.id, x: next.x, y: next.y, tileX: Math.floor(next.x), tileY: Math.floor(next.y) }
      : fallbackRegroupPoint();
  }

  const target = state.regroupTarget;
  let ordersIssued = 0;
  for (const unit of retreaters) {
    const nearTarget = Math.hypot(unit.x - target.x, unit.y - target.y) <= 1.25;
    if (!nearTarget && !isMovingTo(unit, target.tileX, target.tileY)) {
      if (issueMoveOrder(unit, target.tileX, target.tileY)) ordersIssued += 1;
    }
  }

  // Regrouped units wait at the safe point until their combined strength is viable.
  const assembled = retreaters.filter((unit) => distance(unit, target) <= 2.8);
  const assembledPower = assembled.reduce((sum, unit) => sum + unitPower(unit), 0);
  const required = playerHQ ? getAssaultRequirement(playerHQ, units) : Infinity;
  if (assembledPower >= required) {
    for (const unit of assembled) state.retreating.delete(unit.id);
    state.regroupTarget = null;
  }
  return ordersIssued;
}

function beginRetreat(state, units, objectives, playerHQ) {
  const assault = state.hqAssault;
  if (!assault) return 0;
  const survivors = units.filter((unit) => assault.memberIds.includes(unit.id) && unit.alive);
  for (const [id, type] of Object.entries(assault.memberTypes)) {
    const lostUnit = units.find((unit) => unit.id === id);
    if (lostUnit && !lostUnit.alive && lostUnit.lastKilledByType) {
      state.assaultLosses[lostUnit.lastKilledByType] += 1;
    }
  }
  for (const unit of survivors) state.retreating.set(unit.id, unit.type);
  state.hqAssault = null;
  return issueRegroupOrders(state, units, objectives, playerHQ);
}

function manageHQAssault(state, units, objectives, playerHQ, defenders) {
  const assault = state.hqAssault;
  if (!assault) return { active: false, ordersIssued: 0 };
  if (!playerHQ?.alive) {
    state.hqAssault = null;
    return { active: false, ordersIssued: 0 };
  }

  const survivors = units.filter((unit) => assault.memberIds.includes(unit.id) &&
    unit.alive && !unit.spawnProtected);
  const remainingPower = survivors.reduce((sum, unit) => sum + unitPower(unit), 0);
  const requirement = getAssaultRequirement(playerHQ, units);
  if (remainingPower < assault.initialPower * 0.55 || remainingPower < requirement * 0.65) {
    return { active: false, ordersIssued: beginRetreat(state, units, objectives, playerHQ) };
  }
  return { active: true, ordersIssued: 0 };
}

function tryStartHQAssault(state, units, objectives, playerHQ, defenders) {
  if (!playerHQ?.alive || state.hqAssault) return 0;
  const candidates = units.filter((unit) =>
    unit.alive && !unit.spawnProtected && unit.team === 'enemy' &&
    !defenders.has(unit.id) && !state.retreating.has(unit.id) &&
    !unit.combatTargetId && unit.order?.type !== 'attack' &&
    distance(unit, playerHQ) <= AI_RULES.normal.assaultStagingRange
  ).sort((a, b) => distance(a, playerHQ) - distance(b, playerHQ) ||
    String(a.id).localeCompare(String(b.id)));

  const requirement = getAssaultRequirement(playerHQ, units);
  const availablePower = candidates.reduce((sum, unit) => sum + unitPower(unit), 0);
  if (availablePower < requirement) return 0;

  const selected = [];
  let selectedPower = 0;
  for (const unit of candidates) {
    selected.push(unit);
    selectedPower += unitPower(unit);
    if (selectedPower >= requirement) break;
  }
  if (!selected.length) return 0;

  issueAttackOrder(selected, playerHQ);
  state.hqAssault = {
    targetHQId: playerHQ.id,
    memberIds: selected.map((unit) => unit.id),
    memberTypes: Object.fromEntries(selected.map((unit) => [unit.id, unit.type])),
    initialPower: selectedPower
  };
  return selected.length;
}

/** One Normal opponent: balances objectives, defends its HQ and launches measured HQ assaults. */
export function updateAI(state, { units, objectives, supplies, hqs, reinforcements }, deltaSeconds) {
  if (deltaSeconds <= 0) return { purchase: null, ordersIssued: 0 };

  const rules = AI_RULES.normal;
  let purchase = null;
  state.purchaseTimer -= deltaSeconds;
  if (state.purchaseTimer <= 0) {
    const type = chooseAIReinforcementType({
      playerUnits: units,
      enemyUnits: units,
      enemyQueue: reinforcements.queues.enemy,
      supply: supplies.enemy,
      assaultLosses: state.assaultLosses
    });
    if (type) purchase = purchaseReinforcement(reinforcements, supplies, 'enemy', type);
    state.purchaseTimer = purchase ? rules.purchaseInterval : Math.min(rules.purchaseInterval, 2);
  }

  state.orderTimer -= deltaSeconds;
  if (state.orderTimer > 0) return { purchase, ordersIssued: 0 };
  state.orderTimer = rules.orderInterval;

  const enemyUnits = units.filter((unit) =>
    unit.alive && unit.team === 'enemy' && !unit.spawnProtected
  );
  const playerHQ = hqs.find((hq) => hq.team === 'player' && hq.alive);
  const threats = getImmediateHQThreats(hqs, units);
  const defenders = issueDefenceOrders(units, threats);
    let ordersIssued = defenders.size;
  ordersIssued += issueRegroupOrders(state, units, objectives, playerHQ);

  const assaultResult = manageHQAssault(state, units, objectives, playerHQ, defenders);
  ordersIssued += assaultResult.ordersIssued;

  if (!state.hqAssault) {
    ordersIssued += tryStartHQAssault(state, units, objectives, playerHQ, defenders);
  }

  const assaultIds = new Set(state.hqAssault?.memberIds ?? []);
  const assignmentCounts = new Map();
  const nextAssignments = new Map();
  for (const unit of enemyUnits) {
    if (defenders.has(unit.id) || assaultIds.has(unit.id) ||
        state.retreating.has(unit.id) || unit.combatTargetId) continue;
    const objective = chooseObjective(state, unit, objectives, units, assignmentCounts);
    if (!objective) continue;
    assignmentCounts.set(objective.id, (assignmentCounts.get(objective.id) ?? 0) + 1);
    nextAssignments.set(unit.id, objective.id);
    const goalX = Math.floor(objective.x);
    const goalY = Math.floor(objective.y);
    if (distance(unit, objective) > 1.25 && !isMovingTo(unit, goalX, goalY)) {
      if (issueMoveOrder(unit, goalX, goalY)) ordersIssued += 1;
    }
  }
  state.objectiveAssignments = nextAssignments;
  return { purchase, ordersIssued };
}
