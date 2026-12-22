import Phaser from 'phaser';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, TERRAIN } from '../map/mapData.js';
import { createUnit } from '../units/unit.js';
import { issueGroupMoveOrder, resolveUnitSpacing, updateUnitMovement } from '../systems/movement.js';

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
  }

  create() {
    this.pathGraphics = this.add.graphics().setDepth(20);
    this.selectionGraphics = this.add.graphics().setDepth(30);
    this.drawMap();
    this.createDemoUnits();
    this.input.on('pointerdown', (pointer) => this.handlePointerDown(pointer));
    this.input.on('pointerup', (pointer) => this.handlePointerUp(pointer));
    this.scale.on('resize', () => this.centerCamera());
    this.centerCamera();

    this.add.text(16, 16, 'SKIRM V2 · SQUAD MOVEMENT', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px',
      color: '#ffffff', backgroundColor: '#101820',
      padding: { x: 8, y: 6 }
    }).setScrollFactor(0).setDepth(100);

    this.statusText = this.add.text(16, 46, 'Tap a blue unit or drag a box around your squad.', {
      fontFamily: 'system-ui, sans-serif', fontSize: '13px',
      color: '#ffffff', backgroundColor: '#101820',
      padding: { x: 8, y: 5 }
    }).setScrollFactor(0).setDepth(100);
  }

  update(_time, delta) {
    const dt = Math.min(delta / 1000, 0.05);
    for (const unit of this.units) {
      updateUnitMovement(unit, dt);
      unit.sprite.setPosition(unit.x * TILE_SIZE, unit.y * TILE_SIZE);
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
    this.units = friendlyStarts.map(([x, y], index) =>
      this.makeUnit({ id: `player-${index + 1}`, team: 'player', tileX: x, tileY: y, color: COLORS.player })
    );
    this.units.push(this.makeUnit({
      id: 'enemy-demo', team: 'enemy', tileX: 8, tileY: 3, color: COLORS.enemy
    }));
  }

  makeUnit({ id, team, tileX, tileY, color }) {
    const unit = createUnit({ id, team, tileX, tileY });
    unit.sprite = this.add.circle(
      unit.x * TILE_SIZE, unit.y * TILE_SIZE, TILE_SIZE * 0.28, color
    ).setStrokeStyle(2, 0xffffff).setDepth(10);
    return unit;
  }

  handlePointerDown(pointer) {
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.dragStart = { screenX: pointer.x, screenY: pointer.y, worldX: world.x, worldY: world.y };
  }

  handlePointerUp(pointer) {
    if (!this.dragStart) return;
    const start = this.dragStart;
    this.dragStart = null;
    const dx = pointer.x - start.screenX;
    const dy = pointer.y - start.screenY;

    if (Math.hypot(dx, dy) > 10) {
      const end = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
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
    this.drawSelectedPaths();
    this.statusText.setText(`Move order sent to ${issued}/${this.selectedUnits.length} selected units.`);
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

  centerCamera() {
    const camera = this.cameras.main;
    const mapWidth = MAP_WIDTH * TILE_SIZE;
    const mapHeight = MAP_HEIGHT * TILE_SIZE;
    camera.setBounds(0, 0, mapWidth, mapHeight);
    const fitZoom = Math.min(camera.width / mapWidth, camera.height / mapHeight);
    camera.setZoom(fitZoom);
    camera.centerOn(mapWidth / 2, mapHeight / 2);
  }
}
