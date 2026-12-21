/* Canvas renderer. Integer-crisp pixels, image smoothing off. */
(function (root) {
  const C = root.SKIRM.CONFIG;
  const M = root.SKIRM.Map;
  const Sim = root.SKIRM.Sim;
  const Sprites = root.SKIRM.Sprites;

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    canvas.width = C.mapW * C.tile;
    canvas.height = C.mapH * C.tile;

    let atlas = null;
    let colors = null;

    function setColors(diff) {
      colors = diff;
      atlas = Sprites.buildAtlas(diff.playerColor, diff.playerDark, diff.enemyColor, diff.enemyDark);
    }

    function tileImage(map, x, y) {
      const t = map.tiles[M.idx(x, y)];
      const v = map.variant[M.idx(x, y)];
      if (t === M.MUD) return atlas.tiles.mud[v];
      if (t === M.ROCK) return atlas.tiles.rock[v];
      if (t === M.WRECK) return atlas.tiles.wreck[v];
      if (t === M.HIGH) {
        const south = y + 1 >= C.mapH || map.tiles[M.idx(x, y + 1)] !== M.HIGH;
        const east = x + 1 >= C.mapW || map.tiles[M.idx(x + 1, y)] !== M.HIGH;
        const pack = atlas.tiles.high[v];
        if (south && east) return pack.se;
        if (south) return pack.s;
        if (east) return pack.e;
        return pack.plain;
      }
      return atlas.tiles.sand[v];
    }

    function drawMap(map) {
      for (let y = 0; y < C.mapH; y++) {
        for (let x = 0; x < C.mapW; x++) {
          ctx.drawImage(tileImage(map, x, y), x * C.tile, y * C.tile);
        }
      }
    }

    function hpBar(x, y, w, hp, max, color) {
      const px = Math.round(x);
      const py = Math.round(y);
      ctx.fillStyle = "#140e08";
      ctx.fillRect(px, py, w, 3);
      const fill = Math.max(0, Math.round((hp / max) * (w - 2)));
      ctx.fillStyle = color;
      ctx.fillRect(px + 1, py + 1, fill, 1);
    }

    function drawBunker(state, team) {
      const side = state[team];
      const b = side.bunker;
      const cracked = state.cracking || side.bunkerHp < side.bunkerMax * 0.7;
      const img = cracked
        ? team === "player"
          ? atlas.bunkers.playerCrack
          : atlas.bunkers.enemyCrack
        : team === "player"
          ? atlas.bunkers.player
          : atlas.bunkers.enemy;
      ctx.drawImage(img, b.x * C.tile, b.y * C.tile);
      const color = team === "player" ? colors.playerColor : colors.enemyColor;
      hpBar(b.x * C.tile, team === "player" ? (b.y + b.h) * C.tile - 4 : b.y * C.tile, b.w * C.tile, side.bunkerHp, side.bunkerMax, color);
    }

    function drawUnit(state, u) {
      const frames = atlas.units[u.team][u.type];
      const frame = frames[Math.floor(u.anim) % 2];
      const px = Math.round(u.x * C.tile - 8);
      const py = Math.round(u.y * C.tile - 8);
      if (u.flash > 0) {
        ctx.globalAlpha = 0.7;
      }
      ctx.drawImage(frame, px, py);
      ctx.globalAlpha = 1;
      if (state.selected.indexOf(u.id) >= 0) {
        ctx.strokeStyle = "#e6cc7a";
        ctx.lineWidth = 1;
        ctx.strokeRect(px - 1, py - 1, 18, 18);
      }
      if (u.hp < u.maxHp) {
        const color = u.team === "player" ? colors.playerColor : colors.enemyColor;
        hpBar(px, py - 3, 16, u.hp, u.maxHp, color);
      }
    }

    function drawPreview(map) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#140e08";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawMap(map);
      const fake = {
        cracking: false,
        player: {
          bunker: M.bunkerOrigin("player"),
          bunkerHp: C.bunkerHp,
          bunkerMax: C.bunkerHp,
        },
        enemy: {
          bunker: M.bunkerOrigin("enemy"),
          bunkerHp: C.bunkerHp,
          bunkerMax: C.bunkerHp,
        },
      };
      drawBunker(fake, "enemy");
      drawBunker(fake, "player");
    }

    function drawMatch(state, overlay) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#140e08";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawMap(state.map);

      if (overlay && overlay.box) {
        const b = overlay.box;
        ctx.strokeStyle = "#e6cc7a";
        ctx.strokeRect(Math.round(b.x * C.tile), Math.round(b.y * C.tile), Math.round(b.w * C.tile), Math.round(b.h * C.tile));
      }
      if (overlay && overlay.dragLine) {
        const d = overlay.dragLine;
        ctx.strokeStyle = d.attack ? colors.enemyColor : "#e6cc7a";
        ctx.beginPath();
        ctx.moveTo(d.x1 * C.tile, d.y1 * C.tile);
        ctx.lineTo(d.x2 * C.tile, d.y2 * C.tile);
        ctx.stroke();
      }

      drawBunker(state, "enemy");
      drawBunker(state, "player");

      const units = state.units.slice().sort((a, b) => a.y - b.y);
      for (const u of units) drawUnit(state, u);

      for (const s of state.shots) {
        ctx.strokeStyle = s.team === "player" ? colors.playerColor : colors.enemyColor;
        ctx.beginPath();
        ctx.moveTo(s.x1 * C.tile, s.y1 * C.tile);
        ctx.lineTo(s.x2 * C.tile, s.y2 * C.tile);
        ctx.stroke();
      }

      for (const f of state.floaters) {
        Sprites.drawText(ctx, f.text, Math.round(f.x * C.tile - 4), Math.round(f.y * C.tile), f.color === "crit" ? "#e6cc7a" : "#140e08", 1);
      }

      if (state.notices.wipe) {
        ctx.fillStyle = "#140e08";
        ctx.fillRect(16, canvas.height - 22, canvas.width - 32, 14);
        Sprites.drawText(ctx, "ARMY WIPED  WAIT " + state.player.wipeLock.toFixed(1) + "S", 22, canvas.height - 18, "#e6cc7a", 1);
      } else if (state.cracking && !state.over) {
        ctx.fillStyle = "#140e08";
        ctx.fillRect(28, 8, canvas.width - 56, 14);
        Sprites.drawText(ctx, "BUNKERS CRACKING", 70, 12, "#b04a28", 1);
      }
    }

    return { setColors, drawPreview, drawMatch, canvas, ctx };
  }

  root.SKIRM.Render = { createRenderer };
})(typeof globalThis !== "undefined" ? globalThis : this);
