import Phaser from 'phaser';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, TERRAIN } from '../map/mapData.js';
import { createUnit } from '../units/unit.js';
import { issueGroupMoveOrder, resolveUnitSpacing, updateUnitMovement } from '../systems/movement.js';
import { applyAnchoredZoom, applyPinchPan, calculateZoomLevels } from '../systems/cameraControls.js';
import { issueAttackOrder } from '../systems/orders.js';
import { updateCombat } from '../systems/combat.js';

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
  }

  create() {
    this.pathGraphics = this.add.graphics().setDepth(20);
    this.orderGraphics = this.add.graphics().setDepth(25);
    this.selectionGraphics = this.add.graphics().setDepth(30);
    this.drawMap();
    this.createDemoUnits();
    this.input.on('pointerdown', (pointer) => this.handlePointerDown(pointer));
    this.input.on('pointerup', (pointer) => this.handlePointerUp(pointer));
    this.input.on('pointerupoutside', (pointer) => this.handlePointerUp(pointer));
    this.input.on('pointermove', (pointer) => this.handlePointerMove(pointer));
    this.scale.on('resize', () => this.centerCamera(false));
    this.centerCamera(true);
    this.createHud();
  }

  update(_time, delta) {
    const dt = Math.min(delta / 1000, 0.05);
    for (const unit of this.units) updateUnitMovement(unit, dt);
    resolveUnitSpacing(this.units);
    updateCombat(this.units, dt);
    for (const unit of this.units) {
      unit.sprite.setPosition(unit.x * TILE_SIZE, unit.y * TILE_SIZE);
      unit.sprite.setVisible(unit.alive);
      if (unit.alive) unit.sprite.setScale(0.65 + 0.35 * (unit.hp / unit.maxHp));
    }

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
    const friendlyStarts = [
      [6, 20], [7, 21], [8, 20], [9, 21], [10, 20], [11, 21]
    ];
    const types = ['infantry', 'infantry', 'gun', 'tank', 'infantry', 'infantry'];
    this.units = friendlyStarts.map(([x, y], index) =>
      this.makeUnit({ id: `player-${index + 1}`, team: 'player', tileX: x, tileY: y, type: types[index], color: COLORS.player })
    );
    this.units.push(this.makeUnit({
      id: 'enemy-demo', team: 'enemy', tileX: 8, tileY: 18, type: 'tank', color: COLORS.enemy
    }));
  }

  makeUnit({ id, team, tileX, tileY, type = 'infantry', color }) {
    const unit = createUnit({ id, team, tileX, tileY, type });
    unit.sprite = this.add.circle(
      unit.x * TILE_SIZE, unit.y * TILE_SIZE, TILE_SIZE * 0.28, color
    ).setStrokeStyle(2, 0xffffff).setDepth(10);
    return unit;
  }

  createHud() {
    this.add.text(16, 16, 'SKIRM V2 · CAMERA TEST', {
      fontFamily: 'system-ui, sans-serif', fontSize: '15px',
      color: '#ffffff', backgroundColor: '#101820',
      padding: { x: 8, y: 6 }
    }).setScrollFactor(0).setDepth(100);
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
    this.layoutZoomControls();
    this.updateZoomControlStyles();
  }

  layoutZoomControls() {
    this.zoomControls.forEach((control, index) => {
      control.setPosition(this.cameras.main.width - 16 - index * 54, 16);
    });
  }

  updateZoomControlStyles() {
    this.zoomControls.forEach((control, index) => control.setStyle({
      backgroundColor: index === this.zoomLevel ? '#8a6b24' : '#263746',
      color: '#ffffff'
    }));
  }

  isOverHud(x, y) {
    return this.zoomControls.some((control) => control.getBounds().contains(x, y));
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
    if (!this.activePointers.has(pointer.id)) return;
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
        const target = this.findUnitAtWorld(end.x, end.y, 'enemy');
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

  findUnitAtWorld(worldX, worldY, team) {
    return this.units.find((unit) =>
      unit.team === team &&
      Math.hypot(unit.x * TILE_SIZE - worldX, unit.y * TILE_SIZE - worldY) < TILE_SIZE * 0.55
    );
  }

  drawOrderIndicators() {
    this.orderGraphics.clear();
    for (const unit of this.selectedUnits) {
      if (unit.order?.type !== 'attack') continue;
      const target = this.units.find((candidate) => candidate.id === unit.order.targetId);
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
      unit.sprite.setStrokeStyle(
        2, this.selectedUnits.includes(unit) ? COLORS.selection : 0xffffff
      );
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
    this.layoutZoomControls();
    this.updateZoomControlStyles();
  }
}
