import Phaser from 'phaser';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, TERRAIN } from '../map/mapData.js';
import { createUnit } from '../units/unit.js';
import { issueMoveOrder, updateUnitMovement } from '../systems/movement.js';

const COLORS = {
  open: 0x35483c, grid: 0x526657, rock: 0x737b80,
  cover: 0xc2a36a, objective: 0xd6b54c, hq: 0x8d4545,
  player: 0x64b5f6, enemy: 0xef7777, path: 0xffe082
};

export default class BattleScene extends Phaser.Scene {
  constructor() {
    super('BattleScene');
    this.selectedUnit = null;
    this.units = [];
  }

  create() {
    this.pathGraphics = this.add.graphics();
    this.drawMap();
    this.createDemoUnits();
    this.input.on('pointerdown', (pointer) => this.handlePointer(pointer));
    this.scale.on('resize', () => this.centerCamera());
    this.centerCamera();

    this.add.text(16, 16, 'SKIRM V2 · MOVEMENT TEST', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '16px',
      color: '#ffffff',
      backgroundColor: '#101820',
      padding: { x: 8, y: 6 }
    }).setScrollFactor(0).setDepth(100);

    this.statusText = this.add.text(16, 46, 'Tap the blue unit, then tap a destination.', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px',
      color: '#ffffff',
      backgroundColor: '#101820',
      padding: { x: 8, y: 5 }
    }).setScrollFactor(0).setDepth(100);
  }

  update(_time, delta) {
    const dt = Math.min(delta / 1000, 0.05);
    for (const unit of this.units) {
      updateUnitMovement(unit, dt);
      unit.sprite.setPosition(unit.x * TILE_SIZE, unit.y * TILE_SIZE);
    }

    if (this.selectedUnit && !this.selectedUnit.moving && this.selectedUnit.path.length === 0) {
      this.pathGraphics.clear();
    }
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
    this.units = [
      this.makeUnit({ id: 'enemy-demo', team: 'enemy', tileX: 8, tileY: 3, color: COLORS.enemy }),
      this.makeUnit({ id: 'player-demo', team: 'player', tileX: 9, tileY: 20, color: COLORS.player })
    ];
  }

  makeUnit({ id, team, tileX, tileY, color }) {
    const unit = createUnit({ id, team, tileX, tileY });
    unit.sprite = this.add.circle(
      unit.x * TILE_SIZE,
      unit.y * TILE_SIZE,
      TILE_SIZE * 0.28,
      color
    ).setStrokeStyle(2, 0xffffff);
    return unit;
  }

  handlePointer(pointer) {
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const tileX = Math.floor(world.x / TILE_SIZE);
    const tileY = Math.floor(world.y / TILE_SIZE);
    if (tileX < 0 || tileY < 0 || tileX >= MAP_WIDTH || tileY >= MAP_HEIGHT) return;

    if (!this.selectedUnit) {
      this.selectedUnit = this.units.find((unit) =>
        Math.hypot(unit.sprite.x - world.x, unit.sprite.y - world.y) < TILE_SIZE * 0.55
      ) ?? null;

      if (this.selectedUnit) {
        this.selectedUnit.sprite.setStrokeStyle(4, 0xffe082);
        this.statusText.setText('Unit selected. Tap a walkable destination.');
      }
      return;
    }

    const moved = issueMoveOrder(this.selectedUnit, tileX, tileY);
    this.pathGraphics.clear();

    if (moved) {
      this.pathGraphics.lineStyle(3, COLORS.path, 0.9);
      this.pathGraphics.beginPath();
      this.pathGraphics.moveTo(this.selectedUnit.x * TILE_SIZE, this.selectedUnit.y * TILE_SIZE);
      for (const point of this.selectedUnit.path) {
        this.pathGraphics.lineTo(point.x * TILE_SIZE, point.y * TILE_SIZE);
      }
      this.pathGraphics.strokePath();
      this.statusText.setText('Move order issued.');
    } else {
      this.statusText.setText('No valid route to that tile.');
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
