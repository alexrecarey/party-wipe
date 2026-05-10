export const CLASS_COLORS = {
  // Heroes
  warrior:      { fill: 0x0070DD, stroke: 0x003a7a, text: '#69a8ff' },
  priest:       { fill: 0xffffff, stroke: 0xccaa44, text: '#ffffff' },
  mage:         { fill: 0x69ccf0, stroke: 0x2255aa, text: '#69ccf0' },
  rogue:        { fill: 0xc8b900, stroke: 0x7a7000, text: '#fff569' },
  shaman:       { fill: 0x0070de, stroke: 0x003370, text: '#40c0ff' },
  // Enemies
  orc_barbarian:{ fill: 0x8b1a00, stroke: 0x3a0a00, text: '#ff6644' },
  orc_shaman:   { fill: 0x6a3f7a, stroke: 0x2a1030, text: '#cc88ff' },
  orc_priest:   { fill: 0xb0905a, stroke: 0x5a4020, text: '#ddbb88' },
  goblin_mounted:{ fill: 0x3a7a40, stroke: 0x1a3a20, text: '#88dd88' },
  goblin_archer:{ fill: 0x5a7a20, stroke: 0x2a3a10, text: '#aacc44' },
};

export const TEAM_HERO   = 'hero';
export const TEAM_ENEMY  = 'enemy';

let uidCounter = 0;

export default class Character {
  constructor(scene, x, y, config) {
    this.scene   = scene;
    this.uid     = ++uidCounter;
    this.name    = config.name    || 'Unknown';
    this.role    = config.role    || 'dps';       // tank | healer | dps | support
    this.team    = config.team    || TEAM_ENEMY;
    this.classKey = config.classKey || 'warrior';

    // Oval dimensions (perspective footprint)
    this.rx = config.rx || 38;   // horizontal radius
    this.ry = config.ry || 22;   // vertical radius (shorter = perspective)

    // Stats
    this.maxHp      = config.maxHp      || 100;
    this.hp         = this.maxHp;
    this.armor      = config.armor      || 0;       // 0.0–0.7 damage reduction
    this.speed      = config.speed      || 60;      // px per second
    this.attackRange= config.attackRange|| 80;      // px, center-to-center
    this.critChance = config.critChance || 0.1;

    // Abilities are defined by subclasses
    this.abilities  = [];

    // State machine
    this.state      = 'advance';  // advance | combat | retreat | dead | frozen | casting
    this.target     = null;
    this.threat     = {};         // uid → threatValue

    // Movement
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;

    // Combat tick bookkeeping
    this.lastAttackTick = -999;
    this.attackCooldownTicks = config.attackCooldownTicks || 2;
    this.frozenUntilTick = -1;
    this.dodging = false;

    // Visual flash state
    this._flashTimer  = 0;
    this._flashColor  = null;  // 0xffffff hit, 0xff0000 crit, 0x00ff88 heal

    // Graphics objects (set up in initGraphics)
    this.gfx        = null;
    this.labelText  = null;
    this.hpBarBg    = null;
    this.hpBarFill  = null;

    // Stats accumulation
    this.stats = {
      damageDealt: 0,
      healingDone: 0,
      damageTaken: 0,
    };
  }

  initGraphics() {
    const scene = this.scene;
    this.gfx = scene.add.graphics();

    // Name label
    this.labelText = scene.add.text(this.x, this.y - this.ry - 22, this.name, {
      fontSize: '10px',
      fontFamily: 'Courier New',
      color: CLASS_COLORS[this.classKey]?.text || '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
      resolution: 2,
    }).setOrigin(0.5, 1);

    // HP bar background
    this.hpBarBg = scene.add.graphics();
    // HP bar fill
    this.hpBarFill = scene.add.graphics();

    this.drawOval();
    this.drawHpBar();
  }

  drawOval() {
    if (!this.gfx) return;
    this.gfx.clear();

    const colors = CLASS_COLORS[this.classKey] || CLASS_COLORS.warrior;
    let fillColor = colors.fill;

    if (this._flashTimer > 0 && this._flashColor !== null) {
      fillColor = this._flashColor;
    }

    // Shadow / depth
    this.gfx.fillStyle(0x000000, 0.35);
    this.gfx.fillEllipse(this.x + 3, this.y + 4, this.rx * 2 + 6, this.ry * 2 + 4);

    // Main oval
    this.gfx.fillStyle(fillColor, this.isDead() ? 0.25 : 0.85);
    this.gfx.fillEllipse(this.x, this.y, this.rx * 2, this.ry * 2);

    // Stroke
    this.gfx.lineStyle(2, this.isDead() ? 0x333333 : colors.stroke, 1.0);
    this.gfx.strokeEllipse(this.x, this.y, this.rx * 2, this.ry * 2);

    // Highlight glint top-left
    if (!this.isDead()) {
      this.gfx.fillStyle(0xffffff, 0.18);
      this.gfx.fillEllipse(this.x - this.rx * 0.3, this.y - this.ry * 0.25,
        this.rx * 0.8, this.ry * 0.5);
    }
  }

