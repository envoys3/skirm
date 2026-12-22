import { findTilePath } from './pathfinding.js';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TERRAIN } from '../map/mapData.js';

function isWalkable(x, y) {
  return x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT &&
    MAP_DATA[y][x] !== TERRAIN.ROCK && MAP_DATA[y][x] !== TERRAIN.HQ;
}

// Search nearby tiles in expanding rings so a squad gets distinct, legal slots.
function nearbyFormationTiles(centerX, centerY, count) {
  const candidates = [];
  const maxRadius = Math.max(MAP_WIDTH, MAP_HEIGHT);

  for (let radius = 0; radius <= maxRadius && candidates.length < count; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const x = centerX + dx;
        const y = centerY + dy;
        if (isWalkable(x, y)) candidates.push({ x, y, score: dx * dx + dy * dy });
      }
    }
  }

  return candidates.sort((a, b) => a.score - b.score || a.y - b.y || a.x - b.x).slice(0, count);
}

export function issueMoveOrder(unit, goalX, goalY) {
  const path = findTilePath(Math.floor(unit.x), Math.floor(unit.y), goalX, goalY);
  if (path.length === 0) return false;

  unit.path = path.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
  unit.moving = true;
  unit.order = { type: 'move', destination: { x: goalX, y: goalY } };
  return true;
}

/** Assigns a distinct nearby destination to each selected logical unit. */
export function issueGroupMoveOrder(units, goalX, goalY) {
  if (!units.length) return 0;

  const slots = nearbyFormationTiles(goalX, goalY, units.length);
  const remaining = [...units];
  const assignments = [];

  // Greedy nearest-unit assignment reduces unnecessary crossing within the group.
  for (const slot of slots) {
    let bestIndex = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const distance = Math.hypot(remaining[i].x - (slot.x + 0.5), remaining[i].y - (slot.y + 0.5));
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i;
      }
    }
    assignments.push([remaining.splice(bestIndex, 1)[0], slot]);
  }

  let issued = 0;
  for (const [unit, slot] of assignments) {
    if (issueMoveOrder(unit, slot.x, slot.y)) issued += 1;
  }
  return issued;
}

export function updateUnitMovement(unit, deltaSeconds) {
  if (!unit.moving || unit.path.length === 0 || deltaSeconds <= 0) return;

  let remainingDistance = unit.speed * deltaSeconds;
  while (remainingDistance > 0 && unit.path.length > 0) {
    const next = unit.path[0];
    const dx = next.x - unit.x;
    const dy = next.y - unit.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= remainingDistance || distance < 0.0001) {
      unit.x = next.x;
      unit.y = next.y;
      unit.path.shift();
      remainingDistance -= distance;
    } else {
      const ratio = remainingDistance / distance;
      unit.x += dx * ratio;
      unit.y += dy * ratio;
      remainingDistance = 0;
    }
  }

  if (unit.path.length === 0) unit.moving = false;
}

/**
 * Lightweight local separation keeps rendered units from occupying the same
 * space. It is deliberately a steering correction, not a second pathfinder.
 */
export function resolveUnitSpacing(units, minimumDistance = 0.58) {
  for (let i = 0; i < units.length; i += 1) {
    for (let j = i + 1; j < units.length; j += 1) {
      const a = units[i];
      const b = units[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distance = Math.hypot(dx, dy);
      if (distance >= minimumDistance) continue;
      if (distance < 0.0001) {
        const angle = ((i + 1) * 12.9898 + (j + 1) * 78.233) % (Math.PI * 2);
        dx = Math.cos(angle);
        dy = Math.sin(angle);
        distance = 0;
      } else {
        dx /= distance;
        dy /= distance;
      }
      const overlap = minimumDistance - distance;
      const aCanMove = a.moving;
      const bCanMove = b.moving;
      if (!aCanMove && !bCanMove) continue;

      const aShare = aCanMove && bCanMove ? 0.5 : aCanMove ? 1 : 0;
      const bShare = aCanMove && bCanMove ? 0.5 : bCanMove ? 1 : 0;
      const nextAX = a.x - dx * overlap * aShare;
      const nextAY = a.y - dy * overlap * aShare;
      const nextBX = b.x + dx * overlap * bShare;
      const nextBY = b.y + dy * overlap * bShare;

      if (aShare && isWalkable(Math.floor(nextAX), Math.floor(nextAY))) {
        a.x = nextAX;
        a.y = nextAY;
      }
      if (bShare && isWalkable(Math.floor(nextBX), Math.floor(nextBY))) {
        b.x = nextBX;
        b.y = nextBY;
      }
    }
  }
}
