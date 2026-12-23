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


test('unit classes have distinct movement speeds with infantry fastest and tanks slowest', () => {
  const infantry = createUnit({ id: 'speed-infantry', team: 'player', tileX: 1, tileY: 1, type: 'infantry' });
  const gun = createUnit({ id: 'speed-gun', team: 'player', tileX: 2, tileY: 1, type: 'gun' });
  const tank = createUnit({ id: 'speed-tank', team: 'player', tileX: 3, tileY: 1, type: 'tank' });

  assert.ok(infantry.speed < 2.6);
  assert.ok(infantry.speed > gun.speed);
  assert.ok(gun.speed > tank.speed);
});

test('explicit movement speed overrides the class default', () => {
  const tank = createUnit({ id: 'custom-speed-tank', team: 'player', tileX: 3, tileY: 1, type: 'tank', speed: 2 });
  assert.equal(tank.speed, 2);
});
