/* Deterministic match simulation: economy, troops, combat, bunkers, win/lose. */
(function (root) {
  const C = root.SKIRM.CONFIG;
  const M = root.SKIRM.Map;

  const COUNTER = { infantry: "gun", gun: "tank", tank: "infantry" };

  let nextId = 1;

  function dist(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return Math.hypot(dx, dy);
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function living(state, team) {
    return state.units.filter((u) => u.hp > 0 && (!team || u.team === team));
  }

  function popUsed(state, team) {
    return living(state, team).length;
  }

  function incomeRate(state, team) {
    const base = state.time >= C.incomeSwitchAt ? C.incomeLate : C.incomeEarly;
    const lock = team === "player" ? state.player.wipeLock : state.enemy.wipeLock;
    return lock > 0 ? base * C.wipeIncomeMul : base;
  }

  function unitRange(state, u) {
    const spec = C.types[u.type];
    let r = spec.range;
    if (spec.highGroundBonus && M.tileAt(state.map, u.x, u.y) === M.HIGH) {
      r *= C.highGroundRangeMul;
    }
    return r;
  }

  function bunkerHitPoint(team, x, y) {
    const b = M.bunkerOrigin(team);
    return {
      x: clamp(x, b.x, b.x + b.w),
      y: clamp(y, b.y, b.y + b.h),
    };
  }

  function distToBunker(u, team) {
    const p = bunkerHitPoint(team, u.x, u.y);
    return dist(u.x, u.y, p.x, p.y);
  }

  function findUnit(state, id) {
    return state.units.find((u) => u.id === id && u.hp > 0) || null;
  }

  function spawnPoint(state, team, type) {
    const b = M.bunkerOrigin(team);
    const spots = [];
    if (team === "player") {
      for (let x = b.x - 2; x <= b.x + b.w + 1; x++) {
        spots.push({ x: x + 0.5, y: b.y - 0.55 });
      }
      spots.push({ x: b.x - 0.55, y: b.y - 0.2 });
      spots.push({ x: b.x + b.w + 0.55, y: b.y - 0.2 });
    } else {
      for (let x = b.x - 2; x <= b.x + b.w + 1; x++) {
        spots.push({ x: x + 0.5, y: b.y + b.h + 0.55 });
      }
      spots.push({ x: b.x - 0.55, y: b.y + b.h + 0.2 });
      spots.push({ x: b.x + b.w + 0.55, y: b.y + b.h + 0.2 });
    }
    let best = null;
    let bestScore = Infinity;
    for (const s of spots) {
      if (!M.walkable(state.map, s.x, s.y, type)) continue;
      let crowd = 0;
      for (const u of living(state, team)) crowd += 1 / (0.2 + dist(u.x, u.y, s.x, s.y));
      if (crowd < bestScore) {
        bestScore = crowd;
        best = s;
      }
    }
    if (best) return best;
    const c = M.bunkerCenter(team);
    return M.nearestWalkable(state.map, c.x, team === "player" ? c.y - 2 : c.y + 2, type);
  }

  function heuristic(ax, ay, bx, by) {
    return Math.abs(ax - bx) + Math.abs(ay - by);
  }

  function findPath(state, unit, tx, ty) {
    const goal = M.nearestWalkable(state.map, tx, ty, unit.type);
    const sx = Math.floor(unit.x);
    const sy = Math.floor(unit.y);
    const gx = Math.floor(goal.x);
    const gy = Math.floor(goal.y);
    if (sx === gx && sy === gy) return [{ x: goal.x, y: goal.y }];

    const w = C.mapW;
    const h = C.mapH;
    const key = (x, y) => y * w + x;
    const open = [{ x: sx, y: sy, f: 0 }];
    const came = new Int16Array(w * h).fill(-1);
    const gScore = new Float32Array(w * h).fill(1e9);
    const closed = new Uint8Array(w * h);
    gScore[key(sx, sy)] = 0;
    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41],
    ];

    let found = false;
    let guard = 0;
    while (open.length && guard++ < 800) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0];
      const ck = key(cur.x, cur.y);
      if (closed[ck]) continue;
      closed[ck] = 1;
      if (cur.x === gx && cur.y === gy) {
        found = true;
        break;
      }
      for (const [dx, dy, cost] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!M.inBounds(nx, ny)) continue;
        if (!M.walkable(state.map, nx + 0.5, ny + 0.5, unit.type)) continue;
        if (dx !== 0 && dy !== 0) {
          if (!M.walkable(state.map, cur.x + dx + 0.5, cur.y + 0.5, unit.type)) continue;
          if (!M.walkable(state.map, cur.x + 0.5, cur.y + dy + 0.5, unit.type)) continue;
        }
        const nk = key(nx, ny);
        if (closed[nk]) continue;
        const mud = unit.type === "tank" && state.map.tiles[nk] === M.MUD ? 1.7 : 1;
        const ng = gScore[ck] + cost * mud;
        if (ng < gScore[nk]) {
          gScore[nk] = ng;
          came[nk] = ck;
          open.push({ x: nx, y: ny, f: ng + heuristic(nx, ny, gx, gy) });
        }
      }
    }

    if (!found) return [{ x: goal.x, y: goal.y }];
    const path = [];
    let ck = key(gx, gy);
    while (ck >= 0) {
      const x = ck % w;
      const y = Math.floor(ck / w);
      path.push({ x: x + 0.5, y: y + 0.5 });
      if (x === sx && y === sy) break;
      ck = came[ck];
    }
    path.reverse();
    if (path.length) path[path.length - 1] = { x: goal.x, y: goal.y };
    return path;
  }

  function setPath(state, unit, x, y) {
    unit.path = findPath(state, unit, x, y);
    unit.pathI = 0;
    unit.destX = x;
    unit.destY = y;
    unit.repathAt = state.time + 0.4;
    const tx = Math.floor(unit.x);
    const ty = Math.floor(unit.y);
    while (unit.pathI < unit.path.length - 1) {
      const wp = unit.path[unit.pathI];
      const sameTile = Math.floor(wp.x) === tx && Math.floor(wp.y) === ty;
      if (sameTile || dist(unit.x, unit.y, wp.x, wp.y) <= 0.8) unit.pathI++;
      else break;
    }
  }

  function maybeRepath(state, unit, x, y) {
    const destMoved = dist(unit.destX, unit.destY, x, y) > 0.9;
    const stale = !unit.path.length || unit.pathI >= unit.path.length || state.time >= (unit.repathAt || 0);
    if (destMoved || stale) setPath(state, unit, x, y);
  }

  function createMatch(opts) {
    nextId = 1;
    const difficulty = C.difficulties[opts.difficulty] ? opts.difficulty : "patrol";
    const seed = opts.seed != null ? opts.seed : ((Math.random() * 1e9) | 0);
    const map = M.generateMap(seed);
    const pb = M.bunkerOrigin("player");
    const eb = M.bunkerOrigin("enemy");
    return {
      difficulty,
      seed,
      map,
      time: 0,
      over: false,
      result: null,
      cracking: false,
      units: [],
      shots: [],
      floaters: [],
      player: {
        team: "player",
        gold: C.startGold,
        wipeLock: 0,
        hadArmy: false,
        bunkerHp: C.bunkerHp,
        bunkerMax: C.bunkerHp,
        bunker: pb,
        lastBunkerHit: null,
        wiped: false,
      },
      enemy: {
        team: "enemy",
        gold: C.startGold,
        wipeLock: 0,
        hadArmy: false,
        bunkerHp: C.bunkerHp,
        bunkerMax: C.bunkerHp,
        bunker: eb,
        lastBunkerHit: null,
        wiped: false,
      },
      selected: [],
      notices: { wipe: false, crack: false },
    };
  }

  function canBuy(state, team, type) {
    const side = state[team];
    if (state.over) return false;
    if (!C.types[type]) return false;
    if (side.wipeLock > 0) return false;
    if (side.gold < C.prices[type]) return false;
    if (popUsed(state, team) >= C.popCap) return false;
    return true;
  }

  function buy(state, team, type) {
    if (!canBuy(state, team, type)) return null;
    const side = state[team];
    side.gold -= C.prices[type];
    const spec = C.types[type];
    const p = spawnPoint(state, team, type);
    const unit = {
      id: nextId++,
      team,
      type,
      x: p.x,
      y: p.y,
      hp: spec.hp,
      maxHp: spec.hp,
      cooldown: 0,
      order: "hold",
      targetId: null,
      targetBunker: false,
      destX: p.x,
      destY: p.y,
      path: [],
      pathI: 0,
      repathAt: 0,
      face: team === "player" ? -1 : 1,
      anim: 0,
      flash: 0,
    };
    state.units.push(unit);
    side.hadArmy = true;
    return unit;
  }

  function issueMove(state, ids, x, y, attackMove) {
    for (const id of ids) {
      const u = findUnit(state, id);
      if (!u || u.team !== "player") continue;
      u.order = attackMove ? "march" : "move";
      u.targetId = null;
      u.targetBunker = false;
      setPath(state, u, x, y);
    }
  }

  function issueAttack(state, ids, target) {
    for (const id of ids) {
      const u = findUnit(state, id);
      if (!u || u.team !== "player") continue;
      u.order = "attack";
      if (target.kind === "bunker") {
        u.targetId = null;
        u.targetBunker = true;
        const c = M.bunkerCenter("enemy");
        setPath(state, u, c.x, c.y + 1.6);
      } else {
        u.targetBunker = false;
        u.targetId = target.id;
        const t = findUnit(state, target.id);
        if (t) setPath(state, u, t.x, t.y);
      }
    }
  }

  function issueMarch(state, team, ids) {
    const foe = team === "player" ? "enemy" : "player";
    const c = M.bunkerCenter(foe);
    const destY = foe === "enemy" ? c.y + 1.7 : c.y - 1.7;
    const list = ids && ids.length ? ids : living(state, team).map((u) => u.id);
    for (const id of list) {
      const u = findUnit(state, id);
      if (!u || u.team !== team) continue;
      u.order = "march";
      u.targetId = null;
      u.targetBunker = true;
      setPath(state, u, c.x, destY);
    }
  }

  function issueHold(state, team, ids) {
    const list = ids && ids.length ? ids : living(state, team).map((u) => u.id);
    for (const id of list) {
      const u = findUnit(state, id);
      if (!u || u.team !== team) continue;
      u.order = "hold";
      u.targetId = null;
      u.targetBunker = false;
      u.path = [];
      u.destX = u.x;
      u.destY = u.y;
    }
  }

  function issueFlank(state, team, ids, side) {
    const foe = team === "player" ? "enemy" : "player";
    const x = side === "left" ? 1.5 : C.mapW - 1.5;
    const midY = C.mapH / 2;
    const c = M.bunkerCenter(foe);
    const list = ids && ids.length ? ids : living(state, team).map((u) => u.id);
    for (const id of list) {
      const u = findUnit(state, id);
      if (!u || u.team !== team) continue;
      u.order = "march";
      u.targetBunker = true;
      u.targetId = null;
      const path1 = findPath(state, u, x, midY);
      const ghost = { type: u.type, x: x, y: midY };
      const path2 = findPath(state, ghost, c.x, foe === "enemy" ? c.y + 1.7 : c.y - 1.7);
      u.path = path1.concat(path2);
      u.pathI = 0;
      u.destX = c.x;
      u.destY = c.y;
    }
  }

  function issueMiddle(state, team, ids) {
    const foe = team === "player" ? "enemy" : "player";
    const c = M.bunkerCenter(foe);
    const list = ids && ids.length ? ids : living(state, team).map((u) => u.id);
    for (const id of list) {
      const u = findUnit(state, id);
      if (!u || u.team !== team) continue;
      u.order = "march";
      u.targetBunker = true;
      u.targetId = null;
      const path1 = findPath(state, u, C.mapW / 2, C.mapH / 2);
      const ghost = { type: u.type, x: C.mapW / 2, y: C.mapH / 2 };
      const path2 = findPath(state, ghost, c.x, foe === "enemy" ? c.y + 1.7 : c.y - 1.7);
      u.path = path1.concat(path2);
      u.pathI = 0;
    }
  }

  function closestEnemy(state, u, range) {
    let best = null;
    let bestD = range;
    for (const e of living(state, u.team === "player" ? "enemy" : "player")) {
      const d = dist(u.x, u.y, e.x, e.y);
      if (d <= bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  function applyDamage(state, attacker, target, amount, vsBunker) {
    if (vsBunker) {
      const side = state[target];
      if (side.bunkerHp <= 0) return;
      side.bunkerHp = Math.max(0, side.bunkerHp - amount);
      side.lastBunkerHit = attacker.team;
      const c = M.bunkerCenter(target);
      state.floaters.push({ x: c.x, y: c.y, text: String(Math.round(amount)), life: 0.6, color: "hit" });
    } else {
      if (target.hp <= 0) return;
      target.hp = Math.max(0, target.hp - amount);
      target.flash = 0.12;
      state.floaters.push({
        x: target.x,
        y: target.y - 0.4,
        text: String(Math.round(amount)),
        life: 0.5,
        color: amount >= C.types[attacker.type].damage * 1.5 ? "crit" : "hit",
      });
    }
  }

  function fire(state, u, targetUnit, bunkerTeam) {
    const spec = C.types[u.type];
    u.cooldown = spec.cooldown;
    let dmg;
    let tx, ty;
    if (bunkerTeam) {
      dmg = spec.bunkerDamage;
      const p = bunkerHitPoint(bunkerTeam, u.x, u.y);
      tx = p.x;
      ty = p.y;
      applyDamage(state, u, bunkerTeam, dmg, true);
    } else {
      dmg = spec.damage;
      if (COUNTER[u.type] === targetUnit.type) dmg *= C.counterMul;
      tx = targetUnit.x;
      ty = targetUnit.y;
      applyDamage(state, u, targetUnit, dmg, false);
    }
    state.shots.push({
      x1: u.x, y1: u.y, x2: tx, y2: ty,
      life: 0.1,
      team: u.team,
      heavy: u.type !== "infantry",
    });
  }

  function followPath(state, u, dt) {
    if (!u.path || u.pathI >= u.path.length) return true;
    const spec = C.types[u.type];
    let speed = spec.speed;
    if (spec.mudSlow && M.tileAt(state.map, u.x, u.y) === M.MUD) speed *= C.mudSpeedMul;
    let left = speed * dt;
    const arrive = 0.62;
    while (left > 0 && u.pathI < u.path.length) {
      const wp = u.path[u.pathI];
      const d = dist(u.x, u.y, wp.x, wp.y);
      if (d < arrive) {
        u.pathI++;
        continue;
      }
      const step = Math.min(left, d);
      u.x += ((wp.x - u.x) / d) * step;
      u.y += ((wp.y - u.y) / d) * step;
      u.face = wp.y < u.y ? -1 : 1;
      left -= step;
      u.anim += step * 6;
    }
    return u.pathI >= u.path.length;
  }

  function separate(state) {
    const us = living(state);
    for (let i = 0; i < us.length; i++) {
      for (let j = i + 1; j < us.length; j++) {
        const a = us[i];
        const b = us[j];
        const ra = C.types[a.type].radius;
        const rb = C.types[b.type].radius;
        const d = dist(a.x, a.y, b.x, b.y);
        const min = ra + rb;
        if (d > 0 && d < min) {
          const push = (min - d) * 0.28;
          const nx = (a.x - b.x) / d;
          const ny = (a.y - b.y) / d;
          a.x += nx * push;
          a.y += ny * push;
          b.x -= nx * push;
          b.y -= ny * push;
        }
      }
    }
    for (const u of us) {
      u.x = clamp(u.x, 0.3, C.mapW - 0.3);
      u.y = clamp(u.y, 0.3, C.mapH - 0.3);
      if (!M.walkable(state.map, u.x, u.y, u.type)) {
        const n = M.nearestWalkable(state.map, u.x, u.y, u.type);
        u.x = n.x;
        u.y = n.y;
      }
    }
  }

  function tryShoot(state, u) {
    if (u.cooldown > 0) return false;
    const range = unitRange(state, u) + C.acquirePad;
    if (u.targetId) {
      const t = findUnit(state, u.targetId);
      if (t && dist(u.x, u.y, t.x, t.y) <= range) {
        fire(state, u, t, null);
        return true;
      }
    }
    if (u.targetBunker) {
      const foe = u.team === "player" ? "enemy" : "player";
      if (distToBunker(u, foe) <= range) {
        fire(state, u, null, foe);
        return true;
      }
    }
    const e = closestEnemy(state, u, range);
    if (e) {
      fire(state, u, e, null);
      return true;
    }
    const foe = u.team === "player" ? "enemy" : "player";
    if ((u.order === "march" || u.order === "attack") && distToBunker(u, foe) <= range) {
      fire(state, u, null, foe);
      return true;
    }
    return false;
  }

  function updateUnit(state, u, dt) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    u.flash = Math.max(0, u.flash - dt);
    const spec = C.types[u.type];
    const range = unitRange(state, u);

    if (u.order === "hold") {
      tryShoot(state, u);
      return;
    }

    if (u.order === "attack") {
      if (u.targetBunker) {
        const foe = u.team === "player" ? "enemy" : "player";
        if (distToBunker(u, foe) <= range + C.acquirePad) {
          tryShoot(state, u);
        } else {
          if (!u.path.length || u.pathI >= u.path.length) {
            const c = M.bunkerCenter(foe);
            maybeRepath(state, u, c.x, foe === "enemy" ? c.y + 1.6 : c.y - 1.6);
          }
          followPath(state, u, dt);
          tryShoot(state, u);
        }
        return;
      }
      const t = findUnit(state, u.targetId);
      if (!t) {
        u.order = "hold";
        tryShoot(state, u);
        return;
      }
      if (dist(u.x, u.y, t.x, t.y) <= range + C.acquirePad) {
        tryShoot(state, u);
      } else {
        maybeRepath(state, u, t.x, t.y);
        followPath(state, u, dt);
        tryShoot(state, u);
      }
      return;
    }

    if (u.order === "march") {
      const aggro = range + C.aggroPad;
      const threat = closestEnemy(state, u, aggro);
      if (threat) {
        u.targetId = threat.id;
        if (dist(u.x, u.y, threat.x, threat.y) <= range + C.acquirePad) {
          tryShoot(state, u);
        } else {
          maybeRepath(state, u, threat.x, threat.y);
          followPath(state, u, dt);
          tryShoot(state, u);
        }
        return;
      }
      u.targetId = null;
      const foe = u.team === "player" ? "enemy" : "player";
      if (distToBunker(u, foe) <= range + C.acquirePad) {
        u.targetBunker = true;
        tryShoot(state, u);
        return;
      }
      if (!u.path.length || u.pathI >= u.path.length) {
        const c = M.bunkerCenter(foe);
        setPath(state, u, c.x, foe === "enemy" ? c.y + 1.7 : c.y - 1.7);
      }
      followPath(state, u, dt);
      tryShoot(state, u);
      return;
    }

    // move
    const arrived = followPath(state, u, dt);
    tryShoot(state, u);
    if (arrived) u.order = "hold";
  }

  function checkWipe(state, team) {
    const side = state[team];
    const n = popUsed(state, team);
    if (n > 0) {
      side.hadArmy = true;
      side.wiped = false;
    }
    if (side.hadArmy && n === 0 && !side.wiped && !state.over) {
      side.wipeLock = C.wipeLockSeconds;
      side.wiped = true;
    }
  }

  function finishIfNeeded(state) {
    const pDead = state.player.bunkerHp <= 0;
    const eDead = state.enemy.bunkerHp <= 0;
    if (!pDead && !eDead) return;
    state.over = true;
    const pCrack = state.player.lastBunkerHit === "crack";
    const eCrack = state.enemy.lastBunkerHit === "crack";
    if (pDead && eDead) {
      state.result = {
        outcome: "draw",
        reason: "both bunkers fell together",
      };
    } else if (eDead) {
      state.result = {
        outcome: "win",
        reason: eCrack
          ? "enemy bunker cracked first after 3:00"
          : "enemy bunker destroyed by your troops",
      };
    } else {
      state.result = {
        outcome: "lose",
        reason: pCrack ? "your bunker cracked first" : "your bunker destroyed",
      };
    }
  }

  function step(state, dt) {
    if (state.over) return;
    dt = Math.min(dt, 0.05);
    state.time += dt;

    for (const team of ["player", "enemy"]) {
      const side = state[team];
      if (side.wipeLock > 0) side.wipeLock = Math.max(0, side.wipeLock - dt);
      side.gold += incomeRate(state, team) * dt;
    }

    if (state.time >= C.crackAt) {
      state.cracking = true;
      state.notices.crack = true;
      const crack = C.crackDps * dt;
      if (state.player.bunkerHp > 0) {
        state.player.bunkerHp = Math.max(0, state.player.bunkerHp - crack);
        if (state.player.bunkerHp <= 0) state.player.lastBunkerHit = "crack";
      }
      if (state.enemy.bunkerHp > 0) {
        state.enemy.bunkerHp = Math.max(0, state.enemy.bunkerHp - crack);
        if (state.enemy.bunkerHp <= 0) state.enemy.lastBunkerHit = "crack";
      }
    }

    for (const u of state.units) {
      if (u.hp > 0) updateUnit(state, u, dt);
    }
    separate(state);

    state.units = state.units.filter((u) => u.hp > 0);
    state.selected = state.selected.filter((id) => findUnit(state, id));

    checkWipe(state, "player");
    checkWipe(state, "enemy");
    state.notices.wipe = state.player.wipeLock > 0;

    for (const s of state.shots) s.life -= dt;
    state.shots = state.shots.filter((s) => s.life > 0);
    for (const f of state.floaters) {
      f.life -= dt;
      f.y -= dt * 0.6;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);

    finishIfNeeded(state);
  }

  function unitAt(state, x, y, team) {
    let best = null;
    let bestD = 0.7;
    for (const u of living(state, team)) {
      const d = dist(u.x, u.y, x, y);
      const r = C.types[u.type].radius + 0.28;
      if (d <= r && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  function bunkerAt(state, x, y) {
    for (const team of ["player", "enemy"]) {
      const b = state[team].bunker;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return team;
    }
    return null;
  }

  root.SKIRM.Sim = {
    COUNTER,
    createMatch,
    step,
    buy,
    canBuy,
    popUsed,
    incomeRate,
    living,
    findUnit,
    issueMove,
    issueAttack,
    issueMarch,
    issueHold,
    issueFlank,
    issueMiddle,
    unitAt,
    bunkerAt,
    unitRange,
    distToBunker,
    findPath,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
