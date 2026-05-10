const CLASS_COLORS_TEXT = {
  warrior: '#69a8ff',
  priest:  '#ffffff',
  mage:    '#69ccf0',
  rogue:   '#fff569',
  shaman:  '#40c0ff',
};

export default class ResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultScene' });
  }

  init(data) {
    this.resultData = data;
  }

  create() {
    const { outcome, elapsed, heroes, firstDeath } = this.resultData;
    const isVictory = outcome === 'victory';

    // Full-screen dark overlay
    const overlay = this.add.graphics();
    overlay.fillStyle(0x000000, 0.88);
    overlay.fillRect(0, 0, 1280, 720);

    // Colored border
    const borderColor = isVictory ? 0xccaa33 : 0x992222;
    overlay.lineStyle(4, borderColor, 0.9);
    overlay.strokeRect(20, 20, 1240, 680);
    overlay.lineStyle(1, borderColor, 0.4);
    overlay.strokeRect(28, 28, 1224, 664);

    // Corner decorations
    for (const [cx, cy] of [[30,30],[1250,30],[30,690],[1250,690]]) {
      overlay.fillStyle(borderColor, 0.6);
      overlay.fillRect(cx - 8, cy - 2, 16, 4);
      overlay.fillRect(cx - 2, cy - 8, 4, 16);
    }

    // Main title
    const titleText = isVictory
      ? '⚔ VICTORY ⚔'
      : '☠ YOUR RAID HAS WIPED ☠';
    const titleColor = isVictory ? '#ccaa33' : '#ff4444';

    this.add.text(640, 70, titleText, {
      fontSize: '36px', fontFamily: 'Courier New',
      color: titleColor, stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5, 0);

    // Subtitle
    const subText = isVictory
      ? 'The Orvak Warband has been defeated!'
      : 'The Orvak Warband claims another party.';
    this.add.text(640, 124, subText, {
      fontSize: '14px', fontFamily: 'Courier New',
      color: '#888899',
    }).setOrigin(0.5, 0);

    // Time
    const secs = Math.floor(elapsed / 1000);
    const timeStr = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    this.add.text(640, 155, `Encounter duration: ${timeStr}`, {
      fontSize: '12px', fontFamily: 'Courier New', color: '#556677',
    }).setOrigin(0.5, 0);

    if (firstDeath) {
      this.add.text(640, 175, `First death: ${firstDeath}`, {
        fontSize: '11px', fontFamily: 'Courier New', color: '#cc4422',
      }).setOrigin(0.5, 0);
    }

    // Stats table header
    const tableX = 120;
    const tableY = 215;
    const colW   = [220, 160, 160, 160, 140];
    const cols   = ['Hero', 'Dmg Dealt', 'Healing Done', 'Dmg Taken', 'Status'];

    // Table bg
    const tableBg = this.add.graphics();
    tableBg.fillStyle(0x080816, 0.8);
    tableBg.fillRoundedRect(tableX - 10, tableY - 10, 1040, 280, 8);
    tableBg.lineStyle(1, 0x334466, 0.6);
    tableBg.strokeRoundedRect(tableX - 10, tableY - 10, 1040, 280, 8);

    // Header row
    let cx = tableX;
    for (let i = 0; i < cols.length; i++) {
      this.add.text(cx, tableY, cols[i], {
        fontSize: '11px', fontFamily: 'Courier New',
        color: '#7799bb', stroke: '#000', strokeThickness: 1,
      });
      cx += colW[i];
    }

    // Divider
    const divGfx = this.add.graphics();
    divGfx.lineStyle(1, 0x334466, 0.6);
    divGfx.strokeLineShape(new Phaser.Geom.Line(
      tableX - 8, tableY + 18, tableX + 1030, tableY + 18
    ));

    // Hero rows
    let maxDmg = Math.max(...heroes.map(h => h.damageDealt), 1);
    let maxHeal = Math.max(...heroes.map(h => h.healingDone), 1);

    for (let i = 0; i < heroes.length; i++) {
      const h   = heroes[i];
      const ry  = tableY + 28 + i * 42;
      const col = CLASS_COLORS_TEXT[h.classKey] || '#ffffff';

      // Row bg (alternating)
      if (i % 2 === 0) {
        tableBg.fillStyle(0xffffff, 0.02);
        tableBg.fillRect(tableX - 8, ry - 4, 1034, 40);
      }

      // Hero name
      this.add.text(tableX, ry + 4, h.survived ? h.name : `✝ ${h.name}`, {
        fontSize: '13px', fontFamily: 'Courier New',
        color: h.survived ? col : '#555555', stroke: '#000', strokeThickness: 2,
      });

      // Damage bar + number
      this.add.text(tableX + colW[0], ry + 4, h.damageDealt.toLocaleString(), {
        fontSize: '13px', fontFamily: 'Courier New', color: '#ffaa44',
      });
      const dmgBarW = Math.round((h.damageDealt / maxDmg) * 130);
      const dmgBar  = this.add.graphics();
      dmgBar.fillStyle(0xcc6622, 0.5);
      dmgBar.fillRect(tableX + colW[0], ry + 22, dmgBarW, 6);

      // Healing bar + number
      this.add.text(tableX + colW[0] + colW[1], ry + 4, h.healingDone.toLocaleString(), {
        fontSize: '13px', fontFamily: 'Courier New', color: '#44ff88',
      });
      if (maxHeal > 0 && h.healingDone > 0) {
        const healBarW = Math.round((h.healingDone / maxHeal) * 130);
        const healBar  = this.add.graphics();
        healBar.fillStyle(0x228844, 0.5);
        healBar.fillRect(tableX + colW[0] + colW[1], ry + 22, healBarW, 6);
      }

      // Damage taken
      this.add.text(tableX + colW[0] + colW[1] + colW[2], ry + 4, h.damageTaken.toLocaleString(), {
        fontSize: '13px', fontFamily: 'Courier New', color: '#ff6644',
      });

      // Status badge
      const statusText = h.survived ? 'ALIVE' : 'DEAD';
      const statusCol  = h.survived ? '#44ff88' : '#ff4444';
      this.add.text(tableX + colW[0] + colW[1] + colW[2] + colW[3], ry + 4, statusText, {
        fontSize: '12px', fontFamily: 'Courier New', color: statusCol,
        stroke: '#000000', strokeThickness: 2,
      });
    }

    // Restart button
    const btnX = 640, btnY = 590;
    const btnW = 220, btnH = 44;

    const btnBg = this.add.graphics();
    btnBg.fillStyle(isVictory ? 0x224411 : 0x220a0a, 0.9);
    btnBg.fillRoundedRect(btnX - btnW/2, btnY, btnW, btnH, 6);
    btnBg.lineStyle(2, isVictory ? 0x44cc66 : 0xcc3333, 0.9);
    btnBg.strokeRoundedRect(btnX - btnW/2, btnY, btnW, btnH, 6);

    const btnText = this.add.text(btnX, btnY + btnH/2, '[ RESTART ENCOUNTER ]', {
      fontSize: '13px', fontFamily: 'Courier New',
      color: isVictory ? '#44ff88' : '#ff4444',
      stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5, 0.5).setInteractive({ useHandCursor: true });

    btnText.on('pointerover', () => {
      btnBg.clear();
      btnBg.fillStyle(isVictory ? 0x336622 : 0x330a0a, 0.95);
      btnBg.fillRoundedRect(btnX - btnW/2, btnY, btnW, btnH, 6);
      btnBg.lineStyle(2, isVictory ? 0x66ff99 : 0xff4444, 1.0);
      btnBg.strokeRoundedRect(btnX - btnW/2, btnY, btnW, btnH, 6);
    });

    btnText.on('pointerout', () => {
      btnBg.clear();
      btnBg.fillStyle(isVictory ? 0x224411 : 0x220a0a, 0.9);
      btnBg.fillRoundedRect(btnX - btnW/2, btnY, btnW, btnH, 6);
      btnBg.lineStyle(2, isVictory ? 0x44cc66 : 0xcc3333, 0.9);
      btnBg.strokeRoundedRect(btnX - btnW/2, btnY, btnW, btnH, 6);
    });

    btnText.on('pointerdown', () => {
      this.scene.start('BattleScene');
    });

    // Flavor quote
    const quotes = isVictory
      ? ['"Blood and thunder!"', '"For the Alliance!"', '"Lok\'tar ogar!"']
      : ['"Whelp... there goes the raid."', '"Did the healer die first? Of course."', '"Press F to pay respects."'];
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    this.add.text(640, 650, quote, {
      fontSize: '12px', fontFamily: 'Courier New', color: '#445566',
      fontStyle: 'italic',
    }).setOrigin(0.5, 0);

    // Animate title in
    this.tweens.add({
      targets: this.children.list.filter(c => c.type === 'Text').slice(0, 2),
      alpha:   { from: 0, to: 1 },
      y:       '+=10',
      duration: 600,
      ease: 'Power2',
    });
  }
}
