import Character, { TEAM_ENEMY } from '../Character.js';

// ── Orc Barbarian ─────────────────────────────────────────────────────────────
export class OrcBarbarian extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Orc Barbarian', classKey: 'orc_barbarian', role: 'dps', team: TEAM_ENEMY,
      maxHp: 280, armor: 0.25, speed: 70, attackRange: 80,
      attackCooldownTicks: 2, critChance: 0.12,
      rx: 44, ry: 26,
    });
    this.baseDamage = 20;
    this.berserkActive = false;
  }

  pickTarget(enemies) {
    // Target highest threat (tank first)
    if (!this.target || this.target.isDead()) {
      this.target = this.highestThreatEnemy(enemies);
    } else if (this.target.isDead()) {
      this.target = this.closestOf(enemies);
    }
  }

  tryAttack(currentTick, allCharacters) {
    // Berserker rage below 25% HP
    if (!this.berserkActive && this.hp / this.maxHp < 0.25) {
      this.berserkActive = true;
      this.baseDamage = 30;
      this.attackCooldownTicks = 1;
      this.scene.combatLog.add(`${this.name} enters BERSERK RAGE!`, 'death');
      this.scene.spawnFloatingText(this.x, this.y - this.ry - 10, 'BERSERK!', '#ff2200');
    }
    super.tryAttack(currentTick, allCharacters);
  }
}

// ── Orc Shaman ────────────────────────────────────────────────────────────────
export class OrcShaman extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Orc Shaman', classKey: 'orc_shaman', role: 'support', team: TEAM_ENEMY,
      maxHp: 160, armor: 0.10, speed: 55, attackRange: 240,
      attackCooldownTicks: 4, critChance: 0.10,
      rx: 36, ry: 21,
    });
    this.baseDamage = 12;
    this.bloodlustCooldown = 0;
    this.purgeCooldown = 0;
  }

  pickTarget(enemies) {
    // Stay back; target closest hero
    if (!this.target || this.target.isDead()) {
      this.target = this.closestOf(enemies);
    }
  }

  tryAttack(currentTick, allCharacters) {
    const orcAllies = allCharacters.filter(c => c.team === this.team && !c.isDead() && c !== this);

    // Bloodlust: buff nearby orc ally every 6 ticks
    if (orcAllies.length && currentTick - this.bloodlustCooldown >= 6) {
      this.bloodlustCooldown = currentTick;
      const t = orcAllies.reduce((a, b) => a.hp > b.hp ? a : b); // most healthy ally
      // Implement as temp attack speed boost
      const origCooldown = t.attackCooldownTicks;
      t.attackCooldownTicks = Math.max(1, origCooldown - 1);
      this.scene.combatLog.add(`${this.name} casts Bloodlust on ${t.name}!`, 'ability');
      this.scene.spawnFloatingText(t.x, t.y - t.ry, 'BLOODLUST', '#ff6600');
      // Reset after 8 ticks (approximate via timeout at 500ms/tick)
      setTimeout(() => { if (!t.isDead()) t.attackCooldownTicks = origCooldown; }, 8 * 500);
      return;
    }

    // Purge: remove shield from heroes every 10 ticks
    const heroes = allCharacters.filter(c => c.team !== this.team && !c.isDead() && c._shield > 0);
    if (heroes.length && currentTick - this.purgeCooldown >= 10) {
      this.purgeCooldown = currentTick;
      const t = heroes[0];
      t._shield = 0;
      this.scene.combatLog.add(`${this.name} Purges ${t.name}!`, 'ability');
      this.scene.spawnFloatingText(t.x, t.y - t.ry, 'PURGED!', '#cc44ff');
      return;
    }

    // Regular ranged attack
    if (currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      this.performAttack(this.target, allCharacters);
    }
  }

  // Stay at mid-range, back off if heroes close in
  doAdvance(enemies) {
    if (!this.target) { this.vx = 0; this.vy = 0; return; }
    const dist = this.distTo(this.target);
    const preferredDist = 180;

    if (dist < preferredDist * 0.7) {
      // Too close — retreat
      const dx = this.x - this.target.x;
      const dy = this.y - this.target.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      this.vx = (dx / len) * this.speed;
      this.vy = (dy / len) * this.speed;
    } else if (dist > this.attackRange) {
      // Too far — advance
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      this.vx = (dx / len) * this.speed * 0.6;
      this.vy = (dy / len) * this.speed * 0.6;
    } else {
      this.vx = 0; this.vy = 0;
      this.state = 'combat';
    }
  }
}

