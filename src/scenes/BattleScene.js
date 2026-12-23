import Phaser from 'phaser';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, TERRAIN } from '../map/mapData.js';
import { createUnit } from '../units/unit.js';
import { issueGroupMoveOrder, updateUnitMovement } from '../systems/movement.js';
import { applyAnchoredZoom, applyPinchPan, calculateZoomLevels } from '../systems/cameraControls.js';
import { issueAttackOrder } from '../systems/orders.js';
import { updateCombat } from '../systems/combat.js';
import { createHQ, getMatchResult, getTimeoutResult, updateHQCombat, updateUnitHQCombat } from '../systems/hq.js';
import { createObjectives, updateObjectives } from '../systems/objectives.js';
import { awardKillReward, createSupplyState, updateSupply } from '../systems/supply.js';
import { cancelReinforcement, createReinforcementState, purchaseReinforcement, updateReinforcements } from '../systems/reinforcements.js';
import { updateSpawnProtection } from '../units/unit.js';
import { createStartingArmy, mirrorComposition } from '../systems/armySelection.js';
import { createAIState, updateAI } from '../systems/ai.js';

const COLORS = {
  open: 0x35483c, grid: 0x526657, rock: 0x737b80,
  cover: 0xc2a36a, objective: 0xd6b54c, hq: 0x8d4545,
  player: 0x64b5f6, enemy: 0xef7777, path: 0xffe082,
  selection: 0xffe082, selectionFill: 0xffe082
};

export default class BattleScene extends Phaser.Scene {
  constructor() {
    super('BattleScene');
    this.selectedUnits = [];
    this.units = [];
    this.dragStart = null;
    this.activePointers = new Map();
    this.gestureActive = false;
    this.gestureSnapshot = null;
    this.zoomLevel = 0;
    this.zoomLevels = [0.5, 1, 1.5];
    this.zoomControls = [];
    this.purchaseDock = null;
    this.reinforcementHint = null;
  }

  init(data) {
    this.startingComposition = mirrorComposition(data?.startingComposition ?? { infantry: 2, gun: 1, tank: 1 });
    this.aiState = createAIState('normal');
  }

  create() {
    this.pathGraphics = this.add.graphics().setDepth(20);
    this.orderGraphics = this.add.graphics().setDepth(25);
    this.selectionGraphics = this.add.graphics().setDepth(30);
    this.healthGraphics = this.add.graphics().setDepth(16);
    this.combatEffectsGraphics = this.add.graphics().setDepth(18);
    this.objectiveGraphics = this.add.graphics().setDepth(8);
    this.combatEffects = [];
    this.drawMap();
    this.hqs = [
      createHQ({ id: 'enemy-hq', team: 'enemy', x: 9, y: 1 }),
      createHQ({ id: 'player-hq', team: 'player', x: 9, y: 23 })
    ];
    this.matchResult = null;
    this.matchTimeRemaining = 300;
    this.isPaused = false;
    this.endOfMatchShown = false;
    this.objectives = createObjectives();
    this.supplies = createSupplyState();
    this.reinforcements = createReinforcementState();
    this.createObjectiveLabels();
    this.createDemoUnits();
    this.input.on('pointerdown', (pointer) => this.handlePointerDown(pointer));
    this.input.on('pointerup', (pointer) => this.handlePointerUp(pointer));
    this.input.on('pointerupoutside', (pointer) => this.handlePointerUp(pointer));
    this.input.on('pointermove', (pointer) => this.handlePointerMove(pointer));
    this.scale.on('resize', () => this.centerCamera(false));
    this.centerCamera(true);
    this.createHud();
    this.createReinforcementControls();
    this.createOverlayControls();
    this.createRegroupControl();
    this.configureHudCamera();
  }

