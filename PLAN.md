# Party Wipe — Game Design & Technical Plan

> **Status:** MVP Planning Document  
> **Last Updated:** 2026-05-10  
> **Author:** Alex Recarey  

---

## 1. Vision

**Party Wipe** is a World of Warcraft–inspired raid simulator where you play the role of a Raid Leader. You assemble a party of five adventurers, configure their gear, skills, talent trees, and attack rotations, then send them into a raid encounter and watch the auto-battler resolve the fight. Iterate, optimize, repeat.

The core loop is:
```
Configure → Deploy → Watch → Review stats & loot → Reconfigure → Repeat
```

Combat is fully automatic (no real-time player input). The fun is in the *preparation*, not the execution.

---

## 2. MVP Scope — The Vertical Slice

The MVP is a single, handcrafted encounter that proves out the full technical and gameplay stack before any customization UI is built.

### 2.1 Hero Party (Left → Right)

| Slot | Class | Role | Color |
|------|-------|------|-------|
| 1 | Warrior | Tank — primary threat magnet, high armor | Blue |
| 2 | Priest | Healer — sustained healing, resurrect placeholder | White/Gold |
| 3 | Mage | Burst DPS + Crowd Control | Purple |
| 4 | Rogue | Single-target DPS, high crit chance | Dark Green |
| 5 | Shaman | Support / Hybrid DPS, totems, off-heals | Orange |

### 2.2 Enemy Encounter (Right → Left)

| Enemy | Count | Behavior |
|-------|-------|----------|
| Orc Barbarian | 2 | Melee bruiser, targets highest threat (Warrior) |
| Orc Shaman | 1 | Ranged support — buffs nearby allies, purges hero buffs |
| Orc Priest | 1 | Healer — prioritizes healing injured Orc Barbarians |
| Goblin Raider (Mounted) | 5 | Hit-and-run cavalry — charge in, attack, retreat out of melee range |
| Goblin Archer | 5 | Ranged — maintain distance, focus lowest-health hero |

**Total enemy count:** 14

---

## 3. Technical Stack

### 3.1 Engine: Phaser 3
- **Why:** Most popular HTML5 2D game engine, battle-tested, massive community, excellent docs, built-in physics, scene management, input, cameras, and asset pipeline.
- **Version:** Phaser 3 (latest stable, loaded via CDN for MVP)
- **Renderer:** Auto (WebGL preferred, Canvas fallback)

### 3.2 Project Structure
```
party-wipe/
├── index.html              # Entry point, loads Phaser from CDN
├── PLAN.md                 # This document
├── README.md               # Setup instructions
├── src/
│   ├── main.js             # Phaser game config, scene registration
│   ├── scenes/
│   │   ├── BootScene.js    # Preload assets, show loading bar
│   │   ├── BattleScene.js  # Core battlefield rendering & game loop
│   │   └── ResultScene.js  # Victory / Wipe screen with stats
│   ├── entities/
│   │   ├── Character.js    # Base class: oval rendering, health, movement, AI state machine
│   │   ├── Hero.js         # Extends Character — hero-specific abilities
│   │   ├── Enemy.js        # Extends Character — enemy-specific AI
│   │   └── classes/
│   │       ├── Warrior.js
│   │       ├── Priest.js
│   │       ├── Mage.js
│   │       ├── Rogue.js
│   │       ├── Shaman.js
│   │       ├── OrcBarbarian.js
│   │       ├── OrcShaman.js
│   │       ├── OrcPriest.js
│   │       ├── GoblinMounted.js
│   │       └── GoblinArcher.js
│   ├── systems/
│   │   ├── CombatSystem.js  # Attack resolution, damage calc, hit detection
│   │   ├── AISystem.js      # Per-faction AI decision trees
│   │   ├── AggroSystem.js   # Threat tracking per target
│   │   └── AbilitySystem.js # Ability definitions, cooldowns, effects
│   └── ui/
│       ├── RaidFrames.js    # WoW-style health bars panel (bottom left)
│       ├── CombatLog.js     # Scrolling event feed (bottom right)
│       └── BattleHUD.js    # Top bar: encounter name, timer, phase
```

### 3.3 No Build Step for MVP
The MVP runs as plain ES modules loaded directly from `index.html`. No Webpack, Vite, or bundler required — just open in a browser or serve with `npx serve .`.

---

## 4. Visual Design

### 4.1 The Oval / Hitbox System

