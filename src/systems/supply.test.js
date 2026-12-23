import test from 'node:test';
import assert from 'node:assert/strict';
import { createObjectives } from './objectives.js';
import { createSupplyState, updateSupply, awardKillReward, SUPPLY_RULES } from './supply.js';
import { createUnit } from '../units/unit.js';

test('both teams begin with the agreed 30 Supply reserve', () => {
  assert.deepEqual(createSupplyState(), { player: 30, enemy: 30 });
});

test('wiped teams receive passive plus comeback income', () => {
  const supplies = createSupplyState(0);
  updateSupply(supplies, createObjectives(), [], 60);
  assert.equal(supplies.player, 13);
  assert.equal(supplies.enemy, 13);
});

test('comeback income stops when a team has a living unit', () => {
  const supplies = createSupplyState(0);
  const player = createUnit({ id: 'player', team: 'player', tileX: 8, tileY: 20 });
  updateSupply(supplies, createObjectives(), [player], 60);
  assert.equal(supplies.player, 3);
  assert.equal(supplies.enemy, 13);
});

test('each uncontested owned objective adds 2.5 Supply per minute', () => {
  const supplies = createSupplyState(0);
  const objectives = createObjectives();
  objectives[0].owner = 'player';
  objectives[1].owner = 'player';
  const units = [
    createUnit({ id: 'player', team: 'player', tileX: 8, tileY: 20 }),
    createUnit({ id: 'enemy', team: 'enemy', tileX: 8, tileY: 3 })
  ];
  updateSupply(supplies, objectives, units, 60);
  assert.equal(supplies.player, 8);
  assert.equal(supplies.enemy, 3);
});

test('enemy presence disables objective income without changing ownership', () => {
  const supplies = createSupplyState(0);
  const objectives = createObjectives();
  objectives[0].owner = 'player';
  const player = createUnit({ id: 'player', team: 'player', tileX: 8, tileY: 20 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 9, tileY: 5 });
  updateSupply(supplies, objectives, [player, enemy], 60);
  assert.equal(objectives[0].owner, 'player');
  assert.equal(supplies.player, 3);
  assert.equal(supplies.enemy, 3);
});

test('kill rewards are 30 percent of unit purchase cost rounded to nearest Supply', () => {
  const supplies = createSupplyState(0);
  assert.equal(awardKillReward(supplies, 'player', 'infantry'), 3);
  assert.equal(awardKillReward(supplies, 'player', 'gun'), 5);
  assert.equal(awardKillReward(supplies, 'player', 'tank'), 7);
  assert.equal(supplies.player, 15);
  assert.equal(supplies.enemy, 0);
});

test('invalid killer teams or unit types do not award Supply', () => {
  const supplies = createSupplyState(0);
  assert.equal(awardKillReward(supplies, 'neutral', 'tank'), 0);
  assert.equal(awardKillReward(supplies, 'player', 'aircraft'), 0);
  assert.equal(supplies.player, 0);
});

test('income scales by elapsed time rather than frame count', () => {
  const oneStep = createSupplyState(0);
  const manySteps = createSupplyState(0);
  const units = [
    createUnit({ id: 'player', team: 'player', tileX: 8, tileY: 20 }),
    createUnit({ id: 'enemy', team: 'enemy', tileX: 8, tileY: 3 })
  ];
  updateSupply(oneStep, createObjectives(), units, 10);
  for (let i = 0; i < 100; i += 1) updateSupply(manySteps, createObjectives(), units, 0.1);
  assert.ok(Math.abs(oneStep.player - manySteps.player) < 1e-10);
  assert.equal(SUPPLY_RULES.passivePerMinute, 3);
  assert.equal(SUPPLY_RULES.zeroUnitComebackPerMinute, 10);
});
