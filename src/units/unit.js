const UNIT_STATS = Object.freeze({
  infantry: { maxHp: 100, range: 2, fireInterval: 1 },
  gun: { maxHp: 140, range: 5, fireInterval: 2 },
  tank: { maxHp: 260, range: 3, fireInterval: 1.5 }
});

export function createUnit({ id, team, tileX, tileY, speed = 2.6, type = 'infantry' }) {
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
    deploymentTimer: 0
  };
}

export { UNIT_STATS };
