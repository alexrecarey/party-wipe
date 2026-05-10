import Character, { TEAM_HERO } from '../Character.js';

// ── Warrior ──────────────────────────────────────────────────────────────────
export class Warrior extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Warrior', classKey: 'warrior', role: 'tank', team: TEAM_HERO,
      maxHp: 320, armor: 0.40, speed: 65, attackRange: 85,
      attackCooldownTicks: 2, critChance: 0.12,
      rx: 42, ry: 24,
    });
    this.baseDamage = 18;
    this.tauntCooldown = 0;
    this.shieldSlamCooldown = 0;
  }

  pickTarget(enemies) {
    // Always try to be in front; target highest-threat enemy on party
    if (!this.target || this.target.isDead()) {
      this.target = this.closestOf(enemies);
    }
  }

  tryAttack(currentTick, allCharacters) {
    if (!this.target || this.target.isDead()) return;

    // Taunt: force enemy attention every 8 ticks
    if (currentTick - this.tauntCooldown >= 8) {
      this.tauntCooldown = currentTick;
      this.target.threat[this.uid] = (this.target.threat[this.uid] || 0) + 200;
      this.scene.combatLog.add(`${this.name} taunts ${this.target.name}!`, 'ability');
      this.scene.spawnFloatingText(this.x, this.y - this.ry - 10, 'TAUNT', '#ffaa00');
    }

    // Shield Slam every 4 ticks (high damage + threat)
    if (currentTick - this.shieldSlamCooldown >= 4 &&
        currentTick - this.lastAttackTick >= 1) {
      this.shieldSlamCooldown = currentTick;
      this.lastAttackTick = currentTick;
      const dmg = Math.round(30 * (1 - this.target.armor) * (0.9 + Math.random() * 0.2));
      this.target.takeDamage(dmg, this);
      this.stats.damageDealt += dmg;
      this.addThreat(this.target, dmg * 3);
      this.scene.combatLog.add(`${this.name} Shield Slams ${this.target.name} for ${dmg}`, 'ability');
      this.scene.spawnFloatingText(this.target.x, this.target.y - this.target.ry, `SLAM ${dmg}`, '#88aaff');
      return;
    }

    super.tryAttack(currentTick, allCharacters);
  }
}

// ── Priest ───────────────────────────────────────────────────────────────────
export class Priest extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Priest', classKey: 'priest', role: 'healer', team: TEAM_HERO,
      maxHp: 160, armor: 0.05, speed: 55, attackRange: 250,
      attackCooldownTicks: 3, critChance: 0.08,
      rx: 34, ry: 20,
    });
    this.baseDamage = 8;
    this.healCooldown = 0;
    this.shieldCooldown = -20;
    this.shieldTarget = null;
    this.shieldAmount = 0;
  }

  pickTarget(enemies, currentTick) {
    if (!this.target || this.target.isDead()) {
      this.target = this.closestOf(enemies);
    }
  }

  tryAttack(currentTick, allCharacters) {
    const allies = allCharacters.filter(c => c.team === this.team && !c.isDead());
    const injured = allies.filter(c => c.hp < c.maxHp);

    // Power Word: Shield on lowest-health ally (very low HP)
    const critical = allies.filter(c => c.hp / c.maxHp < 0.3);
    if (critical.length && currentTick - this.shieldCooldown >= 10) {
      this.shieldCooldown = currentTick;
      const t = this.lowestHpAlly(critical);
      const amt = 40;
      // Store shield on target — damage system checks this
      t._shield = (t._shield || 0) + amt;
      this.scene.combatLog.add(`${this.name} shields ${t.name} (${amt} absorb)`, 'ability');
      this.scene.spawnFloatingText(t.x, t.y - t.ry, 'SHIELD', '#ffff88');
      return;
    }

    // Heal lowest-health ally
    if (injured.length && currentTick - this.healCooldown >= 3) {
      this.healCooldown = currentTick;
      const t = this.lowestHpAlly(injured);
      const amt = Math.round((30 + Math.random() * 20) * (Math.random() < 0.1 ? 2 : 1));
      t.receiveHeal(amt, this);
      return;
    }

    // Light damage wand if nothing to heal
    if (this.target && !this.target.isDead() &&
        currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      this.performAttack(this.target, allCharacters);
    }
  }

  // Override takeDamage to consume shield first
  takeDamage(amount, source) {
    if (this._shield > 0) {
      const absorbed = Math.min(this._shield, amount);
      this._shield -= absorbed;
      amount -= absorbed;
      if (absorbed > 0) {
        this.scene.spawnFloatingText(this.x, this.y - this.ry, `ABSORB ${absorbed}`, '#ffff44');
      }
    }
    if (amount > 0) super.takeDamage(amount, source);
  }
}

