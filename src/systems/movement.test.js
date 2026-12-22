import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { MAP_DATA, TERRAIN } from '../map/mapData.js';
import { issueGroupMoveOrder, issueMoveOrder, updateUnitMovement } from './movement.js';

test('group movement assigns distinct reachable destination tiles', () => {
  const units = [
    createUnit({ id: 'a', team: 'player', tileX: 6, tileY: 20 }),
    createUnit({ id: 'b', team: 'player', tileX: 8, tileY: 20 }),
    createUnit({ id: 'c', team: 'player', tileX: 10, tileY: 20 })
  ];
  assert.equal(issueGroupMoveOrder(units, 8, 14), 3);
  const destinations = units.map((unit) => unit.path.at(-1));
  assert.equal(new Set(destinations.map(({ x, y }) => `${x},${y}`)).size, 3);
  for (const unit of units) {
    assert.ok(unit.moving);
    for (const point of unit.path) {
      const x = Math.floor(point.x);
      const y = Math.floor(point.y);
      assert.notEqual(MAP_DATA[y][x], TERRAIN.ROCK);
      assert.notEqual(MAP_DATA[y][x], TERRAIN.HQ);
    }
  }
});

test('movement advances along its route and finishes at the destination', () => {
  const unit = createUnit({ id: 'test', team: 'player', tileX: 6, tileY: 20 });
  assert.equal(issueMoveOrder(unit, 6, 19), true);
  for (let i = 0; i < 100 && unit.moving; i += 1) updateUnitMovement(unit, 0.05);
  assert.equal(unit.moving, false);
  assert.equal(unit.x, 6.5);
  assert.equal(unit.y, 19.5);
});

test('an invalid replacement order does not erase the current route', () => {
  const unit = createUnit({ id: 'test', team: 'player', tileX: 6, tileY: 20 });
  assert.equal(issueMoveOrder(unit, 6, 19), true);
  const originalPath = structuredClone(unit.path);
  assert.equal(issueMoveOrder(unit, -1, 19), false);
  assert.deepEqual(unit.path, originalPath);
  assert.equal(unit.moving, true);
});
