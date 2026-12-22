import Phaser from 'phaser';
import { MAP_DATA, MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, TERRAIN } from '../map/mapData.js';
import { findTilePath } from '../systems/pathfinding.js';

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

    this.add.text(16, 16, 'SKIRM V2 · FOUNDATION TEST', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '16px',
      color: '#ffffff',
      backgroundColor: '#101820',
      padding: { x: 8, y: 6 }
    }).setScrollFactor(0).setDepth(100);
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
      this.makeUnit(8, 3, COLORS.enemy, 'ENEMY'),
      this.makeUnit(9, 20, COLORS.player, 'YOU')
    ];
  }

  makeUnit(tileX, tileY, color, label) {
    const unit = this.add.circle(
      (tileX + 0.5) * TILE_SIZE,
      (tileY + 0.5) * TILE_SIZE,
      TILE_SIZE * 0.28,
      color
    ).setStrokeStyle(2, 0xffffff);
    unit.setData({ tileX, tileY, label });
    return unit;
  }

  handlePointer(pointer) {
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const tileX = Math.floor(world.x / TILE_SIZE);
    const tileY = Math.floor(world.y / TILE_SIZE);
    if (tileX < 0 || tileY < 0 || tileX >= MAP_WIDTH || tileY >= MAP_HEIGHT) return;

    if (!this.selectedUnit) {
      this.selectedUnit = this.units.find((unit) =>
        Math.hypot(unit.x - world.x, unit.y - world.y) < TILE_SIZE * 0.55
      ) ?? null;
      if (this.selectedUnit) this.selectedUnit.setStrokeStyle(4, 0xffe082);
      return;
    }

    const startX = this.selectedUnit.getData('tileX');
    const startY = this.selectedUnit.getData('tileY');
    const path = findTilePath(startX, startY, tileX, tileY);
    this.pathGraphics.clear();
    if (path.length > 0) {
      this.pathGraphics.lineStyle(4, COLORS.path, 1);
      this.pathGraphics.beginPath();
      this.pathGraphics.moveTo((startX + 0.5) * TILE_SIZE, (startY + 0.5) * TILE_SIZE);
      for (const [x, y] of path) {
        this.pathGraphics.lineTo((x + 0.5) * TILE_SIZE, (y + 0.5) * TILE_SIZE);
      }
      this.pathGraphics.strokePath();
    }
    this.selectedUnit.setStrokeStyle(2, 0xffffff);
    this.selectedUnit = null;
  }

  centerCamera() {
    const camera = this.cameras.main;
    const mapWidth = MAP_WIDTH * TILE_SIZE;
    const mapHeight = MAP_HEIGHT * TILE_SIZE;
    camera.setBounds(0, 0, mapWidth, mapHeight);
    // Fit the full battlefield initially on both narrow phones and wide desktops.
    const fitZoom = Math.min(camera.width / mapWidth, camera.height / mapHeight);
    camera.setZoom(fitZoom);
    camera.centerOn(mapWidth / 2, mapHeight / 2);
  }
}
