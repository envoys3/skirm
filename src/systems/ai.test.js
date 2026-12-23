import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { createHQ } from './hq.js';
import { createObjectives } from './objectives.js';
import { createSupplyState } from './supply.js';
import { createReinforcementState } from './reinforcements.js';
import { createAIState, chooseAIReinforcementType, updateAI, AI_RULES } from './ai.js';

function unit(id, team, type, tileX, tileY) {
  return createUnit({ id, team, type, tileX, tileY });
}

function context(units, objectives = createObjectives()) {
  return {
    units, objectives, supplies: createSupplyState(0),
    hqs: [
      createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 }),
      createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 })
    ],
    reinforcements: createReinforcementState()
  };
}

test('SKIRM currently has one Normal AI ruleset', () => {
  const state = createAIState();
  assert.equal(state.difficulty, 'normal');
  assert.deepEqual(Object.keys(AI_RULES), ['normal']);
  assert.equal(AI_RULES.normal.purchaseInterval, 7);
});

test('Normal AI chooses counters to the most represented enemy type', () => {
  const player = [
    unit('p1', 'player', 'tank', 4, 10),
    unit('p2', 'player', 'tank', 5, 10),
    unit('p3', 'player', 'infantry', 6, 10)
  ];
  const enemy = [unit('e1', 'enemy', 'infantry', 4, 2)];
  assert.equal(chooseAIReinforcementType({
    playerUnits: player, enemyUnits: enemy, supply: 30
  }), 'gun');
});

test('Normal AI adapts future purchases after repeated assault losses', () => {
  assert.equal(chooseAIReinforcementType({
    playerUnits: [], enemyUnits: [], supply: 30,
    assaultLosses: { gun: 2, infantry: 0, tank: 0 }
  }), 'infantry');
});

test('AI purchases from its own Supply reserve and queues a real reinforcement', () => {
  const state = createAIState();
  const supplies = createSupplyState(30);
  const reinforcements = createReinforcementState();
  const units = [
    unit('p1', 'player', 'infantry', 4, 10),
    unit('e1', 'enemy', 'infantry', 4, 2)
  ];
  const result = updateAI(state, {
    units, objectives: createObjectives(), supplies,
    hqs: [createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 })],
    reinforcements
  }, 0.05);
  assert.ok(result.purchase);
  assert.ok(supplies.enemy < 30);
  assert.equal(reinforcements.queues.enemy.length, 1);
});

test('AI spreads units across objectives instead of sending every unit to one point', () => {
  const state = createAIState();
  const units = [
    unit('e1', 'enemy', 'infantry', 7, 2),
    unit('e2', 'enemy', 'gun', 8, 2),
    unit('e3', 'enemy', 'tank', 10, 2)
  ];
  updateAI(state, context(units), 0.05);
  const destinations = new Set(units.map((item) => item.order?.destination?.y).filter((y) => y !== undefined));
  assert.ok(destinations.size >= 2);
});

test('AI redirects only the required nearby defenders against an immediate HQ threat', () => {
  const state = createAIState();
  const units = [
    unit('e1', 'enemy', 'infantry', 8, 2),
    unit('e2', 'enemy', 'tank', 10, 2),
    unit('e3', 'enemy', 'gun', 7, 3),
    unit('p1', 'player', 'infantry', 8, 4),
    unit('p2', 'player', 'infantry', 10, 4)
  ];
  updateAI(state, context(units), 0.05);
  const defenders = units.filter((item) => item.order?.type === 'attack' && item.order.targetKind === 'unit');
  assert.equal(defenders.length, 2);
  assert.equal(AI_RULES.normal.maxHQDefenders, 3);
});

test('Normal AI commits only the minimum force needed for a viable HQ assault', () => {
  const state = createAIState();
  const units = [
    unit('tank-a', 'enemy', 'tank', 7, 12),
    unit('tank-b', 'enemy', 'tank', 9, 12),
    unit('tank-c', 'enemy', 'tank', 11, 12),
    unit('inf-a', 'enemy', 'infantry', 6, 12)
  ];
  updateAI(state, context(units), 0.05);
  const attackers = units.filter((item) => item.order?.targetKind === 'hq');
  assert.equal(attackers.length, 2);
  assert.equal(state.hqAssault.memberIds.length, 2);
  assert.ok(units.some((item) => item.order?.type === 'move'));
});

test('a failing HQ assault withdraws survivors to regroup instead of continuing the attack', () => {
  const state = createAIState();
  const survivor = unit('survivor', 'enemy', 'tank', 9, 10);
  const lost = unit('lost', 'enemy', 'tank', 8, 10);
  lost.alive = false;
  lost.lastKilledByType = 'gun';
  const units = [survivor, lost];
  state.hqAssault = {
    targetHQId: 'player-hq',
    memberIds: ['survivor', 'lost'],
    memberTypes: { survivor: 'tank', lost: 'tank' },
    initialPower: 4.2
  };
  updateAI(state, context(units), 0.05);
  assert.equal(state.hqAssault, null);
  assert.equal(state.retreating.has('survivor'), true);
  assert.equal(state.assaultLosses.gun, 1);
  assert.notEqual(survivor.order?.targetKind, 'hq');
});

test('if every objective is unsafe, retreating units fall back toward their HQ', () => {
  const state = createAIState();
  const survivor = unit('survivor', 'enemy', 'tank', 9, 10);
  const lost = unit('lost', 'enemy', 'tank', 8, 10);
  lost.alive = false;
  const objectives = createObjectives().map((objective) => ({ ...objective, owner: 'player' }));
  state.hqAssault = {
    targetHQId: 'player-hq',
    memberIds: ['survivor', 'lost'],
    memberTypes: { survivor: 'tank', lost: 'tank' },
    initialPower: 4.2
  };
  updateAI(state, context([survivor, lost], objectives), 0.05);
  assert.equal(state.regroupTarget.id, 'enemy-hq-fallback');
  assert.equal(survivor.order?.destination?.x, 9);
  assert.equal(survivor.order?.destination?.y, 3);
});

test('retreating AI redirects when its regroup objective becomes unsafe', () => {
  const state = createAIState();
  const survivor = unit('survivor', 'enemy', 'tank', 9, 10);
  const objectives = createObjectives();
  state.retreating.set(survivor.id, survivor.type);
  state.regroupTarget = {
    objectiveId: 'center', x: 9, y: 12, tileX: 9, tileY: 12
  };
  const player = unit('player-pressure', 'player', 'infantry', 9, 11);
  updateAI(state, context([survivor, player], objectives), 0.05);
  assert.notEqual(state.regroupTarget.objectiveId, 'center');
});

test('AI does not purchase when it cannot afford the cheapest option', () => {
  const state = createAIState();
  const supplies = createSupplyState(5);
  const reinforcements = createReinforcementState();
  const result = updateAI(state, {
    units: [unit('p1', 'player', 'tank', 4, 10)],
    objectives: createObjectives(), supplies,
    hqs: [createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 })],
    reinforcements
  }, 0.05);
  assert.equal(result.purchase, null);
  assert.equal(supplies.enemy, 5);
  assert.equal(reinforcements.queues.enemy.length, 0);
});
