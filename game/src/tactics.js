// Core turn-based tactics state machine: battle initialization, reachable BFS,
// ability resolution, knockback physics, and turn progression.

import { ENEMY_TEMPLATES, HERO_TEMPLATES, createUnitFromTemplate } from './units.js';
import { ISLAND_CAMPAIGN, buildGridFromIsland } from './maps.js';
import { createRng } from './rng.js';
import {
  PHASE_DUSK,
  PHASE_SUNLIT,
  computeDamageForecast,
  computeKnockbackOutcome,
  computeMovePath,
  getSundialAngle,
  getSundialPhase,
  getTile,
  getUnitAt,
  inBounds,
  manhattan,
} from './forecast.js';

export {
  PHASE_DUSK,
  PHASE_SUNLIT,
  computeDamageForecast,
  computeDamageForecast as previewAbility,
  computeKnockbackOutcome,
  computeMovePath,
  getSundialAngle,
  getSundialPhase,
  getTile,
  getUnitAt,
  inBounds,
  manhattan,
};

export function createBattleState(islandIndex, seed, upgrades = {}) {
  const island = ISLAND_CAMPAIGN[islandIndex] || ISLAND_CAMPAIGN[0];
  const grid = buildGridFromIsland(island);
  const rng = createRng(seed + islandIndex * 37);

  const units = [];
  island.heroes.forEach((spawn, idx) => {
    const tpl = HERO_TEMPLATES.find((h) => h.id === spawn.tplId) || HERO_TEMPLATES[0];
    units.push(createUnitFromTemplate(tpl, 'hero', `hero_${idx}`, spawn.x, spawn.y, upgrades));
  });

  island.enemies.forEach((spawn, idx) => {
    const tpl = ENEMY_TEMPLATES[spawn.key] || ENEMY_TEMPLATES.ram;
    units.push(createUnitFromTemplate(tpl, 'enemy', `enemy_${idx}`, spawn.x, spawn.y, upgrades));
  });

  const turnOrder = computeTurnOrder(units);
  const firstHero = units.find((u) => u.team === 'hero') || units[0];

  return {
    islandIndex,
    islandName: island.name,
    islandSubtitle: island.subtitle,
    rewardShards: island.rewardShards,
    grid,
    rng,
    upgrades,
    units,
    turnNumber: 1,
    phase: PHASE_SUNLIT,
    solarCharge: 1,
    side: 'player',
    turnOrder,
    activeUnitId: firstHero.id,
    selectedUnitId: firstHero.id,
    selectedAbilityIdx: 0,
    reachableTiles: [],
    targetTiles: [],
    previewMovePath: [],
    hoveredTile: null,
    lastResolution: null,
    floatingTexts: [],
    effects: [],
    combatLog: ['Turn 1: Sunlit Zenith (+1 Solar DMG). Select a hero & strike!'],
    outcome: null,
    stats: {
      waterKos: 0,
      wallCrashes: 0,
      highGroundHits: 0,
      brazierBlasts: 0,
      damageDealt: 0,
      misses: 0,
      initialEnemies: units.filter((u) => u.team === 'enemy').length,
    },
  };
}

export function computeTurnOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => {
      if (a.team !== b.team) return a.team === 'hero' ? -1 : 1;
      return b.speed - a.speed;
    })
    .map((u) => u.id);
}

export function getReachableMoveTiles(state, unit) {
  if (!unit || !unit.alive || unit.moved) return [];
  const { grid } = state;
  const visited = new Map([[`${unit.x},${unit.y}`, 0]]);
  const queue = [{ x: unit.x, y: unit.y, dist: 0 }];
  const result = [];

  while (queue.length > 0) {
    const cur = queue.shift();
    const curTile = getTile(grid, cur.x, cur.y);
    if (cur.dist > 0) result.push({ x: cur.x, y: cur.y, dist: cur.dist });
    if (cur.dist >= unit.move) continue;

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nextTile = getTile(grid, nx, ny);
      if (!nextTile || !nextTile.walkable) continue;
      if (!unit.flying && Math.abs(nextTile.elev - curTile.elev) > 1) continue;
      const occ = getUnitAt(state, nx, ny);
      if (occ && occ.id !== unit.id) continue;
      const key = `${nx},${ny}`;
      const nextDist = cur.dist + 1;
      if (!visited.has(key) || visited.get(key) > nextDist) {
        visited.set(key, nextDist);
        queue.push({ x: nx, y: ny, dist: nextDist });
      }
    }
  }
  return result;
}

