import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { createSupplyState } from './supply.js';
import { createReinforcementState, purchaseReinforcement, cancelReinforcement, updateReinforcements, REINFORCEMENT_RULES } from './reinforcements.js';

test('purchases deduct the agreed proposed cost and use the agreed prep duration', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState();
  const item = purchaseReinforcement(state, supplies, 'player', 'gun');
  assert.equal(item.remainingSeconds, 13);
  assert.equal(supplies.player, 14);
  assert.equal(state.queues.player.length, 1);
});

test('multiple prep timers advance simultaneously', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState(100);
  const infantry = purchaseReinforcement(state, supplies, 'player', 'infantry');
  const tank = purchaseReinforcement(state, supplies, 'player', 'tank');
  updateReinforcements(state, [], 5);
  assert.equal(infantry.remainingSeconds, 3);
  assert.equal(tank.remainingSeconds, 15);
});

test('cancelling a queued order refunds its full cost', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState();
  const item = purchaseReinforcement(state, supplies, 'player', 'tank');
  assert.equal(supplies.player, 6);
  assert.equal(cancelReinforcement(state, supplies, 'player', item.id), true);
  assert.equal(supplies.player, 30);
  assert.equal(cancelReinforcement(state, supplies, 'player', item.id), false);
});

test('a ready reinforcement spawns near its own HQ with five seconds of protection', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState(100);
  const item = purchaseReinforcement(state, supplies, 'player', 'infantry');
  updateReinforcements(state, [], 8);
  const spawned = updateReinforcements(state, [], 0.01);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].id, item.id);
  assert.equal(spawned[0].team, 'player');
  assert.equal(spawned[0].spawnProtectionSeconds, REINFORCEMENT_RULES.spawnProtectionSeconds);
  assert.ok(spawned[0].tileY >= 20 && spawned[0].tileY <= 21);
});

test('enemy proximity alone does not block a spawn tile', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState(100);
  purchaseReinforcement(state, supplies, 'player', 'gun');
  const nearbyEnemy = createUnit({ id: 'enemy-near', team: 'enemy', tileX: 8, tileY: 18 });
  updateReinforcements(state, [nearbyEnemy], 13);
  const spawned = updateReinforcements(state, [nearbyEnemy], 0.01);
  assert.equal(spawned.length, 1);
});

test('ready orders wait when every spawn slot is occupied and retry later', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState(100);
  const item = purchaseReinforcement(state, supplies, 'player', 'infantry');
  const blockers = [];
  for (const y of [20, 21]) {
    for (const x of [8, 9, 7, 10, 6, 11]) {
      blockers.push(createUnit({ id: `block-${x}-${y}`, team: 'player', tileX: x, tileY: y }));
    }
  }
  assert.deepEqual(updateReinforcements(state, blockers, 8), []);
  assert.equal(state.queues.player[0].remainingSeconds, 0);
  blockers.pop();
  const spawned = updateReinforcements(state, blockers, 0.05);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].id, item.id);
});

test('enemy reinforcements spawn near the north HQ', () => {
  const state = createReinforcementState();
  const supplies = createSupplyState(100);
  purchaseReinforcement(state, supplies, 'enemy', 'tank');
  const spawned = updateReinforcements(state, [], 20);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].team, 'enemy');
  assert.ok(spawned[0].tileY >= 2 && spawned[0].tileY <= 3);
});
