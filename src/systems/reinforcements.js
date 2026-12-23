import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TERRAIN } from '../map/mapData.js';
import { SUPPLY_RULES } from './supply.js';

export const REINFORCEMENT_RULES = Object.freeze({
  prepSeconds: Object.freeze({ infantry: 8, gun: 13, tank: 20 }),
  spawnProtectionSeconds: 10
});

export function createReinforcementState() {
  return { queues: { player: [], enemy: [] }, nextId: 1 };
}

export function purchaseReinforcement(state, supplies, team, type) {
  const cost = SUPPLY_RULES.unitCosts[type];
  const prepSeconds = REINFORCEMENT_RULES.prepSeconds[type];
  if (!cost || !prepSeconds || !state.queues[team] || supplies[team] < cost) return null;
  supplies[team] -= cost;
  const item = {
    id: `${team}-reinforcement-${state.nextId++}`,
    team, type, cost, remainingSeconds: prepSeconds
  };
  state.queues[team].push(item);
  return item;
}

export function cancelReinforcement(state, supplies, team, reinforcementId) {
  const queue = state.queues[team];
  if (!queue) return false;
  const index = queue.findIndex((item) => item.id === reinforcementId);
  if (index < 0) return false;
  const [item] = queue.splice(index, 1);
  supplies[team] += item.cost;
  return true;
}

function getSpawnCandidates(team) {
  // Prefer the row closest to the friendly HQ so reinforcements emerge behind the front line.
  const nearRow = team === 'player' ? 21 : 2;
  const farRow = team === 'player' ? 20 : 3;
  const columns = [8, 9, 7, 10, 6, 11];
  return [nearRow, farRow].flatMap((y) => columns.map((x) => ({ x, y })));
}

function isValidSpawnTile(tile, units) {
  if (tile.x < 0 || tile.y < 0 || tile.x >= MAP_WIDTH || tile.y >= MAP_HEIGHT) return false;
  const terrain = MAP_DATA[tile.y][tile.x];
  if (terrain === TERRAIN.ROCK || terrain === TERRAIN.COVER || terrain === TERRAIN.HQ) return false;
  const centerX = tile.x + 0.5;
  const centerY = tile.y + 0.5;
  return !units.some((unit) => unit.alive && Math.hypot(unit.x - centerX, unit.y - centerY) < 0.8);
}

/** All preparation timers advance together; ready orders wait for an open spawn slot. */
export function updateReinforcements(state, units, deltaSeconds) {
  for (const team of ['player', 'enemy']) {
    const queue = state.queues[team];
    for (const item of queue) item.remainingSeconds = Math.max(0, item.remainingSeconds - Math.max(0, deltaSeconds));
  }

  const spawned = [];
  const occupied = [...units];
  for (const team of ['player', 'enemy']) {
    const queue = state.queues[team];
    for (let index = 0; index < queue.length;) {
      const item = queue[index];
      if (item.remainingSeconds > 0) { index += 1; continue; }
      const tile = getSpawnCandidates(team).find((candidate) => isValidSpawnTile(candidate, occupied));
      if (!tile) { index += 1; continue; }
      const [ready] = queue.splice(index, 1);
      const unit = {
        id: ready.id, team: ready.team, type: ready.type,
        tileX: tile.x, tileY: tile.y,
        spawnProtectionSeconds: REINFORCEMENT_RULES.spawnProtectionSeconds
      };
      spawned.push(unit);
      occupied.push({ id: ready.id, team: ready.team, type: ready.type, x: tile.x + 0.5, y: tile.y + 0.5, alive: true });
    }
  }
  return spawned;
}
