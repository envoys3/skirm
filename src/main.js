import Phaser from 'phaser';
import ArmySelectionScene from './scenes/ArmySelectionScene.js';
import BattleScene from './scenes/BattleScene.js';
import './style.css';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#101820',
  scene: [ArmySelectionScene, BattleScene],
  input: { activePointers: 3 },
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: 720,
    height: 1280,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: true
  }
});

window.addEventListener('contextmenu', (event) => event.preventDefault());

export default game;
