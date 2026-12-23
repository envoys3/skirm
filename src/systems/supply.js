import { isObjectiveIncomeActive } from './objectives.js';

export const SUPPLY_RULES = Object.freeze({
  startingReserve: 30,
  passivePerMinute: 3,
  zeroUnitComebackPerMinute: 10,
  objectivePerMinute: 2.5,
  unitCosts: Object.freeze({ infantry: 10, gun: 16, tank: 24 }),
  killRewardRate: 0.3
});

export function createSupplyState(startingSupply = SUPPLY_RULES.startingReserve) {
  return { player: startingSupply, enemy: startingSupply };
}

export function updateSupply(supplies, objectives, units, deltaSeconds) {
  if (deltaSeconds <= 0) return;
  for (const team of ['player', 'enemy']) {
    const ownedObjectives = objectives.filter((objective) =>
      objective.owner === team && isObjectiveIncomeActive(objective, units)
    ).length;
    const hasLivingUnits = units.some((unit) => unit.team === team && unit.alive);
    const comebackIncome = hasLivingUnits ? 0 : SUPPLY_RULES.zeroUnitComebackPerMinute;
    const perSecond = (SUPPLY_RULES.passivePerMinute + comebackIncome +
      ownedObjectives * SUPPLY_RULES.objectivePerMinute) / 60;
    supplies[team] += perSecond * deltaSeconds;
  }
}

/** Award the defeated unit's team-specific purchase-cost fraction to its killer. */
export function awardKillReward(supplies, killerTeam, defeatedUnitType) {
  const cost = SUPPLY_RULES.unitCosts[defeatedUnitType];
  if (!cost || !Object.hasOwn(supplies, killerTeam)) return 0;
  const reward = Math.round(cost * SUPPLY_RULES.killRewardRate);
  supplies[killerTeam] += reward;
  return reward;
}