  drawHpBar() {
    if (!this.hpBarBg) return;
    const barW = this.rx * 2;
    const barH = 5;
    const bx = this.x - this.rx;
    const by = this.y - this.ry - 10;

    this.hpBarBg.clear();
    this.hpBarBg.fillStyle(0x111111, 0.9);
    this.hpBarBg.fillRect(bx, by, barW, barH);

    this.hpBarFill.clear();
    const pct = Math.max(0, this.hp / this.maxHp);
    const fillColor = pct > 0.5 ? 0x44cc44 : pct > 0.25 ? 0xddaa00 : 0xcc2222;
    this.hpBarFill.fillStyle(fillColor, 1.0);
    this.hpBarFill.fillRect(bx, by, barW * pct, barH);
  }

  updateLabel() {
    if (!this.labelText) return;
    this.labelText.setPosition(this.x, this.y - this.ry - 13);
  }

  // ── Core update ──────────────────────────────────────────────────────────

  update(delta, currentTick, allCharacters) {
    if (this.isDead()) return;

    // Flash decay
    if (this._flashTimer > 0) {
      this._flashTimer -= delta;
      if (this._flashTimer <= 0) this._flashColor = null;
    }

    this.updateState(delta, currentTick, allCharacters);
    this.applyMovement(delta, allCharacters);
    this.drawOval();
    this.drawHpBar();
    this.updateLabel();
  }

  updateState(delta, currentTick, allCharacters) {
    // Frozen CC
    if (this.frozenUntilTick > currentTick) {
      this.vx = 0; this.vy = 0;
      return;
    }

    const enemies = allCharacters.filter(c => c.team !== this.team && !c.isDead());
    if (enemies.length === 0) { this.vx = 0; this.vy = 0; return; }

    this.pickTarget(enemies, currentTick);

    if (!this.target || this.target.isDead()) {
      this.target = null;
      this.state = 'advance';
    }

    switch (this.state) {
      case 'advance':
        this.doAdvance(enemies);
        break;
      case 'combat':
        this.doCombat(delta, currentTick, allCharacters);
        break;
      case 'retreat':
        this.doRetreat();
        break;
    }
  }

  pickTarget(enemies) {
    // Default: pick closest enemy
    if (!this.target || this.target.isDead()) {
      this.target = this.closestOf(enemies);
    }
  }

  doAdvance(enemies) {
    if (!this.target) { this.vx = 0; this.vy = 0; return; }
    const dist = this.distTo(this.target);
    if (dist <= this.attackRange) {
      this.state = 'combat';
      this.vx = 0; this.vy = 0;
    } else {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      this.vx = (dx / len) * this.speed;
      this.vy = (dy / len) * this.speed;
    }
  }

  doCombat(delta, currentTick, allCharacters) {
    if (!this.target) { this.state = 'advance'; return; }
    const dist = this.distTo(this.target);
    if (dist > this.attackRange * 1.2) {
      this.state = 'advance';
      return;
    }
    this.vx = 0; this.vy = 0;
    this.tryAttack(currentTick, allCharacters);
  }

  doRetreat() {
    // Base implementation: move away from nearest enemy
    // Subclasses override for kiting
    this.vx = 0; this.vy = 0;
  }

  tryAttack(currentTick, allCharacters) {
    if (currentTick - this.lastAttackTick < this.attackCooldownTicks) return;
    if (!this.target || this.target.isDead()) return;

    this.lastAttackTick = currentTick;
    this.performAttack(this.target, allCharacters);
  }

