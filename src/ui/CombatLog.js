const LOG_COLORS = {
  hit:    '#cccccc',
  crit:   '#ff4444',
  heal:   '#44ff88',
  ability:'#88aaff',
  death:  '#ff6622',
  dodge:  '#aaaaff',
};

const MAX_ENTRIES = 60;
const VISIBLE     = 14;

export default class CombatLog {
  constructor(scene, x, y, w, h) {
    this.scene   = scene;
    this.x       = x;
    this.y       = y;
    this.w       = w;
    this.h       = h;
    this.entries = [];

    // Background
    this.bg = scene.add.graphics();
    this.bg.fillStyle(0x050510, 0.85);
    this.bg.fillRoundedRect(x, y, w, h, 6);
    this.bg.lineStyle(1, 0x334466, 0.7);
    this.bg.strokeRoundedRect(x, y, w, h, 6);

    this.title = scene.add.text(x + w / 2, y + 10, 'COMBAT LOG', {
      fontSize: '9px', fontFamily: 'Courier New',
      color: '#7799bb', stroke: '#000', strokeThickness: 1,
    }).setOrigin(0.5, 0.5);

    // Pre-create text objects for visible lines
    this.lineObjs = [];
    for (let i = 0; i < VISIBLE; i++) {
      const t = scene.add.text(x + 8, y + 22 + i * 16, '', {
        fontSize: '9px', fontFamily: 'Courier New',
        color: '#cccccc', wordWrap: { width: w - 16 },
        stroke: '#000000', strokeThickness: 1,
      });
      this.lineObjs.push(t);
    }
  }

  add(message, type = 'hit') {
    this.entries.push({ message, type });
    if (this.entries.length > MAX_ENTRIES) this.entries.shift();
    this._render();
  }

  _render() {
    const visible = this.entries.slice(-VISIBLE);
    for (let i = 0; i < VISIBLE; i++) {
      const entry = visible[i];
      if (entry) {
        // Fade older lines
        const alpha = 0.4 + (i / VISIBLE) * 0.6;
        this.lineObjs[i].setText(entry.message);
        this.lineObjs[i].setColor(LOG_COLORS[entry.type] || '#cccccc');
        this.lineObjs[i].setAlpha(alpha);
      } else {
        this.lineObjs[i].setText('');
      }
    }
  }

  destroy() {
    this.bg?.destroy();
    this.title?.destroy();
    this.lineObjs.forEach(t => t.destroy());
  }
}
