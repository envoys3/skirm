/* Three locked AI opponents: Patrol, Warden, Tyrant. Same rules as the player. */
(function (root) {
  const C = root.SKIRM.CONFIG;
  const Sim = root.SKIRM.Sim;

  function counts(state, team) {
    const c = { infantry: 0, gun: 0, tank: 0, total: 0 };
    for (const u of Sim.living(state, team)) {
      c[u.type]++;
      c.total++;
    }
    return c;
  }

  function cheapestAffordable(state) {
    for (const t of ["infantry", "gun", "tank"]) {
      if (Sim.canBuy(state, "enemy", t)) return t;
    }
    return null;
  }

  function threatsNearBunker(state) {
    return Sim.living(state, "player").filter((u) => u.y < 8.5);
  }

  function pickPatrol(state, rng) {
    if (Sim.popUsed(state, "enemy") >= C.popCap) return null;
    const r = rng();
    const want = r < 0.5 ? "infantry" : r < 0.78 ? "gun" : "tank";
    if (Sim.canBuy(state, "enemy", want)) return want;
    if (state.enemy.gold >= C.prices.infantry && rng() < 0.55) return "infantry";
    return null;
  }

  function pickWarden(state) {
    if (Sim.popUsed(state, "enemy") >= C.popCap) return null;
    const p = counts(state, "player");
    const e = counts(state, "enemy");
    let want = "infantry";
    if (p.total === 0) want = e.gun < 2 ? "gun" : e.tank < 2 ? "tank" : "infantry";
    else if (p.infantry >= p.gun && p.infantry >= p.tank) want = "tank";
    else if (p.tank >= p.gun && p.tank >= p.infantry) want = "gun";
    else want = "infantry";
    if (Sim.canBuy(state, "enemy", want)) return want;
    if (state.enemy.gold < C.prices[want]) return null;
    return cheapestAffordable(state);
  }

  function pickTyrant(state) {
    if (Sim.popUsed(state, "enemy") >= C.popCap) return null;
    const p = counts(state, "player");
    const e = counts(state, "enemy");
    const gold = state.enemy.gold;
    let want = "gun";
    if (p.tank >= 2 && e.gun <= p.tank) want = "gun";
    else if (p.gun >= 2 && e.infantry <= p.gun) want = "infantry";
    else if (p.infantry >= 3 && e.tank < 3) want = "tank";
    else if (e.gun < 3) want = "gun";
    else if (e.tank < 3) want = "tank";
    else want = "infantry";

    if (Sim.canBuy(state, "enemy", want)) return want;
    if (gold < C.prices[want] && gold >= C.prices[want] - 8) return null;
    if (want !== "infantry" && gold < C.prices[want]) return null;
    return cheapestAffordable(state);
  }

  function createAI(difficulty, seed) {
    const diff = C.difficulties[difficulty] || C.difficulties.patrol;
    let rngState = (seed || 1) ^ 0x9e3779b9;
    const rng = function () {
      rngState |= 0;
      rngState = (rngState + 0x6d2b79f5) | 0;
      let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const waveNeed = difficulty === "patrol" ? 5 : difficulty === "warden" ? 4 : 6;
    return {
      difficulty,
      think: 0.25,
      flankSide: rng() < 0.5 ? "left" : "right",
      launched: false,
      update(state, dt) {
        if (state.over) return;
        this.think -= dt;
        if (this.think > 0) return;
        this.think = diff.thinkEvery;

        let want = null;
        if (difficulty === "patrol") want = pickPatrol(state, rng);
        else if (difficulty === "warden") want = pickWarden(state);
        else want = pickTyrant(state);

        if (difficulty === "patrol" && (state.time < 14 || rng() < 0.4)) want = null;
        if (want && Sim.canBuy(state, "enemy", want)) Sim.buy(state, "enemy", want);

        const army = Sim.living(state, "enemy");
        if (!army.length) {
          this.launched = false;
          return;
        }
        const ids = army.map((u) => u.id);
        const danger = threatsNearBunker(state);

        const idleIds = army.filter((u) => u.order === "hold" || !u.path.length || u.pathI >= u.path.length).map((u) => u.id);

        if (danger.length) {
          Sim.issueMarch(state, "enemy", ids);
          this.launched = true;
          return;
        }

        const holdUntil = difficulty === "patrol" ? 52 : difficulty === "warden" ? 28 : 34;
        if ((army.length < waveNeed || state.time < holdUntil) && state.time < 165) {
          if (!this.launched) Sim.issueHold(state, "enemy", ids);
          return;
        }

        if (this.launched && !idleIds.length) return;
        const send = this.launched ? idleIds : ids;
        this.launched = true;
        if (difficulty === "patrol") {
          Sim.issueMiddle(state, "enemy", send);
        } else if (difficulty === "warden") {
          Sim.issueMarch(state, "enemy", send);
        } else {
          if (rng() < 0.35) this.flankSide = this.flankSide === "left" ? "right" : "left";
          const guns = army.filter((u) => send.indexOf(u.id) >= 0 && u.type === "gun").map((u) => u.id);
          const rest = army.filter((u) => send.indexOf(u.id) >= 0 && u.type !== "gun").map((u) => u.id);
          if (guns.length) Sim.issueFlank(state, "enemy", guns, this.flankSide);
          if (rest.length) Sim.issueFlank(state, "enemy", rest, this.flankSide === "left" ? "right" : "left");
        }
      },
    };
  }

  root.SKIRM.AI = { createAI, counts };
})(typeof globalThis !== "undefined" ? globalThis : this);
