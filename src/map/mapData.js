export const MAP_WIDTH = 18;
export const MAP_HEIGHT = 24;
export const TILE_SIZE = 32;

export const TERRAIN = Object.freeze({
  OPEN: 0,
  ROCK: 1,
  COVER: 2,
  OBJECTIVE: 3,
  HQ: 4
});

const grid = Array.from({ length: MAP_HEIGHT }, () => Array(MAP_WIDTH).fill(TERRAIN.OPEN));

function paintRect(x1, y1, x2, y2, terrain) {
  for (let y = y1; y <= y2; y += 1) {
    for (let x = x1; x <= x2; x += 1) grid[y][x] = terrain;
  }
}

// Approved symmetric Open Front layout.
for (const [x, y] of [[4, 7], [12, 7], [4, 15], [12, 15]]) {
  paintRect(x, y, x + 1, y + 1, TERRAIN.ROCK);
}

paintRect(13, 5, 17, 5, TERRAIN.COVER);
paintRect(13, 10, 17, 10, TERRAIN.COVER);
paintRect(0, 13, 4, 13, TERRAIN.COVER);
paintRect(0, 18, 4, 18, TERRAIN.COVER);

for (const y of [4, 11, 18]) paintRect(8, y, 9, y + 1, TERRAIN.OBJECTIVE);
paintRect(8, 0, 9, 1, TERRAIN.HQ);
paintRect(8, 22, 9, 23, TERRAIN.HQ);

export const MAP_DATA = grid.map((row) => [...row]);
