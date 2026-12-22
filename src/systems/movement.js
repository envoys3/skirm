import { findTilePath } from './pathfinding.js';

export function issueMoveOrder(unit, goalX, goalY) {
  const path = findTilePath(
    Math.floor(unit.x),
    Math.floor(unit.y),
    goalX,
    goalY
  );

  if (path.length === 0) {
    unit.path = [];
    unit.moving = false;
    return false;
  }

  unit.path = path.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
  unit.moving = true;
  return true;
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
