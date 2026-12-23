import { UNIT_STATS } from '../units/unit.js';
import { HQ_RULES } from './hq.js';
import { issueMoveOrder } from './movement.js';
import { issueAttackOrder } from './orders.js';
import { purchaseReinforcement } from './reinforcements.js';
import { SUPPLY_RULES } from './supply.js';

export const AI_RULES = Object.freeze({
  easy: Object.freeze({ purchaseInterval: 12, orderInterval: 2.5, maxHQDefenders: 1 }),
  normal: Object.freeze({ purchaseInterval: 7, orderInterval: 1.5, maxHQDefenders: 3 })
});

const UNIT_TYPES = Object.freeze(['infantry', 'gun', 'tank']);
const COUNTER_FOR = Object.freeze({ infantry: 'gun', gun: 'tank', tank: 'infantry' });

export function createAIState(difficulty = 'easy') {
  const selectedDifficulty = AI_RULES[difficulty] ? difficulty : 'easy';
  return {
    difficulty: selectedDifficulty,
    purchaseTimer: 0,
    orderTimer: 0,
    objectiveAssignments: new Map()
  };
}

function countByType(units, team) {
  const counts = { infantry: 0, gun: 0, tank: 0 };
  for (const unit of units) {
    if (unit.team === team && unit.alive) counts[unit.type] += 1;
  }
  return counts;
}

/** Choose a counter for Normal AI; Easy AI instead tries to keep its force balanced. */
export function chooseAIReinforcementType({ difficulty = 'easy', playerUnits, enemyUnits, enemyQueue = [], supply }) {
  const affordable = UNIT_TYPES.filter((type) => supply >= SUPPLY_RULES.unitCosts[type]);
  if (!affordable.length) return null;

  const playerCounts = countByType(playerUnits, 'player');
  const enemyCounts = countByType(enemyUnits, 'enemy');
  for (const item of enemyQueue) enemyCounts[item.type] += 1;

  if (difficulty === 'normal') {
    const scores = affordable.map((type) => ({
      type,
      score: playerCounts[COUNTER_FOR[type]] / (1 + enemyCounts[type]),
      cost: SUPPLY_RULES.unitCosts[type]
    })).sort((a, b) => b.score - a.score || a.cost - b.cost);
    if (scores[0]?.score > 0) return scores[0].type;
  }

  const totalEnemyUnits = UNIT_TYPES.reduce((total, type) => total + enemyCounts[type], 0);
  return affordable.map((type) => ({
    type,
    score: enemyCounts[type] / Math.max(1, totalEnemyUnits),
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

function issueDefenceOrders(state, units, threats) {
  const rules = AI_RULES[state.difficulty];
  if (!threats.length) return new Set();

  const defenders = units
    .filter((unit) => unit.alive && !unit.spawnProtected && unit.team === 'enemy')
    .sort((a, b) => {
      const aDistance = Math.min(...threats.map((threat) => distance(a, threat)));
      const bDistance = Math.min(...threats.map((threat) => distance(b, threat)));
      return aDistance - bDistance || String(a.id).localeCompare(String(b.id));
    })
    .slice(0, Math.min(threats.length, rules.maxHQDefenders));

  const assigned = new Set();
  for (const defender of defenders) {
    const target = [...threats].sort((a, b) =>
      distance(defender, a) - distance(defender, b) || String(a.id).localeCompare(String(b.id))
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
  }).sort((a, b) => b.score - a.score || String(a.objective.id).localeCompare(String(b.objective.id)))[0]?.objective;
}

/** Deterministic AI: buys from its real Supply balance, contests objectives and locally defends its HQ. */
export function updateAI(state, { units, objectives, supplies, hqs, reinforcements }, deltaSeconds) {
  if (deltaSeconds <= 0) return { purchase: null, ordersIssued: 0 };

  const rules = AI_RULES[state.difficulty] ?? AI_RULES.easy;
  let purchase = null;
  state.purchaseTimer -= deltaSeconds;
  if (state.purchaseTimer <= 0) {
    const type = chooseAIReinforcementType({
      difficulty: state.difficulty,
      playerUnits: units,
      enemyUnits: units,
      enemyQueue: reinforcements.queues.enemy,
      supply: supplies.enemy
    });
    if (type) purchase = purchaseReinforcement(reinforcements, supplies, 'enemy', type);
    state.purchaseTimer = purchase ? rules.purchaseInterval : Math.min(rules.purchaseInterval, 2);
  }

  state.orderTimer -= deltaSeconds;
  if (state.orderTimer > 0) return { purchase, ordersIssued: 0 };
  state.orderTimer = rules.orderInterval;

  const enemyUnits = units.filter((unit) => unit.alive && unit.team === 'enemy' && !unit.spawnProtected);
  const threats = getImmediateHQThreats(hqs, units);
  const defenders = issueDefenceOrders(state, units, threats);
  const assignmentCounts = new Map();
  const nextAssignments = new Map();
  let ordersIssued = defenders.size;

  for (const unit of enemyUnits) {
    if (defenders.has(unit.id) || unit.combatTargetId) continue;
    const playerHQ = hqs.find((hq) => hq.team === 'player' && hq.alive);
    if (playerHQ && distance(unit, playerHQ) <= UNIT_STATS[unit.type].range) {
      if (unit.order?.type !== 'attack' || unit.order.targetId !== playerHQ.id) {
        issueAttackOrder([unit], playerHQ);
        ordersIssued += 1;
      }
      continue;
    }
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
