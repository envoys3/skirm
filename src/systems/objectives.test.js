import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnit } from '../units/unit.js';
import { createObjectives, updateObjectives, isObjectiveIncomeActive, OBJECTIVE_RULES } from './objectives.js';

function unit(id, team, x, y, extras = {}) {
  return { ...createUnit({ id, team, tileX: x, tileY: y }), ...extras };
}

test('creates the three agreed central objectives with ten-second capture time', () => {
  const objectives = createObjectives();
  assert.deepEqual(objectives.map(({ id, x, y }) => [id, x, y]), [
    ['north', 9, 5], ['center', 9, 12], ['south', 9, 19]
  ]);
  assert.equal(OBJECTIVE_RULES.captureSeconds, 10);
  assert.equal(OBJECTIVE_RULES.radius, 2);
});

test('one unit captures a neutral objective in ten seconds', () => {
  const [objective] = createObjectives();
  const player = unit('p1', 'player', 9, 5);
  assert.deepEqual(updateObjectives([objective], [player], 9.9), []);
  assert.equal(objective.owner, null);
  const events = updateObjectives([objective], [player], 0.1);
  assert.deepEqual(events, [{ objectiveId: 'north', previousOwner: null, owner: 'player' }]);
  assert.equal(objective.owner, 'player');
});

test('unit count and unit type do not accelerate capture', () => {
  const [objective] = createObjectives();
  const group = [unit('p1', 'player', 9, 5), unit('p2', 'player', 9, 5, { type: 'tank' }), unit('p3', 'player', 9, 5, { type: 'gun' })];
  updateObjectives([objective], group, 5);
  assert.equal(objective.captureProgress, 5);
  assert.equal(objective.owner, null);
});

test('contested objectives pause capture and preserve progress', () => {
  const [objective] = createObjectives();
  const player = unit('p1', 'player', 9, 5);
  const enemy = unit('e1', 'enemy', 9, 5);
  updateObjectives([objective], [player], 4);
  updateObjectives([objective], [player, enemy], 20);
  assert.equal(objective.contested, true);
  assert.equal(objective.captureProgress, 4);
  updateObjectives([objective], [player], 2);
  assert.equal(objective.captureProgress, 6);
});

test('capture pauses when every capturing unit is fighting and resumes later', () => {
  const [objective] = createObjectives();
  const fighting = unit('p1', 'player', 9, 5, { combatTargetId: 'enemy' });
  updateObjectives([objective], [fighting], 5);
  assert.equal(objective.captureProgress, 0);
  fighting.combatTargetId = null;
  updateObjectives([objective], [fighting], 3);
  assert.equal(objective.captureProgress, 3);
});

test('a non-fighting unit keeps capture moving while another unit fights', () => {
  const [objective] = createObjectives();
  const fighting = unit('p1', 'player', 9, 5, { combatTargetId: 'enemy' });
  const free = unit('p2', 'player', 9, 5);
  updateObjectives([objective], [fighting, free], 2);
  assert.equal(objective.captureProgress, 2);
});

test('owned objective changes hands only after the full capture time', () => {
  const [objective] = createObjectives();
  objective.owner = 'player';
  const enemy = unit('e1', 'enemy', 9, 5);
  updateObjectives([objective], [enemy], 9.5);
  assert.equal(objective.owner, 'player');
  updateObjectives([objective], [enemy], 0.5);
  assert.equal(objective.owner, 'enemy');
});

test('owned objective pauses enemy capture if owner returns; progress does not decay', () => {
  const [objective] = createObjectives();
  objective.owner = 'player';
  const enemy = unit('e1', 'enemy', 9, 5);
  const player = unit('p1', 'player', 9, 5);
  updateObjectives([objective], [enemy], 3);
  updateObjectives([objective], [enemy, player], 5);
  assert.equal(objective.contested, true);
  assert.equal(objective.captureProgress, 3);
  updateObjectives([objective], [player], 5);
  assert.equal(objective.owner, 'player');
  assert.equal(objective.captureProgress, 3);
});

test('neutral objective resets partial progress when the other team takes over', () => {
  const [objective] = createObjectives();
  const player = unit('p1', 'player', 9, 5);
  const enemy = unit('e1', 'enemy', 9, 5);
  updateObjectives([objective], [player], 4);
  updateObjectives([objective], [enemy], 1);
  assert.equal(objective.captureTeam, 'enemy');
  assert.equal(objective.captureProgress, 1);
});

test('objective income stops whenever an enemy is present in the zone', () => {
  const [objective] = createObjectives();
  objective.owner = 'player';
  const player = unit('p1', 'player', 9, 5);
  const enemy = unit('e1', 'enemy', 9, 5);
  assert.equal(isObjectiveIncomeActive(objective, [player]), true);
  assert.equal(isObjectiveIncomeActive(objective, [player, enemy]), false);
  assert.equal(isObjectiveIncomeActive(objective, [player, { ...enemy, alive: false }]), true);
});
