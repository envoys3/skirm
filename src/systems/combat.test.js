import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { updateCombat, COMBAT_RULES } from './combat.js';

test('combat uses the agreed damage matchup table', () => {
  const attacker = createUnit({ id: 'gun', team: 'player', tileX: 5, tileY: 5, type: 'gun' });
  const infantry = createUnit({ id: 'inf', team: 'enemy', tileX: 6, tileY: 5, type: 'infantry' });
  const tank = createUnit({ id: 'tank', team: 'enemy', tileX: 7, tileY: 5, type: 'tank' });
  updateCombat([attacker, infantry, tank], 2.01);
  assert.equal(infantry.hp, 90);
  assert.equal(tank.hp, 260);
});

test('units cannot fire at enemies outside their weapon range', () => {
  const infantry = createUnit({ id: 'inf', team: 'player', tileX: 1, tileY: 1 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 5, tileY: 1 });
  assert.deepEqual(updateCombat([infantry, enemy], 2), []);
  assert.equal(enemy.hp, enemy.maxHp);
});

test('fire intervals limit repeated damage', () => {
  const infantry = createUnit({ id: 'inf', team: 'player', tileX: 1, tileY: 1 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 2, tileY: 1 });
  assert.equal(updateCombat([infantry, enemy], 0.1).filter((shot) => shot.attackerId === 'inf').length, 1);
  assert.equal(updateCombat([infantry, enemy], 0.1).length, 0);
  assert.equal(enemy.hp, 90);
  assert.equal(updateCombat([infantry, enemy], 1).filter((shot) => shot.attackerId === 'inf').length, 1);
  assert.equal(enemy.hp, 80);
});

test('a designated attack target takes priority when it is in range', () => {
  const attacker = createUnit({ id: 'attacker', team: 'player', tileX: 1, tileY: 1 });
  const nearer = createUnit({ id: 'nearer', team: 'enemy', tileX: 2, tileY: 1 });
  const designated = createUnit({ id: 'designated', team: 'enemy', tileX: 3, tileY: 1 });
  attacker.order = { type: 'attack', targetId: 'designated' };
  const shots = updateCombat([attacker, nearer, designated], 0.01);
  assert.equal(shots[0].targetId, 'designated');
  assert.equal(nearer.hp, nearer.maxHp);
});

test('after destroying its designated target, a unit engages the nearest remaining enemy', () => {
  const attacker = createUnit({ id: 'attacker', team: 'player', tileX: 1, tileY: 1 });
  const designated = createUnit({ id: 'designated', team: 'enemy', tileX: 2, tileY: 1 });
  const nextNearest = createUnit({ id: 'next-nearest', team: 'enemy', tileX: 3, tileY: 1 });
  attacker.order = { type: 'attack', targetId: designated.id };
  designated.hp = 10;
  const first = updateCombat([attacker, designated, nextNearest], 0.01);
  assert.equal(first[0].targetId, designated.id);
  const second = updateCombat([attacker, designated, nextNearest], 1);
  assert.equal(second[0].targetId, nextNearest.id);
  assert.equal(nextNearest.hp, 90);
});

test('units on an HQ assault order defend themselves and resume the HQ approach afterwards', () => {
  const attacker = createUnit({ id: 'attacker', team: 'enemy', tileX: 5, tileY: 5 });
  const localEnemy = createUnit({ id: 'local-enemy', team: 'player', tileX: 6, tileY: 5 });
  attacker.order = { type: 'attack', targetId: 'player-hq', targetKind: 'hq' };
  attacker.path = [{ x: 8.5, y: 2.5 }];
  attacker.moving = true;
  localEnemy.hp = 10;
  const shots = updateCombat([attacker, localEnemy], 0.01);
  assert.equal(shots[0].targetId, localEnemy.id);
  assert.equal(attacker.moving, false);
  updateCombat([attacker, localEnemy], 0.01);
  assert.equal(attacker.moving, true);
  assert.equal(attacker.order.targetKind, 'hq');
});

