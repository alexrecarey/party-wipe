# Party Wipe 🏴‍☠️

A World of Warcraft–inspired raid simulator auto-battler. Assemble your party, watch them fight, review the stats.

## MVP: The Orvak Warband

5 heroes (Warrior, Priest, Mage, Rogue, Shaman) vs 14 enemies (Orc Barbarians, Orc Shaman, Orc Priest, Goblin Mounted Raiders, Goblin Archers).

Built with **Phaser 3** — no build step required.

## Running

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Project Structure

```
party-wipe/
├── index.html
├── PLAN.md          ← full game design document
└── src/
    ├── main.js
    ├── scenes/      ← BootScene, BattleScene, ResultScene
    ├── entities/    ← Character base class + all hero/enemy classes
    └── ui/          ← RaidFrames, CombatLog
```

See [PLAN.md](PLAN.md) for full design doc and 4-phase roadmap.
