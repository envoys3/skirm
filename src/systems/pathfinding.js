import PF from 'pathfinding';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TERRAIN } from '../map/mapData.js';

const finder = new PF.AStarFinder({
  allowDiagonal: true,
  dontCrossCorners: true
});

function makeSearchGrid() {
  return new PF.Grid(
    MAP_WIDTH,
    MAP_HEIGHT,
    MAP_DATA.map((row) => row.map((terrain) =>
      terrain === TERRAIN.ROCK || terrain === TERRAIN.HQ ? 1 : 0
    ))
  );
}

/**
 * Returns [x, y] tile coordinates, excluding the start tile.
 * An empty path means no route exists. Each search gets a fresh grid
 * because PathFinding.js marks nodes during A* traversal.
 */
export function findTilePath(startX, startY, goalX, goalY) {
  const valid = (x, y) =>
    Number.isInteger(x) && Number.isInteger(y) &&
    x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT;

  if (!valid(startX, startY) || !valid(goalX, goalY)) return [];
  if (startX === goalX && startY === goalY) return [];
  const fullPath = finder.findPath(startX, startY, goalX, goalY, makeSearchGrid());
  // PathFinding.js includes the starting node; movement only needs the steps after it.
  return fullPath.slice(1);
}
