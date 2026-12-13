// Enemy AI: telegraphs visible red attack corridors/zones before enemy execution,
// and resolves telegraphed intents cleanly at the end of the player's turn.

import { ENEMY_TEMPLATES } from './units.js';
import {
  addFloatingText,
  applyDamageToUnit,
  checkOutcome,
  computeKnockbackOutcome,
  getReachableMoveTiles,
  getTile,
  getUnitAt,
  manhattan,
  resolveKnockback,
} from './tactics.js';

function pickTargetHero(state, enemy) {
  const heroes = state.units.filter((u) => u.alive && u.team === 'hero');
  if (heroes.length === 0) return null;
  if (enemy.tauntedBy) {
    const taunter = heroes.find((h) => h.id === enemy.tauntedBy);
    if (taunter) return taunter;
  }
  return heroes
    .slice()
    .sort((a, b) => manhattan(enemy.x, enemy.y, a.x, a.y) - manhattan(enemy.x, enemy.y, b.x, b.y))[0];
}

export function buildEnemyTelegraph(state, enemy) {
  if (!enemy || !enemy.alive) return null;
  const tpl = ENEMY_TEMPLATES[enemy.archetype];
  const target = pickTargetHero(state, enemy);
  if (!target || !tpl) return null;

  if (tpl.intentKind === 'mortar_blast') {
    // 5-tile cross pattern centered on target hero
    const offsets = [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const tiles = offsets
      .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
      .filter((t) => getTile(state.grid, t.x, t.y));
    return {
      name: tpl.intentName,
      kind: tpl.intentKind,
      dmg: tpl.damage,
      push: 0,
      dir: { dx: 0, dy: 0 },
      tiles,
      center: { x: target.x, y: target.y },
    };
  }

  // Directional line or melee strike toward nearest hero
  const diffX = target.x - enemy.x;
  const diffY = target.y - enemy.y;
  const dir =
    Math.abs(diffX) >= Math.abs(diffY)
      ? { dx: Math.sign(diffX) || 1, dy: 0 }
      : { dx: 0, dy: Math.sign(diffY) || 1 };

  enemy.facing = dir;
  const tiles = [];
  for (let s = 1; s <= tpl.range; s++) {
    const tx = enemy.x + dir.dx * s;
    const ty = enemy.y + dir.dy * s;
    const tile = getTile(state.grid, tx, ty);
    if (!tile || tile.feature === 'wall') break;
    tiles.push({ x: tx, y: ty });
  }
  if (tiles.length === 0) return null;

  return {
    name: tpl.intentName,
    kind: tpl.intentKind,
    dmg: tpl.damage,
    push: tpl.push || 0,
    dir,
    tiles,
    center: tiles[tiles.length - 1],
  };
}

export function planAllEnemyTelegraphs(state, allowMove = true) {
  const enemies = state.units.filter((u) => u.alive && u.team === 'enemy');
  for (const enemy of enemies) {
    const target = pickTargetHero(state, enemy);
    if (!target) {
      enemy.intent = null;
      continue;
    }

    if (allowMove) {
      const moves = getReachableMoveTiles(state, enemy);
      moves.push({ x: enemy.x, y: enemy.y, dist: 0 });
      const tpl = ENEMY_TEMPLATES[enemy.archetype];
      const desiredRange = tpl.intentKind === 'mortar_blast' ? 3 : tpl.range;

      // Score positions: prefer matching ideal range, higher elevation, and staying away from water edges
      let bestPos = { x: enemy.x, y: enemy.y, score: -999 };
      for (const m of moves) {
        const d = manhattan(m.x, m.y, target.x, target.y);
        const tile = getTile(state.grid, m.x, m.y);
        const cliffPenalty = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => {
          const nt = getTile(state.grid, m.x + dx, m.y + dy);
          return !nt || nt.type === 'water';
        })
          ? -1.2
          : 0;
        const score = -Math.abs(d - desiredRange) * 2 + (tile ? tile.elev * 0.8 : 0) + cliffPenalty;
        if (score > bestPos.score) {
          bestPos = { x: m.x, y: m.y, score };
        }
      }
      enemy.x = bestPos.x;
      enemy.y = bestPos.y;
    }

    enemy.intent = buildEnemyTelegraph(state, enemy);
  }
}

export function resolveEnemyTurn(state) {
  const enemies = state.units.filter((u) => u.alive && u.team === 'enemy');
  for (const enemy of enemies) {
    if (!enemy.intent) continue;
    const intent = enemy.intent;

    // Re-anchor melee/line strikes from current position if enemy was pushed!
    const activeTiles =
      intent.kind === 'mortar_blast'
        ? intent.tiles
        : (() => {
            const list = [];
            for (let s = 1; s <= intent.tiles.length; s++) {
              const tx = enemy.x + intent.dir.dx * s;
              const ty = enemy.y + intent.dir.dy * s;
              const tile = getTile(state.grid, tx, ty);
              if (!tile || tile.feature === 'wall') break;
              list.push({ x: tx, y: ty });
            }
            return list;
          })();

    if (activeTiles.length > 0) {
      const last = activeTiles[activeTiles.length - 1];
      state.effects.push({
        kind: intent.kind === 'mortar_blast' ? 'mortar' : 'enemy_strike',
        fromX: enemy.x,
        fromY: enemy.y,
        toX: last.x,
        toY: last.y,
        age: 0,
        duration: 0.45,
      });
    }

    for (const pos of activeTiles) {
      const victim = getUnitAt(state, pos.x, pos.y);
      if (victim && victim.team === 'hero') {
        const hitChance = getTile(state.grid, victim.x, victim.y)?.feature === 'olive' ? 85 : 100;
        if (state.rng.next() * 100 > hitChance) {
          addFloatingText(state, victim.x, victim.y, 'DODGED IN OLIVE COVER!', '#a8f9ff');
          continue;
        }
        applyDamageToUnit(state, victim, intent.dmg);
        if (victim.alive && intent.push > 0) {
          const kb = computeKnockbackOutcome(state, victim, intent.dir.dx, intent.dir.dy, 0);
          resolveKnockback(state, victim, kb);
        }
      }
    }
    enemy.tauntedBy = null;
    enemy.intent = null;
  }

  if (!checkOutcome(state)) {
    planAllEnemyTelegraphs(state, true);
  }
}
