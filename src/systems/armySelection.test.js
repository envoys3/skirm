import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STARTING_ARMY_BUDGET,
  adjustComposition,
  createEmptyComposition,
  createStartingArmy,
  getCompositionCost,
  mirrorComposition
} from './armySelection.js';

test('starting composition begins empty and allows any unit type to remain at zero', () => {
  const composition = createEmptyComposition();
  assert.deepEqual(composition, { infantry: 0, gun: 0, tank: 0 });
  assert.deepEqual(adjustComposition(composition, 'infantry', 1), { infantry: 1, gun: 0, tank: 0 });
});

test('composition purchases cannot exceed the 70 Supply budget', () => {
  let composition = createEmptyComposition();
  composition = adjustComposition(composition, 'tank', 2);
  composition = adjustComposition(composition, 'gun', 1);
  assert.equal(getCompositionCost(composition), 64);
  const unchanged = adjustComposition(composition, 'gun', 1);
  assert.deepEqual(unchanged, composition);
  assert.ok(getCompositionCost(unchanged) <= STARTING_ARMY_BUDGET);
});

test('composition can spend the full budget or leave the remainder unused', () => {
  const full = { infantry: 1, gun: 0, tank: 2 };
  const partial = { infantry: 1, gun: 1, tank: 1 };
  assert.equal(getCompositionCost(full), 58);
  assert.equal(getCompositionCost(partial), 50);
});

test('enemy mirrors the exact player composition', () => {
  const player = { infantry: 2, gun: 1, tank: 1 };
  assert.deepEqual(mirrorComposition(player), player);
  assert.notEqual(mirrorComposition(player), player);
});

test('starting armies use unique slots and mirrored positions', () => {
  const composition = { infantry: 2, gun: 1, tank: 1 };
  const player = createStartingArmy(composition, 'player');
  const enemy = createStartingArmy(composition, 'enemy');
  assert.equal(player.length, 4);
  assert.equal(enemy.length, 4);
  assert.equal(new Set(player.map((unit) => `${unit.tileX},${unit.tileY}`)).size, 4);
  for (let index = 0; index < player.length; index += 1) {
    const friendly = player[index];
    const opposing = enemy[index];
    assert.equal(opposing.type, friendly.type);
    assert.equal(opposing.tileX, 17 - friendly.tileX);
    assert.equal(opposing.tileY, 23 - friendly.tileY);
  }
});

test('zero composition is valid for formation generation and over-budget armies are rejected', () => {
  assert.deepEqual(createStartingArmy(createEmptyComposition()), []);
  assert.throws(() => createStartingArmy({ infantry: 0, gun: 0, tank: 3 }), /70 Supply/);
});
