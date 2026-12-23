import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit, updateSpawnProtection } from './unit.js';

test('spawn protection lasts five seconds and expires cleanly', () => {
  const unit = createUnit({ id: 'spawned', team: 'player', tileX: 8, tileY: 20, spawnProtectionSeconds: 5 });
  assert.equal(unit.spawnProtected, true);
  updateSpawnProtection([unit], 4.9);
  assert.equal(unit.spawnProtected, true);
  updateSpawnProtection([unit], 0.1);
  assert.equal(unit.spawnProtected, false);
  assert.equal(unit.spawnProtectionRemaining, 0);
});

test('ordinary units are not spawn protected', () => {
  const unit = createUnit({ id: 'normal', team: 'player', tileX: 8, tileY: 20 });
  assert.equal(unit.spawnProtected, false);
});