export function getAbilityTargetTiles(state, unit, ability) {
  if (!unit || !unit.alive || unit.acted || !ability || ability.currentCd > 0) return [];
  const { grid } = state;
  const tiles = [];

  if (ability.kind === 'aura_taunt') return [{ x: unit.x, y: unit.y }];

  if (ability.kind === 'line_push') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let step = ability.rangeMin; step <= ability.rangeMax; step++) {
        const nx = unit.x + dx * step;
        const ny = unit.y + dy * step;
        const tile = getTile(grid, nx, ny);
        if (!tile || tile.feature === 'wall') break;
        tiles.push({ x: nx, y: ny });
        if (getUnitAt(state, nx, ny) || tile.feature === 'brazier' || tile.feature === 'prism') break;
      }
    }
    return tiles;
  }

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d < ability.rangeMin || d > ability.rangeMax) continue;
      const tile = getTile(grid, x, y);
      if (!tile) continue;
      if (ability.kind === 'leap_push' && (!tile.walkable || getUnitAt(state, x, y))) continue;
      if (ability.kind === 'swap_unit') {
        const occ = getUnitAt(state, x, y);
        if (!occ || occ.id === unit.id) continue;
      }
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function addFloatingText(state, x, y, text, color = '#fff7d6') {
  state.floatingTexts.push({ x, y, text, color, age: 0, duration: 1.5 });
}

export function applyDamageToUnit(state, unit, dmg, reasonTag = null) {
  if (!unit || !unit.alive) return 0;
  let remaining = dmg;
  if (unit.shield > 0) {
    const absorbed = Math.min(unit.shield, remaining);
    unit.shield -= absorbed;
    remaining -= absorbed;
  }
  unit.hp = Math.max(0, unit.hp - remaining);
  unit.flashTimer = 0.28;
  state.stats.damageDealt += dmg;
  if (reasonTag) addFloatingText(state, unit.x, unit.y, reasonTag, '#ffd166');
  addFloatingText(state, unit.x, unit.y, `-${dmg} HP`, unit.team === 'enemy' ? '#ffeb99' : '#ff6b6b');
  if (unit.hp <= 0) {
    unit.alive = false;
    unit.intent = null;
    addFloatingText(state, unit.x, unit.y, 'DEFEATED!', '#ff9f43');
  }
  return dmg;
}

