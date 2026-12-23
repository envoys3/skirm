import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { MAP_DATA, TERRAIN } from '../map/mapData.js';
import { issueGroupMoveOrder, issueMoveOrder, updateUnitMovement, MOVEMENT_RULES } from './movement.js';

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

import { applyAnchoredZoom, calculateZoomLevels, clampZoom, applyPinchPan } from './cameraControls.js';
test('camera presets are 1x, 2x and 3x relative to strategic fit', () => {
  const [strategic, command, tactical] = calculateZoomLevels(390, 844, 576, 768);
  assert.ok(Math.abs(command - strategic * 2) < 1e-10);
  assert.ok(Math.abs(tactical - strategic * 3) < 1e-10);
  assert.ok(strategic > 0 && strategic < command && command < tactical);
});
test('zoom is clamped to strategic and tactical limits', () => {
  assert.equal(clampZoom(0.1, 0.5, 1.5), 0.5);
  assert.equal(clampZoom(3, 0.5, 1.5), 1.5);
  assert.equal(clampZoom(1, 0.5, 1.5), 1);
});
test('anchored zoom preserves the world point beneath its anchor', () => {
  const camera = {
    x: 0, y: 0, zoom: 1, scrollX: 0, scrollY: 0,
    setZoom(value) { this.zoom = value; },
    setScroll(x, y) { this.scrollX = x; this.scrollY = y; }
  };
  const before = { x: camera.scrollX + 120 / camera.zoom, y: camera.scrollY + 240 / camera.zoom };
  applyAnchoredZoom(camera, 2, 120, 240, 0.5, 3);
  const after = { x: camera.scrollX + 120 / camera.zoom, y: camera.scrollY + 240 / camera.zoom };
  assert.ok(Math.abs(before.x - after.x) < 1e-10);
  assert.ok(Math.abs(before.y - after.y) < 1e-10);
});
test('two-finger pan moves the camera while preserving the pinch anchor', () => {
  const camera = {
    x: 0, y: 0, zoom: 1, scrollX: 10, scrollY: 20,
    setZoom(value) { this.zoom = value; },
    setScroll(x, y) { this.scrollX = x; this.scrollY = y; }
  };
  const previous = { x: 100, y: 100 };
  const current = { x: 120, y: 130 };
  const worldBefore = {
    x: camera.scrollX + previous.x / camera.zoom,
    y: camera.scrollY + previous.y / camera.zoom
  };
  applyPinchPan(camera, 2, previous, current, 0.5, 3);
  const worldAfter = {
    x: camera.scrollX + current.x / camera.zoom,
    y: camera.scrollY + current.y / camera.zoom
  };
  assert.ok(Math.abs(worldBefore.x - worldAfter.x) < 1e-10);
  assert.ok(Math.abs(worldBefore.y - worldAfter.y) < 1e-10);
});

test('group movement can route 30, 50 and 80 logical units', () => {
  const starts = [];
  for (let y = 19; y < 24; y += 1) {
    for (let x = 0; x < 18; x += 1) {
      if (MAP_DATA[y][x] !== TERRAIN.ROCK && MAP_DATA[y][x] !== TERRAIN.HQ) starts.push([x, y]);
    }
  }
  for (const count of [30, 50, 80]) {
    const units = starts.slice(0, count).map(([x, y], index) =>
      createUnit({ id: `bench-${count}-${index}`, team: 'player', tileX: x, tileY: y })
    );
    assert.equal(units.length, count);
    assert.equal(issueGroupMoveOrder(units, 8, 13), count);
  }
});

import { resolveUnitSpacing } from './movement.js';
test('spacing correction separates units that start at the exact same point', () => {
  const a = createUnit({ id: 'overlap-a', team: 'player', tileX: 6, tileY: 20 });
  const b = createUnit({ id: 'overlap-b', team: 'player', tileX: 6, tileY: 20 });
  a.moving = true;
  b.moving = true;
  resolveUnitSpacing([a, b]);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 0.57);
});

import { issueAttackOrder } from './orders.js';
test('attack orders store the designated target and stop the previous move', () => {
  const a = createUnit({ id: 'attacker-a', team: 'player', tileX: 6, tileY: 20 });
  const b = createUnit({ id: 'attacker-b', team: 'player', tileX: 7, tileY: 20 });
  const target = createUnit({ id: 'enemy-target', team: 'enemy', tileX: 8, tileY: 3 });
  a.path = [{ x: 7.5, y: 19.5 }];
  a.moving = true;
  assert.equal(issueAttackOrder([a, b], target), 2);
  for (const unit of [a, b]) {
    assert.deepEqual(unit.order, { type: 'attack', targetId: 'enemy-target', targetKind: 'unit' });
    assert.equal(unit.moving, false);
    assert.deepEqual(unit.path, []);
  }
});

test('a unit waits on its original route when another unit blocks its next waypoint', () => {
  const mover = createUnit({ id: 'mover', team: 'player', tileX: 4, tileY: 4 });
  const blocker = createUnit({ id: 'blocker', team: 'enemy', tileX: 5, tileY: 4 });
  assert.equal(issueMoveOrder(mover, 6, 4), true);
  const originalPath = structuredClone(mover.path);
  for (let i = 0; i < 50; i += 1) updateUnitMovement(mover, 0.05, [mover, blocker]);
  assert.equal(mover.moving, true);
  assert.deepEqual(mover.path, originalPath);
  assert.equal(mover.blocked, true);
  assert.ok(mover.blockedSeconds >= MOVEMENT_RULES.blockedWarningSeconds);
  blocker.x += 2;
  for (let i = 0; i < 5; i += 1) updateUnitMovement(mover, 0.05, [mover, blocker]);
  assert.equal(mover.blocked, false);
  assert.ok(mover.x > 4.5);
});


test('class-specific speeds are applied to newly created logical units', () => {
  const infantry = createUnit({ id: 'speed-infantry', team: 'player', tileX: 1, tileY: 1, type: 'infantry' });
  const gun = createUnit({ id: 'speed-gun', team: 'player', tileX: 2, tileY: 1, type: 'gun' });
  const tank = createUnit({ id: 'speed-tank', team: 'player', tileX: 3, tileY: 1, type: 'tank' });
  assert.ok(infantry.speed < 2.6);
  assert.ok(infantry.speed > gun.speed);
  assert.ok(gun.speed > tank.speed);
});
