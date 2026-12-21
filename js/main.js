/* SKIRM front end: screens, mouse/touch controls, match loop. */
(function () {
  const C = SKIRM.CONFIG;
  const M = SKIRM.Map;
  const Sim = SKIRM.Sim;
  const Render = SKIRM.Render;
  const AI = SKIRM.AI;

  const canvas = document.getElementById("view");
  const renderer = Render.createRenderer(canvas);
  const goldEl = document.getElementById("gold");
  const incomeEl = document.getElementById("income");
  const popEl = document.getElementById("pop");
  const timerEl = document.getElementById("timer");
  const menuEl = document.getElementById("menu");
  const previewBar = document.getElementById("previewBar");
  const previewHint = document.getElementById("previewHint");
  const endEl = document.getElementById("end");
  const endTitle = document.getElementById("endTitle");
  const endReason = document.getElementById("endReason");
  const noticeEl = document.getElementById("notice");

  let previewDiff = null;
  let previewMap = M.generateMap(42);
  let match = null;
  let ai = null;
  let running = false;
  let lastTs = 0;
  let acc = 0;
  const STEP = 1 / 30;

  const pointer = {
    down: false,
    id: null,
    sx: 0,
    sy: 0,
    x: 0,
    y: 0,
    dragged: false,
    mode: null,
    unitId: null,
  };

  function beep(freq, dur, type) {
    try {
      const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || "square";
      o.frequency.value = freq;
      g.gain.value = 0.04;
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.stop(ctx.currentTime + dur);
    } catch (e) {}
  }

  function worldFromEvent(ev) {
    const r = canvas.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * C.mapW;
    const y = ((ev.clientY - r.top) / r.height) * C.mapH;
    return { x, y, rect: r };
  }

  function pickRadius(rect) {
    const px = Math.max(22, Math.min(rect.width, rect.height) * 0.055);
    return (px / rect.width) * C.mapW;
  }

  function unitNear(x, y, team, radius) {
    let best = null;
    let bestD = radius;
    for (const u of Sim.living(match, team)) {
      const d = Math.hypot(u.x - x, u.y - y);
      if (d <= bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  function fitCanvas() {
    const stage = document.getElementById("stage");
    const sw = Math.max(1, stage.clientWidth - 8);
    const sh = Math.max(1, stage.clientHeight - 8);
    const scale = Math.min(sw / canvas.width, sh / canvas.height);
    canvas.style.width = Math.floor(canvas.width * scale) + "px";
    canvas.style.height = Math.floor(canvas.height * scale) + "px";
  }

  function fmtTime(t) {
    const s = Math.floor(t);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0");
  }

  function setHudIdle() {
    goldEl.textContent = "120";
    incomeEl.textContent = "+10/s";
    popEl.textContent = "0/12";
    timerEl.textContent = "0:00";
  }

  function updateHud() {
    if (!match) {
      setHudIdle();
      return;
    }
    goldEl.textContent = String(Math.floor(match.player.gold));
    const inc = Sim.incomeRate(match, "player");
    incomeEl.textContent = "+" + inc + "/s";
    popEl.textContent = Sim.popUsed(match, "player") + "/" + C.popCap;
    timerEl.textContent = fmtTime(match.time);

    const gold = match.player.gold;
    const popFull = Sim.popUsed(match, "player") >= C.popCap;
    const locked = match.player.wipeLock > 0 || match.over;
    document.getElementById("buyInf").disabled = locked || popFull || gold < C.prices.infantry;
    document.getElementById("buyGun").disabled = locked || popFull || gold < C.prices.gun;
    document.getElementById("buyTank").disabled = locked || popFull || gold < C.prices.tank;

    if (match.player.wipeLock > 0) {
      noticeEl.classList.remove("hidden");
      noticeEl.textContent = "ARMY WIPED — cannot buy for " + match.player.wipeLock.toFixed(1) + "s, income halved";
    } else if (match.cracking && !match.over) {
      noticeEl.classList.remove("hidden");
      noticeEl.textContent = "3:00 — both bunkers are cracking";
    } else {
      noticeEl.classList.add("hidden");
    }
  }

  function showMenu() {
    running = false;
    match = null;
    ai = null;
    menuEl.classList.remove("hidden");
    previewBar.classList.add("hidden");
    endEl.classList.add("hidden");
    previewDiff = null;
    document.querySelectorAll(".diff").forEach((b) => b.classList.remove("active"));
    renderer.setColors(C.difficulties.patrol);
    document.documentElement.style.setProperty("--player", C.difficulties.patrol.playerColor);
    document.documentElement.style.setProperty("--enemy", C.difficulties.patrol.enemyColor);
    setHudIdle();
    noticeEl.classList.add("hidden");
  }

  function preview(diffId) {
    previewDiff = diffId;
    const diff = C.difficulties[diffId];
    renderer.setColors(diff);
    document.documentElement.style.setProperty("--player", diff.playerColor);
    document.documentElement.style.setProperty("--enemy", diff.enemyColor);
    document.querySelectorAll(".diff").forEach((b) => b.classList.toggle("active", b.dataset.diff === diffId));
    previewMap = M.generateMap((Math.random() * 1e9) | 0);
    menuEl.classList.add("hidden");
    previewBar.classList.remove("hidden");
    previewHint.textContent = diff.name.toUpperCase() + " colors on the map — tap " + diff.name.toUpperCase() + " again to start";
    beep(320, 0.08);
  }

  function startMatch(diffId) {
    const diff = C.difficulties[diffId];
    renderer.setColors(diff);
    match = Sim.createMatch({ difficulty: diffId, seed: previewMap.seed });
    match.map = previewMap;
    match.player.bunker = M.bunkerOrigin("player");
    match.enemy.bunker = M.bunkerOrigin("enemy");
    ai = AI.createAI(diffId, match.seed);
    running = true;
    lastTs = 0;
    acc = 0;
    menuEl.classList.add("hidden");
    previewBar.classList.add("hidden");
    endEl.classList.add("hidden");
    beep(520, 0.12);
  }

  function showEnd() {
    running = false;
    endEl.classList.remove("hidden");
    const r = match.result;
    endTitle.textContent = r.outcome === "win" ? "VICTORY" : r.outcome === "lose" ? "DEFEAT" : "DRAW";
    endReason.textContent = r.reason;
    beep(r.outcome === "win" ? 660 : 180, 0.25);
  }

  function selectedIds() {
    return match ? match.selected.slice() : [];
  }

  function buy(type) {
    if (!match || match.over) return;
    const u = Sim.buy(match, "player", type);
    if (u) {
      match.selected = [u.id];
      beep(240, 0.06);
    }
  }

  document.getElementById("buyInf").onclick = () => buy("infantry");
  document.getElementById("buyGun").onclick = () => buy("gun");
  document.getElementById("buyTank").onclick = () => buy("tank");
  document.getElementById("btnAll").onclick = () => {
    if (!match) return;
    match.selected = Sim.living(match, "player").map((u) => u.id);
  };
  document.getElementById("btnMarch").onclick = () => {
    if (!match) return;
    const ids = match.selected.length ? match.selected : Sim.living(match, "player").map((u) => u.id);
    Sim.issueMarch(match, "player", ids);
    beep(400, 0.07);
  };
  document.getElementById("btnHold").onclick = () => {
    if (!match) return;
    const ids = match.selected.length ? match.selected : Sim.living(match, "player").map((u) => u.id);
    Sim.issueHold(match, "player", ids);
  };
  document.getElementById("againBtn").onclick = () => {
    if (previewDiff) startMatch(previewDiff);
  };
  document.getElementById("menuBtn").onclick = () => showMenu();

  document.querySelectorAll(".diff").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (match) return;
      const id = btn.dataset.diff;
      if (previewDiff === id) startMatch(id);
      else preview(id);
    });
  });

  function onDown(ev) {
    if (!match || match.over) return;
    if (ev.button != null && ev.button !== 0) return;
    ev.preventDefault();
    const p = worldFromEvent(ev);
    pointer.down = true;
    pointer.id = ev.pointerId;
    pointer.sx = p.x;
    pointer.sy = p.y;
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.rect = p.rect;
    pointer.dragged = false;
    const unit = unitNear(p.x, p.y, "player", pickRadius(p.rect));
    if (unit) {
      pointer.mode = "unit";
      pointer.unitId = unit.id;
    } else {
      pointer.mode = "box";
      pointer.unitId = null;
    }
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
  }

  function onMove(ev) {
    if (!pointer.down) return;
    ev.preventDefault();
    const p = worldFromEvent(ev);
    pointer.x = p.x;
    pointer.y = p.y;
    const thresh = Math.max(0.35, (14 / Math.max(1, (pointer.rect || p.rect).width)) * C.mapW);
    if (Math.hypot(p.x - pointer.sx, p.y - pointer.sy) > thresh) pointer.dragged = true;
  }

  function onUp(ev) {
    if (!pointer.down) return;
    ev.preventDefault();
    const p = worldFromEvent(ev);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = false;

    if (!match || match.over) return;

    if (pointer.mode === "unit") {
      if (!pointer.dragged) {
        match.selected = [pointer.unitId];
      } else {
        if (match.selected.indexOf(pointer.unitId) < 0) match.selected = [pointer.unitId];
        const ids = match.selected.slice();
        const enemy = unitNear(p.x, p.y, "enemy", pickRadius(p.rect));
        const bunker = Sim.bunkerAt(match, p.x, p.y);
        if (enemy) Sim.issueAttack(match, ids, { kind: "unit", id: enemy.id });
        else if (bunker === "enemy") Sim.issueAttack(match, ids, { kind: "bunker" });
        else Sim.issueMove(match, ids, p.x, p.y, false);
      }
    } else if (pointer.mode === "box") {
      if (!pointer.dragged) {
        const unit = unitNear(p.x, p.y, "player", pickRadius(p.rect));
        if (unit) match.selected = [unit.id];
        else match.selected = [];
      } else {
        const x1 = Math.min(pointer.sx, p.x);
        const y1 = Math.min(pointer.sy, p.y);
        const x2 = Math.max(pointer.sx, p.x);
        const y2 = Math.max(pointer.sy, p.y);
        match.selected = Sim.living(match, "player")
          .filter((u) => u.x >= x1 && u.x <= x2 && u.y >= y1 && u.y <= y2)
          .map((u) => u.id);
      }
    }
    pointer.mode = null;
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  function overlay() {
    if (!pointer.down || !pointer.dragged) return null;
    if (pointer.mode === "box") {
      return {
        box: {
          x: Math.min(pointer.sx, pointer.x),
          y: Math.min(pointer.sy, pointer.y),
          w: Math.abs(pointer.x - pointer.sx),
          h: Math.abs(pointer.y - pointer.sy),
        },
      };
    }
    if (pointer.mode === "unit") {
      const enemy = match && unitNear(pointer.x, pointer.y, "enemy", pickRadius(canvas.getBoundingClientRect()));
      const bunker = match && Sim.bunkerAt(match, pointer.x, pointer.y);
      return {
        dragLine: {
          x1: pointer.sx,
          y1: pointer.sy,
          x2: pointer.x,
          y2: pointer.y,
          attack: !!(enemy || bunker === "enemy"),
        },
      };
    }
    return null;
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    fitCanvas();
    if (!match) {
      if (previewDiff) renderer.drawPreview(previewMap);
      else renderer.drawPreview(M.generateMap(7));
      updateHud();
      return;
    }
    if (running) {
      if (!lastTs) lastTs = ts;
      let dt = (ts - lastTs) / 1000;
      lastTs = ts;
      if (dt > 0.25) dt = 0.25;
      acc += dt;
      while (acc >= STEP) {
        Sim.step(match, STEP);
        ai.update(match, STEP);
        acc -= STEP;
        if (match.over) {
          showEnd();
          break;
        }
      }
    }
    renderer.drawMatch(match, overlay());
    updateHud();
  }

  function blockGesture(ev) {
    ev.preventDefault();
  }
  document.addEventListener("gesturestart", blockGesture, { passive: false });
  document.addEventListener("gesturechange", blockGesture, { passive: false });
  document.addEventListener("gestureend", blockGesture, { passive: false });
  document.addEventListener("touchmove", blockGesture, { passive: false });
  document.addEventListener("dblclick", blockGesture, { passive: false });

  window.addEventListener("resize", fitCanvas);
  window.addEventListener("orientationchange", fitCanvas);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitCanvas);
    window.visualViewport.addEventListener("scroll", fitCanvas);
  }
  renderer.setColors(C.difficulties.patrol);
  showMenu();
  requestAnimationFrame(frame);

  window.SKIRM.debug = {
    get match() { return match; },
    start: startMatch,
    preview,
    buy,
    fastForward(seconds) {
      if (!match || !ai) return;
      const steps = Math.ceil(seconds / STEP);
      for (let i = 0; i < steps && !match.over; i++) {
        Sim.step(match, STEP);
        ai.update(match, STEP);
      }
      if (match.over) showEnd();
    },
  };
})();
