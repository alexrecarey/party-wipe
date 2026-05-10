const CLASS_ICON_COLORS = {
  warrior: '#0070DD',
  priest:  '#FFFFFF',
  mage:    '#69CCF0',
  rogue:   '#FFF569',
  shaman:  '#40C0FF',
};

export default class RaidFrames {
  constructor(scene, heroes, x, y) {
    this.scene   = scene;
    this.heroes  = heroes;
    this.x       = x;
    this.y       = y;
    this.frameW  = 180;
    this.frameH  = 44;
    this.gap     = 6;

    this.graphics = scene.add.graphics();
    this.texts    = [];

    this._initTexts();
  }

  _initTexts() {
    const panelW = this.frameW + 16;
    const panelH = (this.frameH + this.gap) * this.heroes.length + this.gap + 22;

    // Panel background
    this.panelBg = this.scene.add.graphics();
    this.panelBg.fillStyle(0x050510, 0.88);
    this.panelBg.fillRoundedRect(this.x, this.y, panelW, panelH, 6);
    this.panelBg.lineStyle(1, 0x334466, 0.8);
    this.panelBg.strokeRoundedRect(this.x, this.y, panelW, panelH, 6);

    // Panel title
    this.titleText = this.scene.add.text(
      this.x + panelW / 2, this.y + 11,
      'RAID FRAMES', {
        fontSize: '9px', fontFamily: 'Courier New',
        color: '#7799bb', stroke: '#000000', strokeThickness: 1,
      }
    ).setOrigin(0.5, 0.5);

    for (let i = 0; i < this.heroes.length; i++) {
      const fy = this.y + 20 + i * (this.frameH + this.gap);
      const fx = this.x + 8;

      // Class icon (small colored square)
      const icon = this.scene.add.graphics();
      this.texts.push({ type: 'icon', gfx: icon, hero: this.heroes[i], fx, fy });

      // Name text
      const nameText = this.scene.add.text(fx + 26, fy + 6, this.heroes[i].name, {
        fontSize: '10px', fontFamily: 'Courier New',
        color: CLASS_ICON_COLORS[this.heroes[i].classKey] || '#ffffff',
        stroke: '#000000', strokeThickness: 2,
      });
      this.texts.push({ type: 'name', obj: nameText, hero: this.heroes[i] });

      // HP text
      const hpText = this.scene.add.text(fx + this.frameW - 4, fy + 6, '', {
        fontSize: '9px', fontFamily: 'Courier New',
        color: '#aabbcc',
      }).setOrigin(1, 0);
      this.texts.push({ type: 'hp', obj: hpText, hero: this.heroes[i] });

      // HP bar bg
      const barBg = this.scene.add.graphics();
      this.texts.push({ type: 'barBg', gfx: barBg, fx, fy });

      // HP bar fill
      const barFill = this.scene.add.graphics();
      this.texts.push({ type: 'barFill', gfx: barFill, hero: this.heroes[i], fx, fy });

      // Dead overlay text
      const deadText = this.scene.add.text(fx + this.frameW / 2, fy + this.frameH / 2, '', {
        fontSize: '11px', fontFamily: 'Courier New',
        color: '#ff4444', stroke: '#000000', strokeThickness: 2,
      }).setOrigin(0.5, 0.5);
      this.texts.push({ type: 'dead', obj: deadText, hero: this.heroes[i] });
    }
  }

  update() {
    this.graphics.clear();

    let iconIdx = 0;
    let heroFrame = 0;
    const heroObjs = {};

    // Group items by hero
    const frameData = {};
    this.heroes.forEach((h, i) => {
      frameData[h.uid] = { hero: h, i,
        fy: this.y + 20 + i * (this.frameH + this.gap),
        fx: this.x + 8
      };
    });

    for (const item of this.texts) {
      const h = item.hero;
      if (!h) continue;
      const fd = frameData[h.uid];
      if (!fd) continue;
      const { fx, fy } = fd;
      const dead = h.isDead();
      const pct  = Math.max(0, h.hp / h.maxHp);

      if (item.type === 'icon') {
        item.gfx.clear();
        const col = Phaser.Display.Color.HexStringToColor(
          CLASS_ICON_COLORS[h.classKey] || '#ffffff'
        );
        item.gfx.fillStyle(col.color, dead ? 0.2 : 0.9);
        item.gfx.fillRoundedRect(fx, fy + 8, 20, 20, 3);
        item.gfx.lineStyle(1, 0x000000, 0.5);
        item.gfx.strokeRoundedRect(fx, fy + 8, 20, 20, 3);
      }

      if (item.type === 'name') {
        item.obj.setColor(dead ? '#444444' : (CLASS_ICON_COLORS[h.classKey] || '#ffffff'));
        item.obj.setText(dead ? `✝ ${h.name}` : h.name);
      }

      if (item.type === 'hp') {
        item.obj.setText(dead ? '' : `${h.hp}/${h.maxHp}`);
      }

      if (item.type === 'barBg') {
        item.gfx.clear();
        item.gfx.fillStyle(0x111122, 0.9);
        item.gfx.fillRect(fx + 22, fy + 30, this.frameW - 24, 8);
      }

      if (item.type === 'barFill') {
        item.gfx.clear();
        if (!dead) {
          const fillColor = pct > 0.5 ? 0x22aa44 : pct > 0.25 ? 0xddaa00 : 0xcc2222;
          item.gfx.fillStyle(fillColor, 1.0);
          item.gfx.fillRect(fx + 22, fy + 30, (this.frameW - 24) * pct, 8);
        }
      }

      if (item.type === 'dead') {
        item.obj.setText(dead ? '— DEAD —' : '');
      }
    }

    // Draw frame outlines
    for (const h of this.heroes) {
      const fd = frameData[h.uid];
      const { fx, fy } = fd;
      const dead = h.isDead();
      this.graphics.lineStyle(1, dead ? 0x222222 : 0x334466, 0.7);
      this.graphics.strokeRoundedRect(fx - 2, fy + 2, this.frameW + 2, this.frameH - 4, 4);
    }
  }

  destroy() {
    this.graphics?.destroy();
    this.panelBg?.destroy();
    this.titleText?.destroy();
    for (const item of this.texts) {
      item.gfx?.destroy();
      item.obj?.destroy();
    }
  }
}
