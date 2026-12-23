import Phaser from 'phaser';
import {
  STARTING_ARMY_BUDGET,
  adjustComposition,
  createEmptyComposition,
  getCompositionCost
} from '../systems/armySelection.js';
import { SUPPLY_RULES } from '../systems/supply.js';

const UNIT_ROWS = [
  { type: 'infantry', label: 'INFANTRY', detail: 'Fast squad · 10 Supply' },
  { type: 'gun', label: 'GUN', detail: 'Long range · 16 Supply' },
  { type: 'tank', label: 'TANK', detail: 'Armoured · 24 Supply' }
];

export default class ArmySelectionScene extends Phaser.Scene {
  constructor() {
    super('ArmySelectionScene');
    this.composition = createEmptyComposition();
    this.difficulty = 'easy';
    this.controls = [];
  }

  create() {
    this.background = this.add.rectangle(0, 0, 1, 1, 0x101820).setOrigin(0);
    this.panel = this.add.rectangle(0, 0, 1, 1, 0x1b2a32).setStrokeStyle(2, 0x526657);
    this.title = this.add.text(0, 0, 'SKIRM', {
      fontFamily: 'system-ui, sans-serif', fontSize: '34px', fontStyle: 'bold',
      color: '#f4f1e8', letterSpacing: 5
    }).setOrigin(0.5);
    this.subtitle = this.add.text(0, 0, 'BUILD YOUR STARTING FORCE', {
      fontFamily: 'system-ui, sans-serif', fontSize: '13px', fontStyle: 'bold',
      color: '#d6b54c', letterSpacing: 2
    }).setOrigin(0.5);
    this.budgetText = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: 'bold',
      color: '#ffffff', backgroundColor: '#263746', padding: { x: 12, y: 9 }
    }).setOrigin(0.5);
    this.hintText = this.add.text(0, 0, 'Choose any mix. Unspent selection Supply is discarded.', {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px',
      color: '#b8c5c8', align: 'center'
    }).setOrigin(0.5);
    this.statusText = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px',
      color: '#f0c45c', align: 'center'
    }).setOrigin(0.5);

    this.rows = UNIT_ROWS.map((row) => {
      const label = this.add.text(0, 0, row.label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffffff'
      }).setOrigin(0, 0.5);
      const detail = this.add.text(0, 0, row.detail, {
        fontFamily: 'system-ui, sans-serif', fontSize: '10px', color: '#aebdc2'
      }).setOrigin(0, 0.5);
      const minus = this.makeButton('−', () => this.changeUnit(row.type, -1), '#394a54');
      const count = this.add.text(0, 0, '0', {
        fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffffff'
      }).setOrigin(0.5);
      const plus = this.makeButton('+', () => this.changeUnit(row.type, 1), '#315c49');
      return { type: row.type, label, detail, minus, count, plus };
    });

    this.difficultyLabel = this.add.text(0, 0, 'OPPONENT DIFFICULTY', {
      fontFamily: 'system-ui, sans-serif', fontSize: '10px', fontStyle: 'bold',
      color: '#aebdc2', letterSpacing: 1
    }).setOrigin(0.5);
    this.easyButton = this.makeButton('EASY', () => this.setDifficulty('easy'), '#8a6b24', 13);
    this.normalButton = this.makeButton('NORMAL', () => this.setDifficulty('normal'), '#263746', 13);
    this.startButton = this.makeButton('DEPLOY ARMY  →', () => this.startBattle(), '#8a6b24', 18);
    this.scale.on('resize', () => this.layout());
    this.refresh();
    this.layout();
  }

  makeButton(label, callback, background = '#263746', fontSize = 18) {
    const button = this.add.text(0, 0, label, {
      fontFamily: 'system-ui, sans-serif', fontSize: `${fontSize}px`, fontStyle: 'bold',
      color: '#ffffff', backgroundColor: background, padding: { x: 13, y: 9 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    button.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      callback();
    });
    this.controls.push(button);
    return button;
  }

  setDifficulty(difficulty) {
    this.difficulty = difficulty === 'normal' ? 'normal' : 'easy';
    this.easyButton.setStyle({ backgroundColor: this.difficulty === 'easy' ? '#8a6b24' : '#263746' });
    this.normalButton.setStyle({ backgroundColor: this.difficulty === 'normal' ? '#8a6b24' : '#263746' });
    this.statusText.setText(this.difficulty === 'easy'
      ? 'Easy · slower decisions and a smaller HQ defence force.'
      : 'Normal · faster counter-unit purchases and stronger HQ defence.');
  }

  changeUnit(type, amount) {
    const next = adjustComposition(this.composition, type, amount);
    if (getCompositionCost(next) === getCompositionCost(this.composition) && next[type] === this.composition[type]) {
      this.statusText.setText(amount > 0 ? 'That would exceed the 70 Supply budget.' : 'No units of that type to remove.');
      return;
    }
    this.composition = next;
    this.statusText.setText('');
    this.refresh();
  }

  refresh() {
    const spent = getCompositionCost(this.composition);
    const remaining = STARTING_ARMY_BUDGET - spent;
    this.budgetText.setText(`STARTING BUDGET   ${remaining} / ${STARTING_ARMY_BUDGET} SUPPLY LEFT`);
    for (const row of this.rows) {
      row.count.setText(String(this.composition[row.type]));
      row.minus.setAlpha(this.composition[row.type] > 0 ? 1 : 0.45);
      row.plus.setAlpha(remaining >= SUPPLY_RULES.unitCosts[row.type] ? 1 : 0.45);
    }
    const totalUnits = Object.values(this.composition).reduce((sum, count) => sum + count, 0);
    this.startButton.setAlpha(totalUnits > 0 ? 1 : 0.45);
    this.startButton.setText(totalUnits > 0 ? 'DEPLOY ARMY  →' : 'ADD AT LEAST ONE UNIT');
  }

  layout() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.background.setSize(width, height);
    this.panel.setPosition(width / 2, height / 2).setSize(Math.min(width - 24, 560), Math.min(height - 36, 1180));
    this.title.setPosition(width / 2, height * 0.17);
    this.subtitle.setPosition(width / 2, height * 0.225);
    this.budgetText.setPosition(width / 2, height * 0.315);
    this.hintText.setPosition(width / 2, height * 0.37);
    this.difficultyLabel.setPosition(width / 2, height * 0.405);
    this.easyButton.setPosition(width * 0.42, height * 0.445);
    this.normalButton.setPosition(width * 0.64, height * 0.445);
    this.rows.forEach((row, index) => {
      const y = height * (0.47 + index * 0.12);
      row.label.setPosition(width * 0.14, y - 9);
      row.detail.setPosition(width * 0.14, y + 12);
      row.minus.setPosition(width * 0.59, y);
      row.count.setPosition(width * 0.74, y);
      row.plus.setPosition(width * 0.88, y);
    });
    this.statusText.setPosition(width / 2, height * 0.79);
    this.startButton.setPosition(width / 2, height * 0.87);
  }

  startBattle() {
    const totalUnits = Object.values(this.composition).reduce((sum, count) => sum + count, 0);
    if (totalUnits === 0) {
      this.statusText.setText('Choose at least one starting unit.');
      return;
    }
    this.scene.start('BattleScene', { startingComposition: { ...this.composition }, difficulty: this.difficulty });
  }
}