export function executeAbility(state, attacker, abilityIdx, targetX, targetY) {
  const ability = attacker.abilities[abilityIdx];
  if (!ability || attacker.acted || ability.currentCd > 0) return null;

  const preview = computeDamageForecast(state, attacker, ability, targetX, targetY);
  if (!preview) return null;

  attacker.facing = {
    dx: Math.sign(targetX - attacker.x) || attacker.facing.dx,
    dy: Math.sign(targetY - attacker.y) || attacker.facing.dy,
  };
  attacker.acted = true;
  if (ability.cooldown > 0) ability.currentCd = ability.cooldown;
  if (ability.selfShield) attacker.shield += ability.selfShield;

  state.effects.push({
    kind: ability.id,
    fromX: attacker.x,
    fromY: attacker.y,
    toX: targetX,
    toY: targetY,
    age: 0,
    duration: 0.45,
  });

  if (preview.kind === 'leap_push') {
    attacker.x = targetX;
    attacker.y = targetY;
    for (const imp of preview.impacts) {
      applyDamageToUnit(state, imp.unit, imp.dmg, 'VAULT SHOCK!');
      if (imp.unit.alive) resolveKnockback(state, imp.unit, imp.kb);
    }
    state.combatLog.unshift(`${attacker.name} vaulted to (${targetX},${targetY})!`);
  } else if (preview.kind === 'aura_taunt') {
    for (const foe of preview.affected) {
      foe.tauntedBy = attacker.id;
      applyDamageToUnit(state, foe, preview.totalDmg, 'TAUNTED!');
    }
    addFloatingText(state, attacker.x, attacker.y, `+${ability.selfShield} SHIELD`, '#64dfdf');
    state.combatLog.unshift(`${attacker.name} raised Aegis Taunt (+${ability.selfShield} Shield).`);
  } else if (preview.kind === 'swap_unit') {
    const other = preview.targetUnit;
    const [ox, oy] = [other.x, other.y];
    other.x = attacker.x;
    other.y = attacker.y;
    attacker.x = ox;
    attacker.y = oy;
    if (other.team !== attacker.team) applyDamageToUnit(state, other, preview.totalDmg, 'GRAVITY SWAP!');
    else addFloatingText(state, other.x, other.y, 'SWAPPED!', '#72efdd');
    state.combatLog.unshift(`${attacker.name} swapped positions with ${other.name}.`);
  } else if (preview.kind === 'brazier_hit') {
    detonateBrazier(state, targetX, targetY);
  } else if (preview.kind === 'prism_hit') {
    refractPrismBeam(state, attacker, targetX, targetY, Math.sign(targetX - attacker.x), Math.sign(targetY - attacker.y), preview.totalDmg);
  } else {
    const target = preview.targetUnit;
    const roll = state.rng.next() * 100;
    if (roll > preview.hitChance) {
      state.stats.misses += 1;
      const reason = state.phase === PHASE_DUSK ? 'GLANCING MISS — DUSK SHADOW (+15% DODGE) + COVER' : 'GLANCING MISS — OLIVE COVER (-25% HIT)';
      addFloatingText(state, target.x, target.y, reason, '#bde0fe');
      state.combatLog.unshift(`${attacker.name}'s ${ability.name} missed ${target.name} (${reason}).`);
    } else {
      const highTag = preview.modifiers.find((m) => m.startsWith('HIGH GROUND'));
      if (highTag) state.stats.highGroundHits += 1;
      applyDamageToUnit(state, target, preview.baseDmg, highTag || null);
      if (target.alive && preview.kb) resolveKnockback(state, target, preview.kb);
      state.combatLog.unshift(`${attacker.name} hit ${target.name} with ${ability.name}: ${preview.headline}`);
    }
  }

  checkOutcome(state);
  state.lastResolution = {
    title: `${attacker.name} · ${ability.name}`,
    summary: preview.headline,
  };
  return preview;
}

export function detonateBrazier(state, bx, by) {
  const tile = getTile(state.grid, bx, by);
  if (!tile || tile.feature !== 'brazier') return;
  tile.feature = 'scorched';
  tile.walkable = true;
  state.stats.brazierBlasts += 1;
  state.effects.push({ kind: 'brazier', fromX: bx, fromY: by, toX: bx, toY: by, age: 0, duration: 0.65 });
  addFloatingText(state, bx, by, 'OIL BLAST +4!', '#ff8c42');
  for (const u of state.units) {
    if (u.alive && Math.max(Math.abs(u.x - bx), Math.abs(u.y - by)) <= 1) {
      applyDamageToUnit(state, u, 4);
    }
  }
  state.combatLog.unshift(`Olive-Oil Brazier detonated at (${bx},${by}) for 4 AOE Fire DMG!`);
}

export function refractPrismBeam(state, attacker, px, py, inDx, inDy, dmg) {
  addFloatingText(state, px, py, 'PRISM REFRACT!', '#fff3b0');
  const crashBonus = state.upgrades?.crashBonus || 0;

  for (const [dx, dy] of [[-inDy, inDx], [inDy, -inDx]]) {
    let endX = px;
    let endY = py;
    for (let step = 1; step <= 4; step++) {
      const nx = px + dx * step;
      const ny = py + dy * step;
      const tile = getTile(state.grid, nx, ny);
      if (!tile || tile.feature === 'wall') break;
      endX = nx;
      endY = ny;
      if (tile.feature === 'brazier') {
        detonateBrazier(state, nx, ny);
        break;
      }
      const victim = getUnitAt(state, nx, ny);
      if (victim) {
        applyDamageToUnit(state, victim, dmg, 'PRISM BEAM!');
        if (victim.alive) resolveKnockback(state, victim, computeKnockbackOutcome(state, victim, dx, dy, crashBonus));
        break;
      }
    }
    if (endX !== px || endY !== py) {
      state.effects.push({ kind: 'beam', fromX: px, fromY: py, toX: endX, toY: endY, age: 0, duration: 0.55 });
    }
  }
  state.combatLog.unshift(`${attacker.name} refracted Solar Beam through Crystal Prism (${px},${py})!`);
}

