export const HQ_RULES = Object.freeze({
  maxHp: 1500,
  range: 5,
  fireInterval: 1.5,
  damage: Object.freeze({ infantry: 12, gun: 8, tank: 4 })
});

export function createHQ({ id, team, x, y }) {
  return { id, team, x, y, hp: HQ_RULES.maxHp, maxHp: HQ_RULES.maxHp, attackCooldown: 0, alive: true };
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** HQ weapons automatically fire at the nearest living enemy in range. */
export function updateHQCombat(hqs, units, deltaSeconds) {
  if (deltaSeconds <= 0) return [];
  const shots = [];
  for (const hq of hqs) {
    if (!hq.alive) continue;
    const target = units
      .filter((unit) => unit.alive && !unit.spawnProtected && unit.team !== hq.team && distanceBetween(hq, unit) <= HQ_RULES.range)
      .sort((a, b) => distanceBetween(hq, a) - distanceBetween(hq, b) || String(a.id).localeCompare(String(b.id)))[0];
    if (!target) continue;
    hq.attackCooldown -= deltaSeconds;
    if (hq.attackCooldown > 0) continue;
    const damage = HQ_RULES.damage[target.type];
    target.hp = Math.max(0, target.hp - damage);
    if (target.hp === 0) {
      target.alive = false;
      target.moving = false;
      target.path = [];
      target.combatTargetId = null;
    }
    shots.push({ attackerId: hq.id, targetId: target.id, damage, killed: !target.alive });
    hq.attackCooldown = HQ_RULES.fireInterval;
  }
  return shots;
}

export function getMatchResult(hqs) {
  const living = hqs.filter((hq) => hq.alive && hq.hp > 0);
  if (living.length === hqs.length) return null;
  if (living.length === 0) return 'draw';
  return living[0].team;
}

export function getTimeoutResult(hqs) {
  const destructionResult = getMatchResult(hqs);
  if (destructionResult) return destructionResult;
  const [first, second] = hqs;
  const firstHealth = first.hp / first.maxHp;
  const secondHealth = second.hp / second.maxHp;
  if (Math.abs(firstHealth - secondHealth) < 1e-9) return 'draw';
  return firstHealth > secondHealth ? first.team : second.team;
}