test('moving units pause to fight in range and resume their move after the target dies', () => {
  const attacker = createUnit({ id: 'attacker', team: 'player', tileX: 1, tileY: 1 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 2, tileY: 1 });
  attacker.order = { type: 'move', destination: { x: 8, y: 1 } };
  attacker.path = [{ x: 8.5, y: 1.5 }];
  attacker.moving = true;
  enemy.hp = 10;
  const shots = updateCombat([attacker, enemy], 0.01);
  assert.equal(shots[0].killed, true);
  updateCombat([attacker, enemy], 0.01);
  assert.equal(attacker.moving, true);
  assert.equal(attacker.combatTargetId, null);
});

test('attack orders hold position and do not pursue targets beyond weapon range', () => {
  const attacker = createUnit({ id: 'attacker', team: 'player', tileX: 1, tileY: 1 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 8, tileY: 1 });
  attacker.order = { type: 'attack', targetId: enemy.id };
  assert.deepEqual(updateCombat([attacker, enemy], 1), []);
  assert.equal(attacker.moving, false);
  assert.equal(enemy.hp, enemy.maxHp);
});

test('guns take two seconds to deploy before firing', () => {
  const gun = createUnit({ id: 'gun', team: 'player', tileX: 1, tileY: 1, type: 'gun' });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 3, tileY: 1 });
  assert.equal(updateCombat([gun, enemy], 1).filter((shot) => shot.attackerId === 'gun').length, 0);
  assert.equal(gun.deploymentState, 'deploying');
  assert.equal(updateCombat([gun, enemy], 0.99).filter((shot) => shot.attackerId === 'gun').length, 0);
  assert.deepEqual(updateCombat([gun, enemy], 0.02).filter((shot) => shot.attackerId === 'gun').map((shot) => shot.damage), [10]);
  assert.equal(gun.deploymentState, 'deployed');
});

test('gun packing takes two seconds before a paused move resumes', () => {
  const gun = createUnit({ id: 'gun', team: 'player', tileX: 1, tileY: 1, type: 'gun' });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 3, tileY: 1 });
  gun.order = { type: 'move', destination: { x: 8, y: 1 } };
  gun.path = [{ x: 8.5, y: 1.5 }];
  gun.moving = true;
  updateCombat([gun, enemy], 2.01);
  assert.equal(gun.deploymentState, 'deployed');
  enemy.alive = false;
  updateCombat([gun, enemy], 0.1);
  assert.equal(gun.deploymentState, 'packing');
  updateCombat([gun, enemy], 1.99);
  assert.equal(gun.moving, false);
  updateCombat([gun, enemy], 0.02);
  assert.equal(gun.moving, true);
  assert.equal(gun.deploymentState, 'packed');
});

test('unit health is initialized from its class', () => {
  assert.equal(createUnit({ id: 'i', team: 'p', tileX: 0, tileY: 0 }).hp, 100);
  assert.equal(createUnit({ id: 'g', team: 'p', tileX: 0, tileY: 0, type: 'gun' }).hp, 140);
  assert.equal(createUnit({ id: 't', team: 'p', tileX: 0, tileY: 0, type: 'tank' }).hp, 260);
  assert.equal(COMBAT_RULES.gunDeploySeconds, 2);
});

test('spawn-protected units cannot deal or receive combat damage', () => {
  const protectedPlayer = createUnit({ id: 'protected-player', team: 'player', tileX: 1, tileY: 1, spawnProtectionSeconds: 5 });
  const enemy = createUnit({ id: 'enemy', team: 'enemy', tileX: 2, tileY: 1 });
  const protectedEnemy = createUnit({ id: 'protected-enemy', team: 'enemy', tileX: 3, tileY: 1, spawnProtectionSeconds: 5 });
  assert.deepEqual(updateCombat([protectedPlayer, enemy, protectedEnemy], 0.1), []);
  assert.equal(enemy.hp, enemy.maxHp);
  assert.equal(protectedEnemy.hp, protectedEnemy.maxHp);
});