Characters are rendered as **perspective-corrected ellipses** — wider than tall — representing their footprint on the ground plane viewed from a side-on isometric angle. This is intentional: the oval *is* the hitbox, not a decoration.

**Rules:**
- All collision, range checks, and targeting use the **center of the oval**
- Characters cannot overlap — ellipse-ellipse collision detection prevents pass-through
- Ovals are colored by faction/class (heroes = class color, enemies = red-tinted)
- Each oval has:
  - A **name label** above it (small pixel-style font)
  - A **thin health bar** integrated above the label
  - A **status icon** area for CC, buffs, debuffs (future)
- The oval pulses briefly white when hit, red when it crits, green when healed

### 4.2 Class Colors (Hero side)

| Class | Oval Color |
|-------|------------|
| Warrior | `#0070DD` (WoW warrior blue) |
| Priest | `#FFFFFF` with gold rim |
| Mage | `#69CCF0` ice blue / `#9482C9` arcane |
| Rogue | `#FFF569` yellow |
| Shaman | `#0070DE` / `#2459FF` teal-blue |

### 4.3 Enemy Colors

| Enemy | Oval Color |
|-------|------------|
| Orc Barbarian | `#8B2500` dark red |
| Orc Shaman | `#5C3317` brown-purple |
| Orc Priest | `#C0A882` sand |
| Goblin Mounted | `#4A7C59` moss green |
| Goblin Archer | `#6B8E23` olive |

### 4.4 Battlefield Layout

```
┌─────────────────────────────────────────────────────────────┐
│  [TOP BAR: Encounter name + timer]                          │
│                                                             │
│   HERO SIDE          ←→         ENEMY SIDE                 │
│   🔵 🟡 🟣 🟢 🟠       ⬛⬛⬛⬛⬛⬛⬛⬛⬛           │
│   (ovals, 5 heroes)             (ovals, 14 enemies)        │
│                                                             │
├───────────────────────────┬─────────────────────────────────┤
│  RAID FRAMES              │  COMBAT LOG                     │
│  [Hero health bars panel] │  [Scrolling event text feed]   │
└───────────────────────────┴─────────────────────────────────┘
```

**Screen resolution:** 1280×720 (16:9), scales to window.

---

## 5. Combat System

### 5.1 Timing Model

Combat uses a **tick-based system** layered on Phaser's update loop:
- Global combat tick: **every 500ms** (deliberate pace, readable)
- Each character has an **action queue** processed each tick
- Abilities have cooldowns measured in ticks

### 5.2 Damage Formula (MVP)

```
damage = (baseDamage + weaponDamage) × (1 - targetArmor) × critMultiplier
critMultiplier = 1.0 normally, 2.0 on crit (critChance % roll)
```

### 5.3 Aggro / Threat

- Warrior generates **3× threat** from all actions (taunt mechanic)
- Healers generate **0.5× threat** per heal point
- Damage dealers generate **1× threat**
- Enemies target the character with **highest threat** in range (unless AI overrides)

### 5.4 Hero Abilities (MVP)

| Hero | Ability | Effect | Cooldown |
|------|---------|--------|----------|
| Warrior | Shield Slam | High damage + high threat | 4 ticks |
| Warrior | Taunt | Force enemy to target Warrior for 3 ticks | 8 ticks |
| Priest | Heal | Restore HP to lowest-health hero | 3 ticks |
| Priest | Power Word: Shield | Absorb incoming damage | 10 ticks |
| Mage | Fireball | Moderate damage, AoE splash | 4 ticks |
| Mage | Frost Nova | Freeze nearest enemy for 3 ticks (CC) | 12 ticks |
| Rogue | Backstab | High single-target damage, requires flank | 3 ticks |
| Rogue | Evasion | 50% dodge chance for 4 ticks | 15 ticks |
| Shaman | Chain Lightning | Bouncing AoE, moderate damage | 5 ticks |
| Shaman | Healing Wave | Off-heal to lowest-health ally | 6 ticks |

### 5.5 Enemy AI Behavior (Role-Aware)

**Orc Barbarians:**
- Charge toward highest-threat target
- If Warrior is dead, charge nearest hero
- Berserker Rage: 25% HP → +50% damage, ignore armor

**Orc Shaman:**
- Stay at mid-range
- Every 6 ticks: cast Bloodlust on a nearby Orc Barbarian (+30% attack speed, 8 ticks)
- Every 10 ticks: Purge — remove one buff from a random hero
- Falls back if engaged in melee