  update(_time, delta) {
    if (this.matchResult || this.isPaused) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.matchTimeRemaining = Math.max(0, this.matchTimeRemaining - dt);
    updateSpawnProtection(this.units, dt);
    const spawned = updateReinforcements(this.reinforcements, this.units, dt);
    for (const spawn of spawned) {
      const color = spawn.team === 'player' ? COLORS.player : COLORS.enemy;
      this.units.push(this.makeUnit({ ...spawn, color }));
    }
    if (spawned.length) this.rebuildQueueControls();
    this.updateQueueControlLabels();
    updateAI(this.aiState, {
      units: this.units, objectives: this.objectives, supplies: this.supplies,
      hqs: this.hqs, reinforcements: this.reinforcements
    }, dt);
    for (const unit of this.units) updateUnitMovement(unit, dt, this.units);
    const shots = updateCombat(this.units, dt);
    const unitHQShots = updateUnitHQCombat(this.units, this.hqs, dt);
    const hqShots = updateHQCombat(this.hqs, this.units, dt);
    updateObjectives(this.objectives, this.units, dt);
    const allShots = [...shots, ...unitHQShots, ...hqShots];
    for (const shot of allShots) {
      if (shot.killed) {
        const target = this.units.find((unit) => unit.id === shot.targetId);
        const attacker = [...this.units, ...this.hqs].find((entity) => entity.id === shot.attackerId);
        if (target && attacker) {
          if (attacker.type) target.lastKilledByType = attacker.type;
          awardKillReward(this.supplies, attacker.team, target.type);
        }
      }
      this.addCombatEffect(shot);
    }
    updateSupply(this.supplies, this.objectives, this.units, dt);
    this.matchResult = getMatchResult(this.hqs);
    if (!this.matchResult && this.matchTimeRemaining <= 0) this.matchResult = getTimeoutResult(this.hqs);
    this.updateTimerText();
    this.drawObjectiveIndicators();
    this.updateObjectiveText();
    this.updateSupplyText();
    if (this.matchResult) {
      const timedOut = this.matchTimeRemaining <= 0;
      const message = this.matchResult === 'draw' ? (timedOut ? 'DRAW · HQ HEALTH TIED' : 'DRAW · BOTH HQs DESTROYED')
        : this.matchResult === 'player' ? (timedOut ? 'VICTORY · HQ HEALTH LEAD' : 'VICTORY · ENEMY HQ DESTROYED')
        : (timedOut ? 'DEFEAT · HQ HEALTH TRAIL' : 'DEFEAT · YOUR HQ DESTROYED');
      this.statusText.setText(message);
      if (!this.endOfMatchShown) this.showEndOfMatch();
    }
    for (const unit of this.units) {
      const x = unit.x * TILE_SIZE;
      const y = unit.y * TILE_SIZE;
      unit.sprite.setPosition(x, y);
      unit.sprite.setVisible(unit.alive);
      unit.selectionRing.setPosition(x, y).setVisible(unit.alive && this.selectedUnits.includes(unit));
      unit.blockedLabel.setPosition(x, y - 24).setVisible(unit.alive && unit.blocked);
    }
    this.drawHealthBars();
    this.drawCombatEffects(dt);

    if (this.selectedUnits.every((unit) => !unit.moving)) this.drawSelectedPaths();
  }

