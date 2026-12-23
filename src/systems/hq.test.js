import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { createHQ, updateHQCombat, getMatchResult, getTimeoutResult, HQ_RULES } from './hq.js';

test('HQ starts with the agreed 1500 health and fires at nearest enemy in range', () => {
  const hq = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const near = createUnit({ id: 'near', team: 'enemy', tileX: 9, tileY: 18, type: 'infantry' });
  const far = createUnit({ id: 'far', team: 'enemy', tileX: 9, tileY: 17, type: 'tank' });
  const shots = updateHQCombat([hq], [near, far], 0.01);
  assert.equal(hq.hp, 1500);
  assert.equal(shots.length, 1);
  assert.equal(shots[0].targetId, 'near');
  assert.equal(near.hp, 88);
  assert.equal(far.hp, far.maxHp);
});

test('HQ does not fire outside its five-tile range', () => {
  const hq = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 9, tileY: 17, type: 'tank' });
  assert.deepEqual(updateHQCombat([hq], [enemy], 2), []);
  assert.equal(enemy.hp, enemy.maxHp);
});

test('HQ firing cooldown is 1.5 seconds and damage depends on target class', () => {
  const hq = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const tank = createUnit({ id: 'tank', team: 'enemy', tileX: 9, tileY: 19, type: 'tank' });
  assert.equal(updateHQCombat([hq], [tank], 0.1)[0].damage, 4);
  assert.deepEqual(updateHQCombat([hq], [tank], 1)[0], undefined);
  assert.equal(updateHQCombat([hq], [tank], 0.5)[0].damage, 4);
});

test('HQ destruction resolves the match immediately', () => {
  const player = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const enemy = createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 });
  assert.equal(getMatchResult([player, enemy]), null);
  player.hp = 0;
  player.alive = false;
  assert.equal(getMatchResult([player, enemy]), 'enemy');
  enemy.hp = 0;
  enemy.alive = false;
  assert.equal(getMatchResult([player, enemy]), 'draw');
  assert.equal(HQ_RULES.range, 5);
});

test('timeout winner is decided by remaining HQ health percentage', () => {
  const player = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const enemy = createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 });
  player.hp = 750;
  enemy.hp = 900;
  assert.equal(getTimeoutResult([player, enemy]), 'enemy');
  enemy.hp = 750;
  assert.equal(getTimeoutResult([player, enemy]), 'draw');
});

test('HQ weapons cannot damage spawn-protected reinforcements', () => {
  const hq = createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 });
  const protectedEnemy = createUnit({ id: 'protected', team: 'enemy', tileX: 9, tileY: 19, spawnProtectionSeconds: 5 });
  assert.deepEqual(updateHQCombat([hq], [protectedEnemy], 2), []);
  assert.equal(protectedEnemy.hp, protectedEnemy.maxHp);
});
