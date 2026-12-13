# Sundial Citadel: Tide & Terrace

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/gonewiththesakura-creator/sakura-sundial-citadel/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/gonewiththesakura-creator/sakura-sundial-citadel/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

An offline, deterministic turn-based isometric tactics game set across a sunlit Aegean archipelago of stepped terracotta terraces and coastal cliffs, built for [make.fun's Best Turn-Based Tactics Game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

## Features
- **3-Elevation Terracotta & Limestone Isometric Arenas**: Stepped elevations (`0`, `1`, `2`), sculpted columns, olive trees, and lethal turquoise coastal cliffs.
- **Rotating Golden Sundial Phase**: Cycles between **Sunlit Zenith** (`+1 Solar DMG` / `+1 Charge`) and **Dusk Shadow** (`-1 incoming DMG` / `+15% Dodge`) every 2 turns.
- **Tactical Knockback & Physics**: Push enemies into stone walls or allies for `+3 WALL CRASH`, or launch them off cliffs into the Aegean Sea for instant `WATER KO!`.
- **3 Distinct Heroes & 3 Telegraphed Enemy Archetypes**:
  - **Gale Lancer** (Vault + Piercing Thrust w/ Knockback)
  - **Terrace Warden** (Bulwark Bash w/ Push + Taunt Aura)
  - **Helio Arcanist** (Solar Lens Beam + Gravity Swap)
  - Opposed by **Obsidian Ram**, **Mortar Automaton**, and **Gale Harrier**, with explicit red telegraphed attack zones and intent arrows before enemy turns.
- **5-Island Aegean Campaign & Squad Armory**: Earn Solar Shards between islands to unlock tactical upgrades across a 5-stage archipelago campaign.
- **100% Offline & Zero External Assets**: Runs cleanly in any desktop browser via static files (`node serve.ts`) with procedural Canvas 2D isometric art and Web Audio SFX.

## Run Locally
```bash
node serve.ts
# Open http://localhost:8080
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