export function resolveKnockback(state, unit, kb) {
  if (!kb || !unit.alive) return;
  if (kb.kind === 'water_ko') {
    unit.x = kb.destX;
    unit.y = kb.destY;
    unit.hp = 0;
    unit.alive = false;
    unit.intent = null;
    state.stats.waterKos += 1;
    addFloatingText(state, unit.x, unit.y, 'WATER KO!', '#48cae4');
    state.effects.push({ kind: 'splash', fromX: unit.x, fromY: unit.y, toX: unit.x, toY: unit.y, age: 0, duration: 0.65 });
  } else if (kb.kind === 'brazier_blast') {
    detonateBrazier(state, kb.destX, kb.destY);
  } else if (kb.kind === 'wall_crash') {
    state.stats.wallCrashes += 1;
    applyDamageToUnit(state, unit, kb.crashDmg, kb.label);
  } else if (kb.kind === 'unit_crash') {
    state.stats.wallCrashes += 1;
    applyDamageToUnit(state, unit, kb.crashDmg, kb.label);
    const blocker = state.units.find((u) => u.id === kb.blockerId && u.alive);
    if (blocker) applyDamageToUnit(state, blocker, kb.crashDmg, 'CRASH!');
  } else if (kb.kind === 'slide') {
    const dx = kb.destX - unit.x;
    const dy = kb.destY - unit.y;
    unit.x = kb.destX;
    unit.y = kb.destY;
    if (unit.intent && unit.intent.kind !== 'mortar_blast') {
      unit.intent.tiles = unit.intent.tiles.map((t) => ({ x: t.x + dx, y: t.y + dy })).filter((t) => getTile(state.grid, t.x, t.y));
    }
  }
}

export function moveUnit(state, unit, x, y) {
  if (!unit || !unit.alive || unit.moved) return false;
  unit.facing = { dx: Math.sign(x - unit.x) || unit.facing.dx, dy: Math.sign(y - unit.y) || unit.facing.dy };
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  const tile = getTile(state.grid, x, y);
  if (tile && tile.feature === 'beacon') {
    state.solarCharge = Math.min(3, state.solarCharge + 1);
    addFloatingText(state, x, y, '+1 SOLAR BEACON', '#ffe066');
  }
  return true;
}

export function checkOutcome(state) {
  const heroesAlive = state.units.some((u) => u.alive && u.team === 'hero');
  const enemiesAlive = state.units.some((u) => u.alive && u.team === 'enemy');
  if (!enemiesAlive) state.outcome = 'victory';
  else if (!heroesAlive) state.outcome = 'defeat';
  return state.outcome;
}

export function beginPlayerTurn(state) {
  state.turnNumber += 1;
  state.phase = getSundialPhase(state.turnNumber);
  state.side = 'player';
  if (state.phase === PHASE_SUNLIT) state.solarCharge = Math.min(3, state.solarCharge + 1);
  for (const u of state.units) {
    if (!u.alive) continue;
    u.moved = false;
    u.acted = false;
    if (u.team === 'hero') {
      for (const ab of u.abilities) if (ab.currentCd > 0) ab.currentCd -= 1;
    }
  }
  state.turnOrder = computeTurnOrder(state.units);
  const firstHero = state.units.find((u) => u.alive && u.team === 'hero');
  if (firstHero) {
    state.selectedUnitId = firstHero.id;
    state.activeUnitId = firstHero.id;
  }
}
