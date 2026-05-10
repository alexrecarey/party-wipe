export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // No external assets in MVP — everything is drawn procedurally
  }

  create() {
    this.scene.start('BattleScene');
  }
}
