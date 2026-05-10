import { Warrior, Priest, Mage, Rogue, Shaman } from '../entities/classes/HeroClasses.js';
import { OrcBarbarian, OrcShaman, OrcPriest, GoblinMounted, GoblinArcher } from '../entities/classes/EnemyClasses.js';
import RaidFrames from '../ui/RaidFrames.js';
import CombatLog  from '../ui/CombatLog.js';

const TICK_MS = 500;   // combat tick every 500ms
const BATTLEFIELD = {
  left: 20, right: 1260, top: 90, bottom: 470,
};

export default class BattleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BattleScene' });
  }

  create() {
    this.battleBounds = BATTLEFIELD;

    // State
    this.allCharacters = [];
    this.floatingTexts = [];
    this.tickTimer     = 0;
    this.currentTick   = 0;
    this.battleOver    = false;
    this.elapsed       = 0;

    this._buildBackground();
    this._spawnCharacters();
    this._buildUI();

    this.combatLog.add('⚔ The battle begins!', 'ability');
    this.combatLog.add('5 heroes vs 14 enemies. Hold the line!', 'ability');
  }

  // ── Background ──────────────────────────────────────────────────────────────

  _buildBackground() {
    const g = this.add.graphics();

    // Sky gradient (top bar area)
    g.fillGradientStyle(0x0a0a1a, 0x0a0a1a, 0x101428, 0x101428, 1);
    g.fillRect(0, 0, 1280, 720);

    // Battlefield ground plane
    g.fillGradientStyle(0x1a1a10, 0x1a1a10, 0x141410, 0x141410, 1);
    g.fillRect(BATTLEFIELD.left, BATTLEFIELD.top, BATTLEFIELD.right - BATTLEFIELD.left, BATTLEFIELD.bottom - BATTLEFIELD.top);

    // Ground grid lines (perspective, converging)
    g.lineStyle(1, 0x2a2a1a, 0.4);
    for (let i = 0; i <= 12; i++) {
      const x = BATTLEFIELD.left + (i / 12) * (BATTLEFIELD.right - BATTLEFIELD.left);
      g.strokeLineShape(new Phaser.Geom.Line(x, BATTLEFIELD.top, x, BATTLEFIELD.bottom));
    }
    for (let i = 0; i <= 6; i++) {
      const y = BATTLEFIELD.top + (i / 6) * (BATTLEFIELD.bottom - BATTLEFIELD.top);
      g.strokeLineShape(new Phaser.Geom.Line(BATTLEFIELD.left, y, BATTLEFIELD.right, y));
    }

    // Battlefield border
    g.lineStyle(2, 0x334422, 0.8);
    g.strokeRect(BATTLEFIELD.left, BATTLEFIELD.top,
      BATTLEFIELD.right - BATTLEFIELD.left, BATTLEFIELD.bottom - BATTLEFIELD.top);

    // Separator line between hero/enemy sides (faint)
    g.lineStyle(1, 0x443322, 0.5);
    const midX = (BATTLEFIELD.left + BATTLEFIELD.right) / 2;
    g.strokeLineShape(new Phaser.Geom.Line(midX, BATTLEFIELD.top, midX, BATTLEFIELD.bottom));

    // Team labels
    this.add.text(200, BATTLEFIELD.top + 8, 'HEROES', {
      fontSize: '11px', fontFamily: 'Courier New', color: '#446688',
    }).setOrigin(0.5, 0);
    this.add.text(1080, BATTLEFIELD.top + 8, 'ENEMIES', {
      fontSize: '11px', fontFamily: 'Courier New', color: '#883322',
    }).setOrigin(0.5, 0);

    // Top HUD bar
    g.fillStyle(0x050510, 0.9);
    g.fillRect(0, 0, 1280, 88);
    g.lineStyle(1, 0x334466, 0.6);
    g.strokeRect(0, 0, 1280, 88);

    this.encounterTitle = this.add.text(640, 20, 'THE ORVAK WARBAND', {
      fontSize: '20px', fontFamily: 'Courier New',
      color: '#cc8833', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 0);

    this.timerText = this.add.text(640, 52, '0:00', {
      fontSize: '14px', fontFamily: 'Courier New',
      color: '#667788',
    }).setOrigin(0.5, 0);

    this.phaseText = this.add.text(640, 70, '● COMBAT', {
      fontSize: '10px', fontFamily: 'Courier New',
      color: '#cc3333',
    }).setOrigin(0.5, 0);
  }

  // ── Character Spawning ───────────────────────────────────────────────────────

  _spawnCharacters() {
    const bT = BATTLEFIELD.top;
    const bB = BATTLEFIELD.bottom;
    const midH = (bT + bB) / 2;

    // Hero starting positions (left side, column ~x=140–220)
    const heroSpacing = (bB - bT - 80) / 4;
    const heroX = 160;
    const heroStartY = bT + 40;

    const heroes = [
      new Warrior(this, heroX, heroStartY + heroSpacing * 0),
      new Priest (this, heroX, heroStartY + heroSpacing * 1),
      new Mage   (this, heroX, heroStartY + heroSpacing * 2),
      new Rogue  (this, heroX, heroStartY + heroSpacing * 3),
      new Shaman (this, heroX, heroStartY + heroSpacing * 4),
    ];

    // Enemy starting positions (right side)
    const enemies = [
      // Orc Barbarians — front line
      new OrcBarbarian(this, 1080, midH - 60),
      new OrcBarbarian(this, 1080, midH + 60),
      // Orc Shaman — mid
      new OrcShaman(this, 1140, midH - 130),
      // Orc Priest — back
      new OrcPriest(this, 1180, midH),
      // Goblin Mounted — scattered right side
      new GoblinMounted(this, 1020, bT + 55,  0),
      new GoblinMounted(this, 1050, bT + 120, 1),
      new GoblinMounted(this, 1070, bB - 55,  2),
      new GoblinMounted(this, 1040, bB - 120, 3),
      new GoblinMounted(this, 1090, midH - 190, 4),
      // Goblin Archers — back rows
      new GoblinArcher(this, 1200, bT + 55,  0),
      new GoblinArcher(this, 1220, bT + 130, 1),
      new GoblinArcher(this, 1230, midH,     2),
      new GoblinArcher(this, 1220, bB - 130, 3),
      new GoblinArcher(this, 1200, bB - 55,  4),
    ];

    this.heroes  = heroes;
    this.enemies = enemies;
    this.allCharacters = [...heroes, ...enemies];

    for (const c of this.allCharacters) {
      c.initGraphics();
      // Give threat seeding: all enemies have some initial threat toward warrior
      for (const e of enemies) {
        e.threat[heroes[0].uid] = 10; // Warrior baseline threat
      }
    }
  }

  // ── UI ───────────────────────────────────────────────────────────────────────

  _buildUI() {
    const bottomY = BATTLEFIELD.bottom + 8;
    const logW    = 520;
    const logH    = 230;
    const framesW = 220;

    this.raidFrames = new RaidFrames(this, this.heroes, 20, bottomY);
    this.combatLog  = new CombatLog(this, 260, bottomY, logW, logH);

    // Enemy count tracker
    this.enemyCountText = this.add.text(820, bottomY + 10, '', {
      fontSize: '10px', fontFamily: 'Courier New', color: '#884433',
    });

    // Floating text pool label (bottom right)
    this.add.text(1260, bottomY + 10, 'Party Wipe v0.1', {
      fontSize: '9px', fontFamily: 'Courier New', color: '#333344',
    }).setOrigin(1, 0);
  }

  // ── Game Loop ────────────────────────────────────────────────────────────────

  update(time, delta) {
    if (this.battleOver) return;

    this.elapsed += delta;
    const secs = Math.floor(this.elapsed / 1000);
    this.timerText.setText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);

    this.tickTimer += delta;
    if (this.tickTimer >= TICK_MS) {
      this.tickTimer -= TICK_MS;
      this.currentTick++;
    }

    // Update all characters
    for (const c of this.allCharacters) {
      c.update(delta, this.currentTick, this.allCharacters);
    }

    // Update UI
    this.raidFrames.update();

    const aliveEnemies = this.enemies.filter(e => !e.isDead()).length;
    this.enemyCountText.setText(`Enemies remaining: ${aliveEnemies} / ${this.enemies.length}`);

    // Tick floating texts
    this._updateFloatingTexts(delta);

    // Victory / wipe check
    this._checkBattleEnd();
  }

  // ── Floating Text ─────────────────────────────────────────────────────────────

  spawnFloatingText(x, y, text, color = '#ffffff') {
    const t = this.add.text(x, y, text, {
      fontSize: '11px', fontFamily: 'Courier New',
      color,
      stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5, 1);
    this.floatingTexts.push({ obj: t, life: 800, vy: -40 });
  }

  _updateFloatingTexts(delta) {
    const dt = delta / 1000;
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= delta;
      ft.obj.y += ft.vy * dt;
      ft.obj.setAlpha(Math.max(0, ft.life / 800));
      if (ft.life <= 0) {
        ft.obj.destroy();
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  // ── Battle Events ─────────────────────────────────────────────────────────────

  onCharacterDeath(character) {
    // Could trigger phase changes etc. in future
  }

  _checkBattleEnd() {
    const heroesAlive  = this.heroes.filter(h => !h.isDead());
    const enemiesAlive = this.enemies.filter(e => !e.isDead());

    if (enemiesAlive.length === 0) {
      this._endBattle('victory');
    } else if (heroesAlive.length === 0) {
      this._endBattle('wipe');
    }
  }

  _endBattle(outcome) {
    if (this.battleOver) return;
    this.battleOver = true;

    const elapsed = this.elapsed;
    const stats = {
      outcome,
      elapsed,
      heroes: this.heroes.map(h => ({
        name:        h.name,
        classKey:    h.classKey,
        damageDealt: h.stats.damageDealt,
        healingDone: h.stats.healingDone,
        damageTaken: h.stats.damageTaken,
        survived:    !h.isDead(),
      })),
      firstDeath: this.heroes.find(h => h.isDead())?.name || null,
    };

    // Brief delay then transition
    this.time.delayedCall(1500, () => {
      this.scene.start('ResultScene', stats);
    });

    this.phaseText.setText(outcome === 'victory' ? '✓ VICTORY' : '✗ WIPE');
    this.phaseText.setColor(outcome === 'victory' ? '#44ff88' : '#ff4444');

    if (outcome === 'victory') {
      this.combatLog.add('🏆 VICTORY! The warband is defeated!', 'ability');
    } else {
      this.combatLog.add('💀 YOUR RAID HAS WIPED.', 'death');
    }
  }
}