  performAttack(target, allCharacters) {
    const base = this.baseDamage || 10;
    const isCrit = Math.random() < this.critChance;
    let dmg = base * (1 - (target.armor || 0));
    if (isCrit) dmg *= 2;
    dmg = Math.round(dmg * (0.85 + Math.random() * 0.3));

    target.takeDamage(dmg, this);
    this.stats.damageDealt += dmg;

    const color = isCrit ? '#ff4444' : '#ffffff';
    const text  = isCrit ? `CRIT ${dmg}` : `${dmg}`;
    this.scene.spawnFloatingText(target.x, target.y - target.ry, text, color);
    this.scene.combatLog.add(
      `${this.name} hits ${target.name} for ${dmg}${isCrit ? ' (CRIT)' : ''}`,
      isCrit ? 'crit' : 'hit'
    );

    this.addThreat(target, dmg * (this.role === 'tank' ? 3 : 1));
  }

  takeDamage(amount, source) {
    if (this.isDead()) return;
    if (this.dodging && Math.random() < 0.5) {
      this.scene.spawnFloatingText(this.x, this.y - this.ry, 'DODGE', '#aaaaff');
      this.scene.combatLog.add(`${this.name} dodges!`, 'dodge');
      return;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.stats.damageTaken += amount;
    this._flash(0xff2200);
    if (this.hp === 0) this.die();
  }

  receiveHeal(amount, source) {
    if (this.isDead()) return;
    const actual = Math.min(amount, this.maxHp - this.hp);
    this.hp += actual;
    this.stats.healingDone = (source?.stats?.healingDone || 0);
    if (source) source.stats.healingDone += actual;
    this._flash(0x00ff88);
    this.scene.spawnFloatingText(this.x, this.y - this.ry, `+${actual}`, '#44ff88');
    this.scene.combatLog.add(`${source?.name || '?'} heals ${this.name} for ${actual}`, 'heal');
  }

  die() {
    this.state = 'dead';
    this.hp    = 0;
    this.vx    = 0;
    this.vy    = 0;
    this.scene.combatLog.add(`${this.name} has died!`, 'death');
    this.scene.onCharacterDeath(this);
    this.drawOval();
    this.drawHpBar();
    if (this.labelText) {
      this.labelText.setColor('#444444');
      this.labelText.setText(`✝ ${this.name}`);
    }
  }

  isDead() { return this.hp <= 0; }

  // ── Threat ────────────────────────────────────────────────────────────────

  addThreat(target, amount) {
    const id = target.uid;
    this.threat[id] = (this.threat[id] || 0) + amount;
  }

  highestThreatEnemy(enemies) {
    let best = null, bestVal = -1;
    for (const e of enemies) {
      const val = e.threat[this.uid] || 0;
      if (val > bestVal) { bestVal = val; best = e; }
    }
    return best || this.closestOf(enemies);
  }

  // ── Movement & Collision ──────────────────────────────────────────────────

  applyMovement(delta, allCharacters) {
    if (this.vx === 0 && this.vy === 0) return;
    const dt = delta / 1000;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Clamp to battlefield bounds
    const bounds = this.scene.battleBounds;
    this.x = Phaser.Math.Clamp(this.x, bounds.left + this.rx, bounds.right - this.rx);
    this.y = Phaser.Math.Clamp(this.y, bounds.top  + this.ry, bounds.bottom - this.ry);

    // Ellipse-ellipse separation (no pass-through)
    for (const other of allCharacters) {
      if (other === this || other.isDead()) continue;
      this.separateFrom(other);
    }
  }

  separateFrom(other) {
    const dx = this.x - other.x;
    const dy = (this.y - other.y) * 1.7;  // scale y for ellipse approximation
    const dist = Math.sqrt(dx*dx + dy*dy);
    const minDist = (this.rx + other.rx) * 0.9;
    if (dist < minDist && dist > 0) {
      const push = (minDist - dist) / dist * 0.5;
      this.x += dx * push;
      this.y += (dy / 1.7) * push;
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  distTo(other) {
    const dx = this.x - other.x;
    const dy = (this.y - other.y) * 1.7;
    return Math.sqrt(dx*dx + dy*dy);
  }

  closestOf(list) {
    let best = null, bestDist = Infinity;
    for (const c of list) {
      const d = this.distTo(c);
      if (d < bestDist) { bestDist = d; best = c; }
    }
    return best;
  }

  lowestHpAlly(allies) {
    return allies.reduce((best, c) =>
      (!best || c.hp / c.maxHp < best.hp / best.maxHp) ? c : best, null);
  }

  _flash(color) {
    this._flashColor = color;
    this._flashTimer = 150;
  }

  destroy() {
    this.gfx?.destroy();
    this.labelText?.destroy();
    this.hpBarBg?.destroy();
    this.hpBarFill?.destroy();
  }
}