// ── Orc Priest ────────────────────────────────────────────────────────────────
export class OrcPriest extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, {
      name: 'Orc Priest', classKey: 'orc_priest', role: 'healer', team: TEAM_ENEMY,
      maxHp: 130, armor: 0.05, speed: 50, attackRange: 280,
      attackCooldownTicks: 3, critChance: 0.08,
      rx: 34, ry: 20,
    });
    this.baseDamage = 8;
    this.healCooldown = 0;
    this.panicMode = false;
  }

  tryAttack(currentTick, allCharacters) {
    const orcAllies = allCharacters.filter(c =>
      c.team === this.team && !c.isDead() && c !== this && c.hp < c.maxHp);

    // Check if barbarians are dead → panic mode
    const barbarians = allCharacters.filter(c =>
      c.team === this.team && c.classKey === 'orc_barbarian');
    if (barbarians.every(b => b.isDead())) {
      this.panicMode = true;
    }

    // Heal most injured ally
    if (orcAllies.length && currentTick - this.healCooldown >= 3) {
      this.healCooldown = currentTick;
      const t = this.lowestHpAlly(orcAllies);
      // Priority: Orc Barbarians first
      const barb = orcAllies.find(c => c.classKey === 'orc_barbarian' && c.hp < c.maxHp);
      const healTarget = barb || t;
      const amt = Math.round(25 + Math.random() * 20);
      healTarget.receiveHeal(amt, this);
      this.scene.combatLog.add(`${this.name} heals ${healTarget.name} for ${amt}`, 'heal');
      return;
    }

    // Panic self-heal
    if (this.panicMode && this.hp < this.maxHp && currentTick - this.healCooldown >= 2) {
      this.healCooldown = currentTick;
      const amt = Math.round(20 + Math.random() * 10);
      this.receiveHeal(amt, this);
      this.scene.spawnFloatingText(this.x, this.y - this.ry, 'PANIC HEAL', '#ffff44');
    }

    // Light attack
    if (this.target && !this.target.isDead() &&
        currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      this.performAttack(this.target, allCharacters);
    }
  }

  doAdvance(enemies) {
    if (!this.target) { this.vx = 0; this.vy = 0; return; }
    const dist = this.distTo(this.target);
    if (dist > this.attackRange * 0.85) {
      // Move to just within range, staying behind allies
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      this.vx = (dx / len) * this.speed * 0.5;
      this.vy = (dy / len) * this.speed * 0.5;
    } else {
      this.vx = 0; this.vy = 0;
      this.state = 'combat';
    }
  }

  // Flee if panicking
  doRetreat() {
    if (this.panicMode && this.target) {
      const dx = this.x - this.target.x;
      const dy = this.y - this.target.y;
      const len = Math.sqrt(dx*dx + dy*dy) || 1;
      this.vx = (dx / len) * this.speed * 1.2;
      this.vy = (dy / len) * this.speed * 0.5;
    }
  }
}

// ── Goblin Mounted ────────────────────────────────────────────────────────────
export class GoblinMounted extends Character {
  constructor(scene, x, y, index) {
    super(scene, x, y, {
      name: `Wolf Raider`, classKey: 'goblin_mounted', role: 'dps', team: TEAM_ENEMY,
      maxHp: 100, armor: 0.10, speed: 110, attackRange: 75,
      attackCooldownTicks: 3, critChance: 0.14,
      rx: 36, ry: 20,
    });
    this.baseDamage = 15;
    this.chargeState = 'charging'; // charging | attacking | retreating
    this.chargeTimer = 0;
    this.retreatX = x;
    this.retreatY = y;
    this.dismounted = false;
  }

  update(delta, currentTick, allCharacters) {
    if (this.isDead()) return;
    this.chargeTimer += delta;
    super.update(delta, currentTick, allCharacters);
  }

  updateState(delta, currentTick, allCharacters) {
    if (this.frozenUntilTick > currentTick) {
      this.vx = 0; this.vy = 0; return;
    }

    const enemies = allCharacters.filter(c => c.team !== this.team && !c.isDead());
    if (enemies.length === 0) { this.vx = 0; this.vy = 0; return; }

    // Dismount at 30% HP
    if (!this.dismounted && this.hp / this.maxHp < 0.3) {
      this.dismounted = true;
      this.speed = 70;
      this.name = `Goblin (Dis)`;
      this.chargeState = 'charging';
      this.scene.combatLog.add(`${this.name} has been dismounted!`, 'hit');
    }

    this.pickTarget(enemies);

    switch (this.chargeState) {
      case 'charging':
        this.doCharge(enemies);
        break;
      case 'attacking':
        this.doChargeAttack(currentTick, allCharacters);
        break;
      case 'retreating':
        this.doChargeRetreat();
        break;
    }
  }

