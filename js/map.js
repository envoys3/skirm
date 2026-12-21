/* Mirrored desert map generation. Lanes stay tank-passable; bunkers stay clear. */
(function (root) {
  const C = root.SKIRM.CONFIG;
  const SAND = 0, MUD = 1, ROCK = 2, HIGH = 3, WRECK = 4;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function idx(x, y) {
    return y * C.mapW + x;
  }

  function inBounds(x, y) {
    return x >= 0 && y >= 0 && x < C.mapW && y < C.mapH;
  }

  function bunkerOrigin(team) {
    const x = Math.floor(C.mapW / 2) - 1;
    const y = team === "player" ? C.mapH - C.bunkerTiles : 0;
    return { x, y, w: C.bunkerTiles, h: C.bunkerTiles };
  }

  function bunkerCenter(team) {
    const b = bunkerOrigin(team);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  function isLane(x) {
    return (x >= 7 && x <= 10) || (x >= 1 && x <= 2) || (x >= 15 && x <= 16);
  }

  function nearBunker(x, y) {
    const pb = bunkerOrigin("player");
    const eb = bunkerOrigin("enemy");
    const pad = 2;
    const near = (b) =>
      x >= b.x - pad && x < b.x + b.w + pad && y >= b.y - pad && y < b.y + b.h + pad;
    return near(pb) || near(eb);
  }

  function paintBlob(tiles, rng, cx, cy, r, kind, allowLane) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (!inBounds(x, y) || nearBunker(x, y)) continue;
        if (!allowLane && isLane(x) && kind === ROCK) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r + rng() * 1.4) {
          if (kind === ROCK && isLane(x)) continue;
          tiles[idx(x, y)] = kind;
        }
      }
    }
  }

  function paintWall(tiles, rng, x0, y0, len, horiz) {
    for (let i = 0; i < len; i++) {
      const x = horiz ? x0 + i : x0;
      const y = horiz ? y0 : y0 + i;
      if (!inBounds(x, y) || nearBunker(x, y) || isLane(x)) continue;
      tiles[idx(x, y)] = ROCK;
      if (rng() < 0.35) {
        const sx = x + (horiz ? 0 : rng() < 0.5 ? -1 : 1);
        const sy = y + (horiz ? (rng() < 0.5 ? -1 : 1) : 0);
        if (inBounds(sx, sy) && !nearBunker(sx, sy) && !isLane(sx)) tiles[idx(sx, sy)] = ROCK;
      }
    }
  }

  function mirror(tiles) {
    for (let y = 0; y < Math.floor(C.mapH / 2); y++) {
      const my = C.mapH - 1 - y;
      for (let x = 0; x < C.mapW; x++) {
        tiles[idx(x, y)] = tiles[idx(x, my)];
      }
    }
  }

  function countKind(tiles, kind) {
    let n = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === kind) n++;
    return n;
  }

  function clearProtected(tiles) {
    for (let y = 0; y < C.mapH; y++) {
      for (let x = 0; x < C.mapW; x++) {
        if (nearBunker(x, y)) tiles[idx(x, y)] = SAND;
        if (isLane(x) && tiles[idx(x, y)] === ROCK) tiles[idx(x, y)] = SAND;
      }
    }
    const pb = bunkerOrigin("player");
    const eb = bunkerOrigin("enemy");
    for (const b of [pb, eb]) {
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) tiles[idx(x, y)] = SAND;
      }
    }
  }

  function generateMap(seed) {
    const rng = mulberry32(seed || 1);
    let tiles = new Uint8Array(C.mapW * C.mapH);
    let tries = 0;
    while (tries++ < 40) {
      tiles = new Uint8Array(C.mapW * C.mapH);
      const halfTop = Math.floor(C.mapH / 2);

      paintBlob(tiles, rng, 4 + Math.floor(rng() * 2), halfTop + 2 + Math.floor(rng() * 3), 2, MUD, true);
      paintBlob(tiles, rng, 12 + Math.floor(rng() * 2), halfTop + 3 + Math.floor(rng() * 3), 2, MUD, true);
      if (rng() < 0.8) paintBlob(tiles, rng, 5, halfTop + 6, 1, MUD, true);

      paintWall(tiles, rng, 4, halfTop + 1 + Math.floor(rng() * 2), 3 + Math.floor(rng() * 2), false);
      paintWall(tiles, rng, 13, halfTop + 2 + Math.floor(rng() * 2), 3 + Math.floor(rng() * 2), false);
      if (rng() < 0.7) paintWall(tiles, rng, 4, halfTop + 5, 2, true);

      paintBlob(tiles, rng, 4, halfTop + 4 + Math.floor(rng() * 2), 2, HIGH, true);
      paintBlob(tiles, rng, 13, halfTop + 1 + Math.floor(rng() * 2), 2, HIGH, true);
      paintBlob(tiles, rng, 8 + Math.floor(rng() * 2), halfTop + 5, 1, HIGH, true);

      const wreckN = 4 + Math.floor(rng() * 4);
      for (let i = 0; i < wreckN; i++) {
        const x = 3 + Math.floor(rng() * 12);
        const y = halfTop + Math.floor(rng() * (halfTop - 3));
        if (!nearBunker(x, y) && tiles[idx(x, y)] === SAND) tiles[idx(x, y)] = WRECK;
      }

      clearProtected(tiles);
      mirror(tiles);
      clearProtected(tiles);

      if (countKind(tiles, MUD) >= 8 && countKind(tiles, ROCK) >= 6 && countKind(tiles, HIGH) >= 8) {
        break;
      }
    }

    if (countKind(tiles, MUD) < 8) {
      tiles[idx(4, 16)] = MUD;
      tiles[idx(5, 16)] = MUD;
      tiles[idx(4, 17)] = MUD;
      tiles[idx(13, 16)] = MUD;
      tiles[idx(4, 7)] = MUD;
      tiles[idx(5, 7)] = MUD;
      tiles[idx(4, 6)] = MUD;
      tiles[idx(13, 7)] = MUD;
    }
    if (countKind(tiles, ROCK) < 6) {
      tiles[idx(4, 15)] = ROCK;
      tiles[idx(4, 16)] = ROCK;
      tiles[idx(13, 15)] = ROCK;
      tiles[idx(4, 8)] = ROCK;
      tiles[idx(4, 7)] = ROCK;
      tiles[idx(13, 8)] = ROCK;
    }
    if (countKind(tiles, HIGH) < 8) {
      tiles[idx(5, 18)] = HIGH;
      tiles[idx(6, 18)] = HIGH;
      tiles[idx(12, 18)] = HIGH;
      tiles[idx(13, 18)] = HIGH;
      tiles[idx(5, 5)] = HIGH;
      tiles[idx(6, 5)] = HIGH;
      tiles[idx(12, 5)] = HIGH;
      tiles[idx(13, 5)] = HIGH;
    }
    clearProtected(tiles);

    const variant = new Uint8Array(C.mapW * C.mapH);
    for (let i = 0; i < variant.length; i++) variant[i] = Math.floor(rng() * 4);

    return {
      seed,
      w: C.mapW,
      h: C.mapH,
      tiles,
      variant,
      SAND, MUD, ROCK, HIGH, WRECK,
    };
  }

  function tileAt(map, x, y) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!inBounds(tx, ty)) return ROCK;
    return map.tiles[idx(tx, ty)];
  }

  function walkable(map, x, y, unitType) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!inBounds(tx, ty)) return false;
    const t = map.tiles[idx(tx, ty)];
    if (t === ROCK && unitType === "tank") return false;
    const pb = bunkerOrigin("player");
    const eb = bunkerOrigin("enemy");
    const inB = (b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h;
    if (inB(pb) || inB(eb)) return false;
    return true;
  }

  function nearestWalkable(map, x, y, unitType) {
    if (walkable(map, x, y, unitType)) return { x, y };
    const sx = Math.floor(x);
    const sy = Math.floor(y);
    for (let r = 1; r < 10; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = sx + dx + 0.5;
          const ny = sy + dy + 0.5;
          if (walkable(map, nx, ny, unitType)) return { x: nx, y: ny };
        }
      }
    }
    return { x: C.mapW / 2, y: C.mapH / 2 };
  }

  root.SKIRM.Map = {
    SAND, MUD, ROCK, HIGH, WRECK,
    generateMap,
    tileAt,
    walkable,
    nearestWalkable,
    bunkerOrigin,
    bunkerCenter,
    isLane,
    nearBunker,
    idx,
    inBounds,
    mulberry32,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
