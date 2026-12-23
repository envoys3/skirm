import { SUPPLY_RULES } from './supply.js';

export const STARTING_ARMY_BUDGET = 70;
export const STARTING_UNIT_TYPES = Object.freeze(['infantry', 'gun', 'tank']);

export function createEmptyComposition() {
  return { infantry: 0, gun: 0, tank: 0 };
}

export function getCompositionCost(composition) {
  return STARTING_UNIT_TYPES.reduce((total, type) => {
    const count = composition?.[type] ?? 0;
    if (!Number.isInteger(count) || count < 0) return Infinity;
    return total + count * SUPPLY_RULES.unitCosts[type];
  }, 0);
}

export function adjustComposition(composition, type, amount, budget = STARTING_ARMY_BUDGET) {
  if (!STARTING_UNIT_TYPES.includes(type) || !Number.isInteger(amount)) return { ...composition };
  const next = { ...createEmptyComposition(), ...composition };
  const count = next[type] + amount;
  if (count < 0) return next;
  next[type] = count;
  return getCompositionCost(next) <= budget ? next : { ...composition };
}

export function mirrorComposition(composition) {
  return { ...createEmptyComposition(), ...composition };
}

const FORMATION_SLOTS = Object.freeze({
  infantry: [[6, 20], [7, 20], [8, 20], [9, 20], [10, 20], [11, 20], [7, 21], [8, 21], [9, 21], [10, 21]],
  gun: [[7, 21], [8, 21], [9, 21], [10, 21], [6, 21], [11, 21], [7, 20], [10, 20]],
  tank: [[6, 20], [11, 20], [6, 21], [11, 21], [7, 20], [10, 20]]
});

/** Infantry forms the forward line, guns stay behind it, and tanks spread across the flanks. */
export function createStartingArmy(composition, team = 'player') {
  if (!['player', 'enemy'].includes(team)) throw new Error(`Unknown team: ${team}`);
  if (getCompositionCost(composition) > STARTING_ARMY_BUDGET) {
    throw new Error('Starting composition exceeds the 70 Supply budget.');
  }

  const occupied = new Set();
  const army = [];
  for (const type of ['tank', 'infantry', 'gun']) {
    const count = composition?.[type] ?? 0;
    const slots = FORMATION_SLOTS[type];
    for (let index = 0; index < count; index += 1) {
      const slot = slots.find(([x, y]) => !occupied.has(`${x},${y}`));
      if (!slot) throw new Error(`Not enough starting formation slots for ${type}.`);
      const [playerX, playerY] = slot;
      occupied.add(`${playerX},${playerY}`);
      const [tileX, tileY] = team === 'player'
        ? [playerX, playerY]
        : [17 - playerX, 23 - playerY];
      army.push({
        id: `${team}-start-${type}-${index + 1}`,
        team,
        type,
        tileX,
        tileY
      });
    }
  }
  return army;
}