// ── Mage ─────────────────────────────────────────────────────────────────────
export class Mage extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Mage', classKey: 'mage', role: 'dps', team: TEAM_HERO,
      maxHp: 140, armor: 0.05, speed: 55, attackRange: 280,
      attackCooldownTicks: 4, critChance: 0.18,
      rx: 34, ry: 20,
    });
    this.baseDamage = 22;
    this.frostNovaCooldown = -20;
    this.fireballCooldown = 0;
  }

  tryAttack(currentTick, allCharacters) {
    if (!this.target || this.target.isDead()) return;

    // Frost Nova: freeze nearest enemy for 3 ticks
    const nearEnemies = allCharacters.filter(c =>
      c.team !== this.team && !c.isDead() && this.distTo(c) < 150);
    if (nearEnemies.length && currentTick - this.frostNovaCooldown >= 12) {
      this.frostNovaCooldown = currentTick;
      for (const e of nearEnemies) {
        e.frozenUntilTick = currentTick + 3;
        e._flash(0x88ccff);
        this.scene.spawnFloatingText(e.x, e.y - e.ry, 'FROZEN', '#88ccff');
      }
      this.scene.combatLog.add(`${this.name} casts Frost Nova! (${nearEnemies.length} frozen)`, 'ability');
      this.lastAttackTick = currentTick;
      return;
    }

    // Fireball with AoE splash
    if (currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      const isCrit = Math.random() < this.critChance;
      let dmg = this.baseDamage * (1 - this.target.armor) * (0.85 + Math.random() * 0.3);
      if (isCrit) dmg *= 2;
      dmg = Math.round(dmg);

      this.target.takeDamage(dmg, this);
      this.stats.damageDealt += dmg;
      this.scene.combatLog.add(
        `${this.name} Fireball hits ${this.target.name} for ${dmg}${isCrit ? ' (CRIT)' : ''}`,
        isCrit ? 'crit' : 'ability'
      );
      this.scene.spawnFloatingText(this.target.x, this.target.y - this.target.ry,
        isCrit ? `🔥 ${dmg}` : `${dmg}`, isCrit ? '#ff6600' : '#ff9944');

      // AoE splash: 40% damage to nearby enemies
      const splash = allCharacters.filter(c =>
        c !== this.target && c.team !== this.team && !c.isDead() &&
        this.distTo(c) < 120);
      for (const s of splash) {
        const splashDmg = Math.round(dmg * 0.4);
        s.takeDamage(splashDmg, this);
        this.stats.damageDealt += splashDmg;
        this.scene.spawnFloatingText(s.x, s.y - s.ry, `${splashDmg}`, '#ff9944');
      }
    }
  }

  doAdvance() {
    // Mage maintains distance — don't charge in
    if (!this.target) { this.vx = 0; this.vy = 0; return; }
    const dist = this.distTo(this.target);
    if (dist <= this.attackRange) {
      this.state = 'combat';
      this.vx = 0; this.vy = 0;
    } else {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      // Move only to edge of range
      const targetDist = this.attackRange * 0.8;
      const moveDist = dist - targetDist;
      this.vx = (dx / len) * this.speed * Math.min(1, moveDist / 50);
      this.vy = (dy / len) * this.speed * Math.min(1, moveDist / 50);
    }
  }
}

