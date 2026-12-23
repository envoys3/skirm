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

test('Easy AI chooses an underrepresented unit type and respects affordability', () => {
  const player = [unit('p1', 'player', 'infantry', 4, 10), unit('p2', 'player', 'infantry', 5, 10), unit('p3', 'player', 'infantry', 6, 10), unit('p4', 'player', 'infantry', 7, 10)];
  const enemy = [unit('e1', 'enemy', 'infantry', 4, 2), unit('e2', 'enemy', 'infantry', 5, 2)];
  assert.equal(chooseAIReinforcementType({
    difficulty: 'easy', playerUnits: player, enemyUnits: enemy, supply: 16
  }), 'gun');
  assert.equal(chooseAIReinforcementType({
    difficulty: 'easy', playerUnits: player, enemyUnits: enemy, supply: 9
  }), null);
});

test('Normal AI selects the counter to the most represented enemy unit type', () => {
  const player = [
    unit('p1', 'player', 'tank', 4, 10),
    unit('p2', 'player', 'tank', 5, 10),
    unit('p3', 'player', 'infantry', 6, 10)
  ];
  const enemy = [unit('e1', 'enemy', 'infantry', 4, 2)];
  assert.equal(chooseAIReinforcementType({
    difficulty: 'normal', playerUnits: player, enemyUnits: enemy, supply: 30
  }), 'gun');
});

test('AI purchases from its own Supply reserve and queues a real reinforcement', () => {
  const state = createAIState('easy');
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
  assert.equal(supplies.enemy, 14);
  assert.equal(reinforcements.queues.enemy.length, 1);
  assert.equal(reinforcements.queues.player.length, 0);
});

test('AI spreads units across objectives instead of sending every unit to one point', () => {
  const state = createAIState('normal');
  const units = [
    unit('e1', 'enemy', 'infantry', 7, 2),
    unit('e2', 'enemy', 'gun', 8, 2),
    unit('e3', 'enemy', 'tank', 10, 2)
  ];
  const objectives = createObjectives();
  updateAI(state, {
    units, objectives, supplies: createSupplyState(0),
    hqs: [createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 })],
    reinforcements: createReinforcementState()
  }, 0.05);
  const destinations = new Set(units.map((item) => item.order?.destination?.y).filter((y) => y !== undefined));
  assert.ok(destinations.size >= 2);
});

test('Easy and Normal defend an immediate HQ threat with different force limits', () => {
  const makeContext = () => {
    const units = [
      unit('e1', 'enemy', 'infantry', 8, 3),
      unit('e2', 'enemy', 'tank', 10, 3),
      unit('p1', 'player', 'infantry', 8, 5),
      unit('p2', 'player', 'infantry', 10, 5)
    ];
    return {
      units, objectives: createObjectives(), supplies: createSupplyState(0),
      hqs: [createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 })],
      reinforcements: createReinforcementState()
    };
  };
  const easyContext = makeContext();
  updateAI(createAIState('easy'), easyContext, 0.05);
  const normalContext = makeContext();
  updateAI(createAIState('normal'), normalContext, 0.05);
  const easyDefenders = easyContext.units.filter((item) => item.order?.type === 'attack').length;
  const normalDefenders = normalContext.units.filter((item) => item.order?.type === 'attack').length;
  assert.equal(easyDefenders, 1);
  assert.equal(normalDefenders, 2);
  assert.equal(AI_RULES.easy.maxHQDefenders, 1);
  assert.equal(AI_RULES.normal.maxHQDefenders, 3);
});

test('AI does not purchase units when it cannot afford the cheapest option', () => {
  const state = createAIState('normal');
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


test('AI units explicitly attack the player HQ when it enters their weapon range', () => {
  const state = createAIState('easy');
  const tank = unit('e-tank', 'enemy', 'tank', 8, 20);
  const playerHQ = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const enemyHQ = createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 });
  updateAI(state, {
    units: [tank], objectives: createObjectives(), supplies: createSupplyState(0),
    hqs: [enemyHQ, playerHQ], reinforcements: createReinforcementState()
  }, 0.05);
  assert.equal(tank.order?.type, 'attack');
  assert.equal(tank.order?.targetKind, 'hq');
  assert.equal(tank.order?.targetId, 'player-hq');
});