  drawMap() {
    const graphics = this.add.graphics();
    for (let y = 0; y < MAP_HEIGHT; y += 1) {
      for (let x = 0; x < MAP_WIDTH; x += 1) {
        const terrain = MAP_DATA[y][x];
        const color = terrain === TERRAIN.ROCK ? COLORS.rock
          : terrain === TERRAIN.COVER ? COLORS.cover
          : terrain === TERRAIN.OBJECTIVE ? COLORS.objective
          : terrain === TERRAIN.HQ ? COLORS.hq : COLORS.open;
        graphics.fillStyle(color, 1);
        graphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        graphics.lineStyle(1, COLORS.grid, 0.55);
        graphics.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  createDemoUnits() {
    const playerArmy = createStartingArmy(this.startingComposition, 'player');
    const enemyArmy = createStartingArmy(this.startingComposition, 'enemy');
    this.units = [
      ...playerArmy.map((unit) => this.makeUnit({ ...unit, color: COLORS.player })),
      ...enemyArmy.map((unit) => this.makeUnit({ ...unit, color: COLORS.enemy }))
    ];
  }

  makeUnit({ id, team, tileX, tileY, type = 'infantry', color, spawnProtectionSeconds = 0 }) {
    const unit = createUnit({ id, team, tileX, tileY, type, spawnProtectionSeconds });
    const pieces = [];
    if (type === 'infantry') {
      const positions = [[-6, -4], [0, -6], [6, -4], [-4, 5], [4, 5]];
      for (const [x, y] of positions) {
        pieces.push(this.add.rectangle(x, y + 2, 4, 6, color).setStrokeStyle(0.8, 0x17212a));
        pieces.push(this.add.circle(x, y - 2, 2.5, 0xe6c7a5).setStrokeStyle(0.7, 0x17212a));
      }
    } else if (type === 'gun') {
      pieces.push(this.add.rectangle(0, 0, 20, 10, color).setStrokeStyle(2, 0x17212a));
      pieces.push(this.add.rectangle(0, -8, 4, 15, 0xd6d9d5).setStrokeStyle(1, 0x17212a));
      pieces.push(this.add.circle(0, -2, 3, 0x303b42).setStrokeStyle(1, 0xe8edf0));
    } else {
      pieces.push(this.add.rectangle(0, 0, 23, 15, color).setStrokeStyle(2, 0x17212a));
      pieces.push(this.add.rectangle(0, -2, 13, 9, 0x42535a).setStrokeStyle(1, 0xd5dde0));
      pieces.push(this.add.rectangle(0, -10, 3, 13, 0xd6d9d5).setStrokeStyle(1, 0x17212a));
    }
    unit.sprite = this.add.container(unit.x * TILE_SIZE, unit.y * TILE_SIZE, pieces).setDepth(10);
    unit.selectionRing = this.add.ellipse(unit.x * TILE_SIZE, unit.y * TILE_SIZE, TILE_SIZE * 0.9, TILE_SIZE * 0.9)
      .setStrokeStyle(2, COLORS.selection, 0.95).setDepth(9).setVisible(false);
    unit.blockedLabel = this.add.text(unit.x * TILE_SIZE, unit.y * TILE_SIZE - 24, 'BLOCKED', {
      fontFamily: 'system-ui, sans-serif', fontSize: '8px', fontStyle: 'bold',
      color: '#17212a', backgroundColor: '#f0c45c', padding: { x: 3, y: 2 }
    }).setOrigin(0.5).setDepth(40).setVisible(false);
    if (this.uiCamera) this.uiCamera.ignore([unit.sprite, unit.selectionRing, unit.blockedLabel]);
    return unit;
  }

  createHud() {
    this.titleText = this.add.text(78, 16, 'SKIRM V2 · NORMAL AI', {
      fontFamily: 'system-ui, sans-serif', fontSize: '15px',
      color: '#ffffff', backgroundColor: '#101820',
      padding: { x: 8, y: 6 }
    }).setScrollFactor(0).setDepth(100);
    this.menuButton = this.add.text(16, 16, 'PAUSE', {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold',
      color: '#ffffff', backgroundColor: '#263746',
      padding: { x: 9, y: 9 }
    }).setScrollFactor(0).setDepth(120).setInteractive({ useHandCursor: true });
    this.menuButton.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      this.showPauseMenu();
    });
    this.statusText = this.add.text(16, 46, 'Swipe from a unit to move / attack. Two fingers pan and zoom.', {
      fontFamily: 'system-ui, sans-serif', fontSize: '12px',
      color: '#ffffff', backgroundColor: '#101820',
      padding: { x: 8, y: 5 }
    }).setScrollFactor(0).setDepth(100);
    this.zoomControls = [0, 1, 2].map((level) => {
      const control = this.add.text(0, 16, ['1×', '2×', '3×'][level], {
        fontFamily: 'system-ui, sans-serif', fontSize: '15px',
        color: '#ffffff', backgroundColor: '#263746',
        padding: { x: 10, y: 7 }
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(110).setInteractive();
      control.on('pointerdown', (pointer) => {
        pointer.event?.stopPropagation?.();
        this.setZoomLevel(level);
      });
      return control;
    });
    this.objectiveText = this.add.text(16, 72, 'OBJECTIVES 0/3', {
      fontFamily: 'system-ui, sans-serif', fontSize: '12px', color: '#ffffff',
      backgroundColor: '#101820', padding: { x: 8, y: 5 }
    }).setScrollFactor(0).setDepth(100);
    this.supplyText = this.add.text(16, 98, 'SUPPLY 30', {
      fontFamily: 'system-ui, sans-serif', fontSize: '12px', color: '#ffffff',
      backgroundColor: '#101820', padding: { x: 8, y: 5 }
    }).setScrollFactor(0).setDepth(100);
    this.timerText = this.add.text(this.cameras.main.width / 2, 16, '05:00', {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: 'bold',
      color: '#ffffff', backgroundColor: '#101820', padding: { x: 9, y: 6 }
    }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(110);
    this.updateTimerText();
    this.layoutZoomControls();
    this.updateZoomControlStyles();
  }


  createOverlayControls() {
    this.overlayBackdrop = this.add.rectangle(0, 0, 1, 1, 0x05090c, 0.82)
      .setOrigin(0).setScrollFactor(0).setDepth(300).setInteractive();
    this.overlayBackdrop.on('pointerdown', (pointer) => pointer.event?.stopPropagation?.());
    this.overlayPanel = this.add.rectangle(0, 0, 1, 1, 0x1b2a32, 1)
      .setStrokeStyle(2, 0xd6b54c).setScrollFactor(0).setDepth(301);
    this.overlayTitle = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '25px', fontStyle: 'bold',
      color: '#f4f1e8', align: 'center'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(302);
    this.overlaySubtitle = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '13px',
      color: '#c4d0d2', align: 'center', lineSpacing: 7,
      wordWrap: { width: 280 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(302);
    this.overlayPrimaryButton = this.makeOverlayButton('RESUME', () => {
      if (this.overlayMode === 'result') {
        this.scene.start('ArmySelectionScene');
      } else {
        this.closePauseMenu();
      }
    });
    this.overlaySecondaryButton = this.makeOverlayButton('QUIT MATCH', () => {
      if (this.overlayMode === 'pause') this.showQuitConfirmation();
      else if (this.overlayMode === 'quit-confirm') this.scene.start('ArmySelectionScene');
    });
    this.setOverlayVisible(false);
    this.layoutOverlayControls();
  }

  makeOverlayButton(label, callback) {
    const button = this.add.text(0, 0, label, {
      fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold',
      color: '#ffffff', backgroundColor: '#315c49',
      padding: { x: 20, y: 12 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(303).setInteractive({ useHandCursor: true });
    button.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      callback();
    });
    return button;
  }

  setOverlayVisible(visible) {
    for (const item of [
      this.overlayBackdrop, this.overlayPanel, this.overlayTitle, this.overlaySubtitle,
      this.overlayPrimaryButton, this.overlaySecondaryButton
    ]) item?.setVisible(visible);
  }

  layoutOverlayControls() {
    if (!this.overlayBackdrop || !this.cameras?.main) return;
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const panelWidth = Math.min(340, width - 32);
    this.overlayBackdrop.setSize(width, height);
    this.overlayPanel.setPosition(width / 2, height / 2).setSize(panelWidth, 280);
    this.overlayTitle.setPosition(width / 2, height / 2 - 86);
    this.overlaySubtitle.setPosition(width / 2, height / 2 - 20);
    this.overlayPrimaryButton.setPosition(width / 2, height / 2 + 65);
    this.overlaySecondaryButton.setPosition(width / 2, height / 2 + 120);
  }

  showPauseMenu() {
    if (this.matchResult || this.isPaused) return;
    this.isPaused = true;
    this.overlayMode = 'pause';
    this.overlayTitle.setText('PAUSED');
    this.overlaySubtitle.setText('The battle is paused. Your units and match clock are frozen.');
    this.overlayPrimaryButton.setText('RESUME').setVisible(true);
    this.overlaySecondaryButton.setText('QUIT MATCH').setVisible(true);
    this.setOverlayVisible(true);
    this.layoutOverlayControls();
  }

  showQuitConfirmation() {
    this.overlayMode = 'quit-confirm';
    this.overlayTitle.setText('QUIT THIS MATCH?');
    this.overlaySubtitle.setText('Your current battle will be abandoned.');
    this.overlayPrimaryButton.setText('KEEP PLAYING').setVisible(true);
    this.overlaySecondaryButton.setText('YES, QUIT').setVisible(true);
    this.layoutOverlayControls();
  }

  closePauseMenu() {
    if (this.matchResult) return;
    this.isPaused = false;
    this.setOverlayVisible(false);
  }

  showEndOfMatch() {
    this.endOfMatchShown = true;
    this.isPaused = true;
    this.overlayMode = 'result';
    const title = this.matchResult === 'player' ? 'VICTORY'
      : this.matchResult === 'enemy' ? 'DEFEAT' : 'DRAW';
    const timedOut = this.matchTimeRemaining <= 0;
    const reason = timedOut ? 'TIME LIMIT REACHED · HQ HEALTH COMPARISON'
      : this.matchResult === 'draw' ? 'BOTH HQs DESTROYED' 
      : this.matchResult === 'player' ? 'ENEMY HQ DESTROYED' : 'YOUR HQ DESTROYED';
    const playerHQ = this.hqs.find((hq) => hq.team === 'player');
    const enemyHQ = this.hqs.find((hq) => hq.team === 'enemy');
    const timeLeft = Math.ceil(this.matchTimeRemaining);
    const time = `${Math.floor(timeLeft / 60).toString().padStart(2, '0')}:${(timeLeft % 60).toString().padStart(2, '0')}`;
    this.overlayTitle.setText(title);
    this.overlaySubtitle.setText(`${reason}\n\nPLAYER HQ  ${Math.ceil(playerHQ.hp)} / ${playerHQ.maxHp}\nENEMY HQ  ${Math.ceil(enemyHQ.hp)} / ${enemyHQ.maxHp}\nTIME LEFT  ${time}`);
    this.overlayPrimaryButton.setText('PLAY AGAIN').setVisible(true);
    this.overlaySecondaryButton.setVisible(false);
    this.setOverlayVisible(true);
    this.layoutOverlayControls();
  }

  createObjectiveLabels() {
    this.objectives.forEach((objective, index) => {
      this.add.text(objective.x * TILE_SIZE, objective.y * TILE_SIZE, `O${index + 1}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold',
        color: '#18231d', backgroundColor: '#d6b54c', padding: { x: 3, y: 2 }
      }).setOrigin(0.5).setDepth(7);
    });
    this.drawObjectiveIndicators();
  }

  updateObjectiveText() {
    if (!this.objectiveText) return;
    const owned = this.objectives.filter((objective) => objective.owner === 'player').length;
    this.objectiveText.setText(`OBJECTIVES ${owned}/3`);
  }

  createReinforcementControls() {
    const entries = [
      { type: 'infantry', label: '+ INF 10' },
      { type: 'gun', label: '+ GUN 16' },
      { type: 'tank', label: '+ TANK 24' }
    ];
    this.purchaseDock = this.add.rectangle(0, 0, 1, 1, 0x101820, 0.98)
      .setOrigin(0).setStrokeStyle(1, 0x526657, 0.9)
      .setScrollFactor(0).setDepth(104);
    this.reinforcementHint = this.add.text(14, 0, 'REINFORCEMENTS · TAP TO QUEUE', {
      fontFamily: 'system-ui, sans-serif', fontSize: '10px', fontStyle: 'bold',
      color: '#b8c5c8'
    }).setScrollFactor(0).setDepth(110);
    this.purchaseButtons = entries.map((entry) => {
      const button = this.add.text(0, 0, entry.label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold',
        color: '#ffffff', backgroundColor: '#315c49', padding: { x: 12, y: 11 }
      }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(111)
        .setInteractive({ useHandCursor: true });
      button.on('pointerdown', (pointer) => {
        pointer.event?.stopPropagation?.();
        this.purchaseUnit(entry.type);
      });
      return button;
    });
    this.queueControls = [];
    this.rebuildQueueControls();
    this.layoutZoomControls();
  }

  purchaseUnit(type) {
    const item = purchaseReinforcement(this.reinforcements, this.supplies, 'player', type);
    if (!item) {
      this.statusText.setText('Not enough Supply for that unit.');
      return;
    }
    this.statusText.setText(`${type.toUpperCase()} queued. Tap its queue label to cancel for a full refund.`);
    this.rebuildQueueControls();
    this.updateSupplyText();
  }

  queueLabel(item) {
    const shortType = item.type === 'infantry' ? 'I' : item.type === 'gun' ? 'G' : 'T';
    return `${shortType} ${Math.ceil(item.remainingSeconds)}s ×`;
  }

  rebuildQueueControls() {
    this.queueControls?.forEach((control) => control.destroy());
    this.queueControls = this.reinforcements.queues.player.map((item) => {
      const control = this.add.text(0, 0, this.queueLabel(item), {
        fontFamily: 'system-ui, sans-serif', fontSize: '11px',
        color: '#ffffff', backgroundColor: '#46525b', padding: { x: 6, y: 4 }
      }).setScrollFactor(0).setDepth(110).setInteractive();
      this.cameras.main.ignore(control);
      control.on('pointerdown', (pointer) => {
        pointer.event?.stopPropagation?.();
        if (cancelReinforcement(this.reinforcements, this.supplies, 'player', item.id)) {
          this.statusText.setText(`${item.type.toUpperCase()} cancelled · full refund.`);
          this.rebuildQueueControls();
          this.updateSupplyText();
        }
      });
      return control;
    });
    this.layoutZoomControls();
  }

  updateQueueControlLabels() {
    this.queueControls?.forEach((control, index) => {
      const item = this.reinforcements.queues.player[index];
      if (item) control.setText(this.queueLabel(item));
    });
  }

  updateSupplyText() {
    if (this.supplyText) this.supplyText.setText(`SUPPLY ${Math.floor(this.supplies.player)}`);
    const costs = { infantry: 10, gun: 16, tank: 24 };
    this.purchaseButtons?.forEach((button, index) => {
      const type = ['infantry', 'gun', 'tank'][index];
      button.setStyle({
        backgroundColor: this.supplies.player >= costs[type] ? '#315c49' : '#39444b',
        color: '#ffffff'
      });
    });
  }

  drawObjectiveIndicators() {
    if (!this.objectives) return;
    this.objectiveGraphics.clear();
    for (const objective of this.objectives) {
      const x = objective.x * TILE_SIZE;
      const y = objective.y * TILE_SIZE;
      const ringColor = objective.contested ? 0xffffff
        : objective.owner === 'player' ? COLORS.player
        : objective.owner === 'enemy' ? COLORS.enemy : COLORS.objective;
      this.objectiveGraphics.lineStyle(3, ringColor, 0.95);
      this.objectiveGraphics.strokeCircle(x, y, 2 * TILE_SIZE);
      if (objective.captureProgress > 0) {
        const width = 48;
        this.objectiveGraphics.fillStyle(0x101820, 0.95);
        this.objectiveGraphics.fillRect(x - width / 2, y + 22, width, 6);
        this.objectiveGraphics.fillStyle(objective.captureTeam === 'player' ? COLORS.player : COLORS.enemy, 1);
        this.objectiveGraphics.fillRect(x - width / 2, y + 22, width * objective.captureProgress / 10, 6);
      }
      if (objective.contested) {
        this.objectiveGraphics.fillStyle(0xffffff, 0.9);
        this.objectiveGraphics.fillCircle(x, y - 23, 4);
      }
    }
  }

  updateTimerText() {
    if (!this.timerText) return;
    const seconds = Math.ceil(this.matchTimeRemaining ?? 300);
    const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
    const remainder = (seconds % 60).toString().padStart(2, '0');
    this.timerText.setText(`${minutes}:${remainder}`);
  }

  layoutZoomControls() {
    const viewport = this.uiCamera ?? this.cameras.main;
    const width = viewport.width;
    const height = viewport.height;
    const safeTop = this.safeAreaInsets?.top ?? 0;
    const safeBottom = this.safeAreaInsets?.bottom ?? 0;
    this.zoomControls.forEach((control, index) => {
      control.setPosition(width - 16 - index * 54, safeTop + 16);
    });
    this.timerText?.setPosition(width / 2, safeTop + 16);
    this.menuButton?.setPosition(16, safeTop + 16);
    this.titleText?.setPosition(78, safeTop + 16);
    this.statusText?.setPosition(16, safeTop + 46);
    this.objectiveText?.setPosition(16, safeTop + 72);
    this.supplyText?.setPosition(16, safeTop + 98);
    this.regroupButton?.setPosition(16, safeTop + 126);
    this.layoutOverlayControls?.();

    const dockHeight = 70;
    this.purchaseDock?.setPosition(0, height - dockHeight - safeBottom).setSize(width, dockHeight + safeBottom);
    this.reinforcementHint?.setPosition(14, height - dockHeight - safeBottom + 7);
    this.purchaseButtons?.forEach((button, index) => {
      button.setPosition(width * (index + 0.5) / 3, height - safeBottom - 9);
    });

    const queueColumns = Math.max(1, Math.floor((width - 32) / 82));
    this.queueControls?.forEach((control, index) => {
      const column = index % queueColumns;
      const row = Math.floor(index / queueColumns);
      control.setPosition(16 + column * 82, height - dockHeight - safeBottom - 21 - row * 20);
    });
  }

  createRegroupControl() {
    this.regroupButton = this.add.text(16, 126, 'REGROUP AT HQ', {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold',
      color: '#ffffff', backgroundColor: '#315c49', padding: { x: 10, y: 8 }
    }).setScrollFactor(0).setDepth(120).setInteractive({ useHandCursor: true });
    this.regroupButton.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      this.regroupAtHQ();
    });
  }

  regroupAtHQ() {
    const survivors = this.units.filter((unit) => unit.team === 'player' && unit.alive);
    if (!survivors.length) {
      this.statusText.setText('No surviving units to regroup. Queue reinforcements to rebuild.');
      return;
    }
    this.setSelection(survivors);
    const issued = issueGroupMoveOrder(survivors, 9, 20);
    this.statusText.setText(`Regroup order sent to ${issued}/${survivors.length} units near HQ.`);
  }

  configureHudCamera() {
    this.safeAreaInsets = {
      top: Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top')) || 0,
      bottom: Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-bottom')) || 0
    };
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.setScroll(0, 0);
    this.uiCamera.setZoom(1);
    const hudObjects = [
      this.titleText, this.menuButton, this.statusText, this.objectiveText,
      this.supplyText, this.timerText, ...this.zoomControls,
      this.purchaseDock, this.reinforcementHint, ...this.purchaseButtons,
      ...this.queueControls, this.overlayBackdrop, this.overlayPanel,
      this.overlayTitle, this.overlaySubtitle, this.overlayPrimaryButton,
      this.overlaySecondaryButton, this.regroupButton
    ].filter(Boolean);
    const hudSet = new Set(hudObjects);
    const worldObjects = this.children.list.filter((child) => !hudSet.has(child));
    this.cameras.main.ignore(hudObjects);
    this.uiCamera.ignore(worldObjects);
    this.layoutZoomControls();
  }

  updateZoomControlStyles() {
    this.zoomControls.forEach((control, index) => control.setStyle({
      backgroundColor: index === this.zoomLevel ? '#8a6b24' : '#263746',
      color: '#ffffff'
    }));
  }

  isOverHud(x, y) {
    const controls = [
      ...this.zoomControls,
      this.menuButton, this.regroupButton, this.titleText, this.statusText,
      this.objectiveText, this.supplyText, this.timerText,
      ...(this.purchaseButtons ?? []),
      ...(this.queueControls ?? [])
    ];
    return (this.overlayBackdrop?.visible && this.overlayBackdrop.getBounds().contains(x, y)) ||
      this.purchaseDock?.getBounds().contains(x, y) ||
      controls.some((control) => control?.getBounds().contains(x, y));
  }

  getGestureSnapshot() {
    const points = [...this.activePointers.values()];
    if (points.length < 2) return null;
    const [a, b] = points;
    return {
      midpoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.hypot(b.x - a.x, b.y - a.y)
    };
  }

  handlePointerMove(pointer) {
    if (this.isPaused || !this.activePointers.has(pointer.id)) return;
    this.activePointers.set(pointer.id, { x: pointer.x, y: pointer.y });
    if (this.activePointers.size < 2 || !this.gestureActive) return;
    const current = this.getGestureSnapshot();
    if (!this.gestureSnapshot || !current) return;
    applyPinchPan(
      this.cameras.main,
      this.cameras.main.zoom * current.distance / Math.max(this.gestureSnapshot.distance, 1),
      this.gestureSnapshot.midpoint,
      current.midpoint,
      this.zoomLevels[0],
      this.zoomLevels[2]
    );
    this.gestureSnapshot = current;
  }

  setZoomLevel(level) {
    this.zoomLevel = Math.max(0, Math.min(2, level));
    const camera = this.cameras.main;
    applyAnchoredZoom(
      camera, this.zoomLevels[this.zoomLevel], camera.width / 2, camera.height / 2,
      this.zoomLevels[0], this.zoomLevels[2]
    );
    this.updateZoomControlStyles();
  }

  handlePointerDown(pointer) {
    if (this.isPaused || this.matchResult) return;
    this.activePointers.set(pointer.id, { x: pointer.x, y: pointer.y });
    if (this.activePointers.size >= 2) {
      this.gestureActive = true;
      this.dragStart = null;
      this.gestureSnapshot = this.getGestureSnapshot();
      return;
    }
    if (this.gestureActive || this.isOverHud(pointer.x, pointer.y)) return;
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.dragStart = { screenX: pointer.x, screenY: pointer.y, worldX: world.x, worldY: world.y };
  }

  handlePointerUp(pointer) {
    this.activePointers.delete(pointer.id);
    if (this.isPaused || this.matchResult) { this.dragStart = null; return; }
    if (this.gestureActive) {
      if (this.activePointers.size < 2) {
        this.gestureSnapshot = null;
        if (this.activePointers.size === 0) this.gestureActive = false;
      }
      return;
    }
    if (!this.dragStart) return;
    const start = this.dragStart;
    this.dragStart = null;
    const dx = pointer.x - start.screenX;
    const dy = pointer.y - start.screenY;
    if (Math.hypot(dx, dy) > 10) {
      const end = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const startUnit = this.findUnitAtWorld(start.worldX, start.worldY, 'player');
      if (startUnit) {
        if (!this.selectedUnits.includes(startUnit)) this.setSelection([startUnit]);
        const target = this.findUnitAtWorld(end.x, end.y, 'enemy') ?? this.findHQAtWorld(end.x, end.y, 'enemy');
        if (target) {
          const issued = issueAttackOrder(this.selectedUnits, target);
          this.drawOrderIndicators();
          this.statusText.setText(`Attack order assigned to ${issued} units.`);
        } else {
          const tileX = Math.floor(end.x / TILE_SIZE);
          const tileY = Math.floor(end.y / TILE_SIZE);
          if (tileX < 0 || tileY < 0 || tileX >= MAP_WIDTH || tileY >= MAP_HEIGHT) return;
          const issued = issueGroupMoveOrder(this.selectedUnits, tileX, tileY);
          this.orderGraphics.clear();
          this.drawSelectedPaths();
          this.statusText.setText(`Move order sent to ${issued}/${this.selectedUnits.length} selected units.`);
        }
        return;
      }
      this.selectBox(start.worldX, start.worldY, end.x, end.y);
      return;
    }
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const tileX = Math.floor(world.x / TILE_SIZE);
    const tileY = Math.floor(world.y / TILE_SIZE);
    if (tileX < 0 || tileY < 0 || tileX >= MAP_WIDTH || tileY >= MAP_HEIGHT) return;
    const hit = this.units.find((unit) =>
      unit.team === 'player' &&
      Math.hypot(unit.sprite.x - world.x, unit.sprite.y - world.y) < TILE_SIZE * 0.55
    );
    if (hit) {
      this.setSelection([hit]);
      this.statusText.setText('1 unit selected. Tap the ground to move.');
      return;
    }
    if (!this.selectedUnits.length) return;
    const issued = issueGroupMoveOrder(this.selectedUnits, tileX, tileY);
    this.orderGraphics.clear();
    this.drawSelectedPaths();
    this.statusText.setText(`Move order sent to ${issued}/${this.selectedUnits.length} selected units.`);
  }

  findHQAtWorld(worldX, worldY, team) {
    return this.hqs.find((hq) => hq.team === team && hq.alive &&
      Math.hypot(hq.x * TILE_SIZE - worldX, hq.y * TILE_SIZE - worldY) <= TILE_SIZE * 1.35);
  }

  findUnitAtWorld(worldX, worldY, team) {
    return this.units.find((unit) =>
      unit.team === team &&
      Math.hypot(unit.x * TILE_SIZE - worldX, unit.y * TILE_SIZE - worldY) < TILE_SIZE * 0.55
    );
  }

  addCombatEffect(shot) {
    const allEntities = [...this.units, ...this.hqs];
    const attacker = allEntities.find((unit) => unit.id === shot.attackerId);
    const target = allEntities.find((unit) => unit.id === shot.targetId);
    if (!attacker || !target) return;
    this.combatEffects.push({
      fromX: attacker.x * TILE_SIZE, fromY: attacker.y * TILE_SIZE,
      toX: target.x * TILE_SIZE, toY: target.y * TILE_SIZE,
      color: attacker.team === 'player' ? COLORS.player : COLORS.enemy,
      life: 0.18, maxLife: 0.18
    });
  }

  drawHealthBars() {
    this.healthGraphics.clear();
    for (const unit of this.units) {
      if (!unit.alive) continue;
      const x = unit.x * TILE_SIZE;
      const y = unit.y * TILE_SIZE - TILE_SIZE * 0.48;
      const width = 24;
      const ratio = Phaser.Math.Clamp(unit.hp / unit.maxHp, 0, 1);
      this.healthGraphics.fillStyle(0x101820, 0.9);
      this.healthGraphics.fillRoundedRect(x - width / 2 - 1, y - 2, width + 2, 5, 2);
      const healthColor = ratio > 0.6 ? 0x65d68a : ratio > 0.3 ? 0xf0c45c : 0xef7777;
      this.healthGraphics.fillStyle(healthColor, 1);
      this.healthGraphics.fillRoundedRect(x - width / 2, y - 1, width * ratio, 3, 1);
      if (unit.type === 'gun' && unit.deploymentState && unit.deploymentState !== 'packed' && unit.deploymentState !== 'deployed') {
        this.healthGraphics.fillStyle(0xffd166, 1);
        this.healthGraphics.fillCircle(x + 15, y - 5, 2.5);
      }
    }    for (const hq of this.hqs) {
      const x = hq.x * TILE_SIZE;
      const y = hq.y * TILE_SIZE - TILE_SIZE * 0.9;
      const width = 64;
      const ratio = Phaser.Math.Clamp(hq.hp / hq.maxHp, 0, 1);
      this.healthGraphics.fillStyle(0x101820, 0.95);
      this.healthGraphics.fillRoundedRect(x - width / 2 - 1, y - 2, width + 2, 7, 2);
      this.healthGraphics.fillStyle(ratio > 0.6 ? 0x65d68a : ratio > 0.3 ? 0xf0c45c : 0xef7777, 1);
      this.healthGraphics.fillRoundedRect(x - width / 2, y - 1, width * ratio, 5, 1);
    }
  }

  drawCombatEffects(deltaSeconds) {
    this.combatEffectsGraphics.clear();
    this.combatEffects = this.combatEffects.filter((effect) => {
      effect.life -= deltaSeconds;
      if (effect.life <= 0) return false;
      const alpha = effect.life / effect.maxLife;
      this.combatEffectsGraphics.lineStyle(2, effect.color, alpha);
      this.combatEffectsGraphics.beginPath();
      this.combatEffectsGraphics.moveTo(effect.fromX, effect.fromY);
      this.combatEffectsGraphics.lineTo(effect.toX, effect.toY);
      this.combatEffectsGraphics.strokePath();
      this.combatEffectsGraphics.fillStyle(0xffe6a6, alpha);
      this.combatEffectsGraphics.fillCircle(effect.toX, effect.toY, 4 * alpha + 1);
      return true;
    });
  }
  drawOrderIndicators() {
    this.orderGraphics.clear();
    for (const unit of this.selectedUnits) {
      if (unit.order?.type !== 'attack') continue;
      const target = this.units.find((candidate) => candidate.id === unit.order.targetId) ??
        this.hqs.find((candidate) => candidate.id === unit.order.targetId);
      if (!target) continue;
      const sx = unit.x * TILE_SIZE;
      const sy = unit.y * TILE_SIZE;
      const tx = target.x * TILE_SIZE;
      const ty = target.y * TILE_SIZE;
      const angle = Math.atan2(ty - sy, tx - sx);
      this.orderGraphics.lineStyle(3, 0xff7777, 0.95);
      this.orderGraphics.beginPath();
      this.orderGraphics.moveTo(sx, sy);
      this.orderGraphics.lineTo(tx, ty);
      this.orderGraphics.strokePath();
      const head = TILE_SIZE * 0.22;
      this.orderGraphics.beginPath();
      this.orderGraphics.moveTo(tx, ty);
      this.orderGraphics.lineTo(tx - head * Math.cos(angle - 0.55), ty - head * Math.sin(angle - 0.55));
      this.orderGraphics.moveTo(tx, ty);
      this.orderGraphics.lineTo(tx - head * Math.cos(angle + 0.55), ty - head * Math.sin(angle + 0.55));
      this.orderGraphics.strokePath();
      this.orderGraphics.lineStyle(2, 0xff7777, 0.9);
      this.orderGraphics.strokeCircle(tx, ty, TILE_SIZE * 0.42);
    }
  }

  selectBox(x1, y1, x2, y2) {
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    const selected = this.units.filter((unit) =>
      unit.team === 'player' &&
      unit.x * TILE_SIZE >= left && unit.x * TILE_SIZE <= right &&
      unit.y * TILE_SIZE >= top && unit.y * TILE_SIZE <= bottom
    );
    this.setSelection(selected);
    this.statusText.setText(`${selected.length} units selected.`);
  }

  setSelection(units) {
    this.selectedUnits = units;
    for (const unit of this.units) {
      unit.selectionRing.setVisible(unit.alive && this.selectedUnits.includes(unit));
    }
    this.drawSelectedPaths();
    this.drawOrderIndicators();
  }

  drawSelectedPaths() {
    this.pathGraphics.clear();
    for (const unit of this.selectedUnits) {
      if (!unit.path.length) continue;
      this.pathGraphics.lineStyle(2, COLORS.path, 0.85);
      this.pathGraphics.beginPath();
      this.pathGraphics.moveTo(unit.x * TILE_SIZE, unit.y * TILE_SIZE);
      for (const point of unit.path) {
        this.pathGraphics.lineTo(point.x * TILE_SIZE, point.y * TILE_SIZE);
      }
      this.pathGraphics.strokePath();
    }
  }

  centerCamera(centerMap = false) {
    const camera = this.cameras.main;
    const mapWidth = MAP_WIDTH * TILE_SIZE;
    const mapHeight = MAP_HEIGHT * TILE_SIZE;
    camera.setBounds(0, 0, mapWidth, mapHeight);
    this.zoomLevels = calculateZoomLevels(camera.width, camera.height, mapWidth, mapHeight);
    camera.setZoom(this.zoomLevels[this.zoomLevel] || this.zoomLevels[0]);
    if (centerMap) camera.centerOn(mapWidth / 2, mapHeight / 2);
    if (this.uiCamera) {
      this.uiCamera.setViewport(0, 0, this.scale.width, this.scale.height);
      this.uiCamera.setScroll(0, 0).setZoom(1);
    }
    this.layoutZoomControls();
    this.updateZoomControlStyles();
  }
}