// ── Rogue ─────────────────────────────────────────────────────────────────────
export class Rogue extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Rogue', classKey: 'rogue', role: 'dps', team: TEAM_HERO,
      maxHp: 175, armor: 0.15, speed: 80, attackRange: 70,
      attackCooldownTicks: 2, critChance: 0.22,
      rx: 34, ry: 20,
    });
    this.baseDamage = 20;
    this.evasionCooldown = -20;
    this.evasionUntil = -1;
  }

  tryAttack(currentTick, allCharacters) {
    if (!this.target || this.target.isDead()) return;

    // Evasion: dodge buff
    if (currentTick - this.evasionCooldown >= 15 && this.hp / this.maxHp < 0.4) {
      this.evasionCooldown = currentTick;
      this.dodging = true;
      this.evasionUntil = currentTick + 4;
      this.scene.combatLog.add(`${this.name} activates Evasion!`, 'ability');
      this.scene.spawnFloatingText(this.x, this.y - this.ry - 10, 'EVASION', '#ffff44');
    }

    if (this.evasionUntil > 0 && currentTick > this.evasionUntil) {
      this.dodging = false;
      this.evasionUntil = -1;
    }

    if (currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      // Backstab: bonus damage if behind target (heuristic: random 30%)
      const backstab = Math.random() < 0.3;
      const isCrit = Math.random() < this.critChance;
      let dmg = this.baseDamage * (1 - this.target.armor) * (0.85 + Math.random() * 0.3);
      if (backstab) dmg *= 1.5;
      if (isCrit)   dmg *= 2;
      dmg = Math.round(dmg);

      this.target.takeDamage(dmg, this);
      this.stats.damageDealt += dmg;

      const label = backstab ? `BACKSTAB ${dmg}` : isCrit ? `CRIT ${dmg}` : `${dmg}`;
      const color = backstab ? '#aaff44' : isCrit ? '#ff4444' : '#ffffff';
      this.scene.spawnFloatingText(this.target.x, this.target.y - this.target.ry, label, color);
      if (backstab) this.scene.combatLog.add(`${this.name} Backstabs ${this.target.name} for ${dmg}`, 'crit');
      else this.addThreat(this.target, dmg);
    }
  }

  pickTarget(enemies) {
    // Prefer softest target (lowest max HP, not the tank target)
    if (!this.target || this.target.isDead()) {
      const sorted = [...enemies].sort((a, b) => a.maxHp - b.maxHp);
      this.target = sorted[0] || null;
    }
  }
}

// ── Shaman ────────────────────────────────────────────────────────────────────
export class Shaman extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Shaman', classKey: 'shaman', role: 'support', team: TEAM_HERO,
      maxHp: 190, armor: 0.12, speed: 60, attackRange: 220,
      attackCooldownTicks: 5, critChance: 0.14,
      rx: 36, ry: 21,
    });
    this.baseDamage = 16;
    this.chainLightningCooldown = 0;
    this.healWaveCooldown = 0;
  }

  tryAttack(currentTick, allCharacters) {
    if (!this.target || this.target.isDead()) return;
    const allies = allCharacters.filter(c => c.team === this.team && !c.isDead());

    // Healing Wave: off-heal if any ally below 40%
    const injured = allies.filter(c => c.hp / c.maxHp < 0.4);
    if (injured.length && currentTick - this.healWaveCooldown >= 6) {
      this.healWaveCooldown = currentTick;
      const t = this.lowestHpAlly(injured);
      const amt = Math.round(20 + Math.random() * 15);
      t.receiveHeal(amt, this);
      this.scene.combatLog.add(`${this.name} casts Healing Wave on ${t.name} for ${amt}`, 'heal');
      return;
    }

    // Chain Lightning: bounces to 3 targets
    if (currentTick - this.chainLightningCooldown >= 5) {
      this.chainLightningCooldown = currentTick;
      this.lastAttackTick = currentTick;

      const enemies = allCharacters.filter(c => c.team !== this.team && !c.isDead());
      const bounceTargets = [this.target];
      for (const e of enemies) {
        if (e !== this.target && bounceTargets.length < 3) bounceTargets.push(e);
      }

      let dmg = Math.round(18 * (1 - this.target.armor) * (0.9 + Math.random() * 0.2));
      for (let i = 0; i < bounceTargets.length; i++) {
        const bounceDmg = Math.round(dmg * Math.pow(0.6, i));
        bounceTargets[i].takeDamage(bounceDmg, this);
        this.stats.damageDealt += bounceDmg;
        this.scene.spawnFloatingText(
          bounceTargets[i].x, bounceTargets[i].y - bounceTargets[i].ry,
          `⚡${bounceDmg}`, '#88ddff'
        );
      }
      this.scene.combatLog.add(
        `${this.name} Chain Lightning bounces (${bounceTargets.length} targets)`, 'ability'
      );
    }
  }
}
