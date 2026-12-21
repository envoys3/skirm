/* SKIRM tuning — all combat, economy, map, and AI numbers live here. */
(function (root) {
  const CONFIG = {
    tile: 16,
    mapW: 18,
    mapH: 24,

    startGold: 120,
    incomeEarly: 10,
    incomeLate: 15,
    incomeSwitchAt: 180,
    popCap: 12,
    wipeLockSeconds: 5,
    wipeIncomeMul: 0.5,

    crackAt: 180,
    crackUndamagedSeconds: 40,

    prices: { infantry: 50, gun: 80, tank: 120 },

    bunkerHp: 3120,
    bunkerTiles: 2,

    types: {
      infantry: {
        name: "Infantry",
        hp: 46,
        speed: 2.7,
        range: 1.25,
        cooldown: 0.48,
        damage: 8,
        bunkerDamage: 0.8,
        radius: 0.32,
        mudSlow: false,
        passRocks: true,
        highGroundBonus: false,
      },
      gun: {
        name: "Gun",
        hp: 50,
        speed: 0.8,
        range: 7.3,
        cooldown: 1.15,
        damage: 15,
        bunkerDamage: 8,
        radius: 0.42,
        mudSlow: false,
        passRocks: true,
        highGroundBonus: true,
      },
      tank: {
        name: "Tank",
        hp: 112,
        speed: 1.18,
        range: 2.55,
        cooldown: 0.92,
        damage: 16,
        bunkerDamage: 3,
        radius: 0.48,
        mudSlow: true,
        passRocks: false,
        highGroundBonus: false,
      },
    },

    counterMul: 2,
    highGroundRangeMul: 1.5,
    mudSpeedMul: 0.5,
    aggroPad: 1.6,
    acquirePad: 0.35,

    difficulties: {
      patrol: {
        id: "patrol",
        name: "Patrol",
        blurb: "Easiest. Marches up the middle.",
        enemyColor: "#d82800",
        enemyDark: "#7a1400",
        playerColor: "#0058f8",
        playerDark: "#002878",
        thinkEvery: 2.4,
        spendSlack: 0.55,
        skill: 0.35,
      },
      warden: {
        id: "warden",
        name: "Warden",
        blurb: "Medium. Buys what counters your army.",
        enemyColor: "#f8d800",
        enemyDark: "#887000",
        playerColor: "#6844fc",
        playerDark: "#301888",
        thinkEvery: 0.95,
        spendSlack: 0.18,
        skill: 0.7,
      },
      tyrant: {
        id: "tyrant",
        name: "Tyrant",
        blurb: "Hardest. Flanks via side routes.",
        enemyColor: "#f878b8",
        enemyDark: "#882858",
        playerColor: "#f87800",
        playerDark: "#883800",
        thinkEvery: 0.62,
        spendSlack: 0.08,
        skill: 1,
      },
    },
  };

  CONFIG.crackDps = CONFIG.bunkerHp / CONFIG.crackUndamagedSeconds;
  CONFIG.worldW = CONFIG.mapW;
  CONFIG.worldH = CONFIG.mapH;

  root.SKIRM = root.SKIRM || {};
  root.SKIRM.CONFIG = CONFIG;
  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
})(typeof globalThis !== "undefined" ? globalThis : this);
