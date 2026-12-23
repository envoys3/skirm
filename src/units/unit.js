const UNIT_STATS = Object.freeze({
  infantry: { maxHp: 100, range: 2, fireInterval: 1, speed: 1.9 },
  gun: { maxHp: 140, range: 5, fireInterval: 2, speed: 1.55 },
  tank: { maxHp: 260, range: 3, fireInterval: 1.5, speed: 1.35 }
});

export function createUnit({ id, team, tileX, tileY, type = 'infantry', speed = UNIT_STATS[type].speed, spawnProtectionSeconds = 0 }) {
  const stats = UNIT_STATS[type];
  if (!stats) throw new Error(`Unknown unit type: ${type}`);

  return {
    id,
    team,
    type,
    x: tileX + 0.5,
    y: tileY + 0.5,
    speed,
    path: [],
    moving: false,
    order: null,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    alive: true,
    attackCooldown: 0,
    combatTargetId: null,
    resumeMovementAfterCombat: false,
    deploymentState: type === 'gun' ? 'packed' : null,
    deploymentTimer: 0,
    spawnProtected: spawnProtectionSeconds > 0,
    spawnProtectionRemaining: Math.max(0, spawnProtectionSeconds),
    blockedSeconds: 0,
    blocked: false,
    blockedThisFrame: false,
    hqApproachTargetId: null
  };
}

export function updateSpawnProtection(units, deltaSeconds) {
  if (deltaSeconds <= 0) return;
  for (const unit of units) {
    if (!unit.spawnProtected) continue;
    unit.spawnProtectionRemaining = Math.max(0, unit.spawnProtectionRemaining - deltaSeconds);
    if (unit.spawnProtectionRemaining === 0) unit.spawnProtected = false;
  }
}

export { UNIT_STATS };