**Orc Priest:**
- Stay at max range behind Orc Barbarians
- Priority heal target: most injured Orc Barbarian
- If both Orc Barbarians are dead, panic-heals self and retreats

**Goblin Raiders (Mounted):**
- Start at distance, charge in, attack once, retreat to safe range
- Repeat cycle every 4 ticks
- Cannot be frozen by Frost Nova (mounted = mobile)
- If their wolf mount is "killed" (HP < 30%), dismount and fight as melee

**Goblin Archers:**
- Maintain range ≥ 300px from all heroes
- Target: lowest HP hero not currently targeted by a Barbarian
- Volley: every 8 ticks, all archers shoot simultaneously at same target
- Scatter: if a hero closes within 150px, all nearby archers flee

---

## 6. UI Specification

### 6.1 Raid Frames Panel (Bottom Left)
- 5 unit frames, one per hero
- Each frame: class icon placeholder, hero name, HP bar (color = class), current HP / max HP
- Frame flashes red on damage, green on heal
- Dead heroes show greyed-out with "DEAD" overlay

### 6.2 Combat Log (Bottom Right)
- Scrolling text feed, newest events at bottom
- Color-coded:
  - White: normal hits
  - Yellow: crits
  - Green: heals
  - Red: hero takes damage
  - Blue: ability activations
  - Grey: misses/resists
- Max ~15 lines visible, auto-scrolls

### 6.3 Result Screen
After combat ends (all heroes dead = Wipe, all enemies dead = Victory):
- Full-screen overlay with WoW-style aesthetic
- **Victory:** Golden border, fanfare implied text
- **Wipe:** Red/dark border, "YOUR RAID HAS WIPED" text
- Stats panel showing:
  - Total damage dealt (per hero)
  - Total healing done (Priest + Shaman)
  - Total damage taken (per hero)
  - Time elapsed
  - First death (if any)
- "Restart Encounter" button

---

## 7. Development Phases

### Phase 0 — MVP (current)
- [x] Plan document
- [ ] Phaser 3 project scaffold (index.html + main.js)
- [ ] BattleScene with oval rendering
- [ ] Collision / no-passthrough system
- [ ] Basic movement (heroes advance, enemies advance)
- [ ] CombatSystem: melee range detection, damage ticks
- [ ] Hero AI: Warrior tanks, Priest heals, others DPS
- [ ] Enemy AI: role-aware behaviors as specced
- [ ] Raid Frames UI
- [ ] Combat Log UI
- [ ] Result Screen

### Phase 1 — Customization
- Character sheet / loadout screen
- Gear slots: weapon, armor, trinket
- Stat system driven by gear
- Basic talent tree (3-tier, 3-column per class)

### Phase 2 — Raid Loop
- Loot table on victory
- Item persistence (localStorage)
- Multiple encounters / zones
- Difficulty scaling

### Phase 3 — Pixel Art
- Sprite sheets replacing ovals (ovals become invisible hitboxes)
- Animations: idle, attack, cast, death
- Background art for encounter zones
- Particle effects for abilities

### Phase 4 — Player Agency
- Mid-combat commands: focus target, use cooldown, assign healer
- Pause-and-plan mode
- Raid composition editor (swap classes)

---

## 8. Running the Game

```bash
# Clone the repo
git clone https://github.com/alexrecarey/party-wipe.git
cd party-wipe

# Serve locally (any static server works)
npx serve .
# or
python3 -m http.server 8080

# Open browser
open http://localhost:3000
```

No build step required for MVP. All dependencies loaded via CDN.

---

## 9. Key Design Decisions & Rationale

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Engine | Phaser 3 | Most popular, best docs, scene system fits game structure |
| No bundler | Plain ES modules | Faster iteration in MVP, zero config |
| Oval hitboxes | Perspective ellipses | Future-proof: pixel art sits on top, mechanics never change |
| Tick-based combat | 500ms ticks | Deliberate pacing, readable, easier to debug |
| Role-aware AI | Per-class behavior trees | More interesting encounters without complex pathfinding |
| Aggro system | Threat table per enemy | Foundation for all future tank/healer dynamics |
| Collision detection | Ellipse-ellipse separation | Characters can't pass through each other, feels physical |

---

*This document will be updated as development progresses. Phase 0 implementation begins immediately after this commit.*