  doCharge(enemies) {
    if (!this.target) { this.target = this.closestOf(enemies); return; }
    const dist = this.distTo(this.target);
    if (dist <= this.attackRange) {
      this.chargeState = 'attacking';
      this.chargeTimer = 0;
      this.vx = 0; this.vy = 0;
    } else {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      this.vx = (dx / len) * this.speed;
      this.vy = (dy / len) * this.speed;
    }
  }

  doChargeAttack(currentTick, allCharacters) {
    this.vx = 0; this.vy = 0;
    if (!this.target || this.target.isDead()) {
      this.chargeState = 'retreating'; return;
    }
    // Attack once then retreat
    if (currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      this.performAttack(this.target, allCharacters);
    }
    // After 1.5 ticks worth of time, retreat
    if (this.chargeTimer > 800 && !this.dismounted) {
      this.chargeState = 'retreating';
      this.chargeTimer = 0;
    }
  }

  doChargeRetreat() {
    const dx = this.retreatX - this.x;
    const dy = this.retreatY - this.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < 20) {
      this.chargeState = 'charging';
      this.chargeTimer = 0;
      this.vx = 0; this.vy = 0;
    } else {
      this.vx = (dx / dist) * this.speed;
      this.vy = (dy / dist) * this.speed;
    }
  }
}

// ── Goblin Archer ─────────────────────────────────────────────────────────────
export class GoblinArcher extends Character {
  constructor(scene, x, y, index) {
    super(scene, x, y, {
      name: `Goblin Archer`, classKey: 'goblin_archer', role: 'dps', team: TEAM_ENEMY,
      maxHp: 75, armor: 0.05, speed: 80, attackRange: 300,
      attackCooldownTicks: 3, critChance: 0.10,
      rx: 30, ry: 18,
    });
    this.baseDamage = 10;
    this.volleyCooldown = 0;
    this.safeDistance = 220;
    this.scatterMode = false;
  }

  pickTarget(enemies) {
    // Target lowest HP hero not being targeted by barbarians
    if (!this.target || this.target.isDead()) {
      const sorted = [...enemies].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
      this.target = sorted[0] || null;
    }
  }

  updateState(delta, currentTick, allCharacters) {
    if (this.frozenUntilTick > currentTick) {
      this.vx = 0; this.vy = 0; return;
    }

    const enemies = allCharacters.filter(c => c.team !== this.team && !c.isDead());
    if (enemies.length === 0) { this.vx = 0; this.vy = 0; return; }

    this.pickTarget(enemies);

    // Scatter if a hero is too close
    const tooClose = enemies.find(c => this.distTo(c) < 150);
    if (tooClose) {
      const dx = this.x - tooClose.x;
      const dy = this.y - tooClose.y;
      const len = Math.sqrt(dx*dx + dy*dy) || 1;
      this.vx = (dx / len) * this.speed * 1.3;
      this.vy = (dy / len) * this.speed * 0.8;
      return;
    }

    // Maintain safe distance
    if (this.target) {
      const dist = this.distTo(this.target);
      if (dist < this.safeDistance) {
        // Back up
        const dx = this.x - this.target.x;
        const dy = this.y - this.target.y;
        const len = Math.sqrt(dx*dx + dy*dy) || 1;
        this.vx = (dx / len) * this.speed * 0.7;
        this.vy = (dy / len) * this.speed * 0.4;
      } else if (dist > this.attackRange) {
        // Reposition closer
        const dx = this.target.x - this.x;
        const dy = this.target.y - this.y;
        const len = Math.sqrt(dx*dx + dy*dy) || 1;
        this.vx = (dx / len) * this.speed * 0.5;
        this.vy = (dy / len) * this.speed * 0.5;
      } else {
        this.vx = 0; this.vy = 0;
        this.tryAttack(currentTick, allCharacters);
      }
    }
  }

  tryAttack(currentTick, allCharacters) {
    if (!this.target || this.target.isDead()) return;

    // Volley: all archers shoot simultaneously (coordinated via tick)
    if (currentTick - this.volleyCooldown >= 8 && currentTick % 8 === 0) {
      this.volleyCooldown = currentTick;
      const dmg = Math.round(this.baseDamage * 1.5 * (1 - this.target.armor));
      this.target.takeDamage(dmg, this);
      this.stats.damageDealt += dmg;
      this.scene.spawnFloatingText(this.target.x, this.target.y - this.target.ry,
        `VOLLEY ${dmg}`, '#aacc44');
      this.scene.combatLog.add(`${this.name} fires Volley at ${this.target.name} for ${dmg}`, 'hit');
      return;
    }

    if (currentTick - this.lastAttackTick >= this.attackCooldownTicks) {
      this.lastAttackTick = currentTick;
      this.performAttack(this.target, allCharacters);
    }
  }
}
