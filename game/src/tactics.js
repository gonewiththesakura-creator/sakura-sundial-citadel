// Core turn-based tactics rules: Sundial phases, BFS movement, knockback physics,
// damage/hit-chance previews, combat resolution, and initiative order.

import { ENEMY_TEMPLATES, HERO_TEMPLATES, createUnitFromTemplate } from './units.js';
import { ISLAND_CAMPAIGN, buildGridFromIsland } from './maps.js';
import { createRng } from './rng.js';

export const PHASE_SUNLIT = 'SUNLIT';
export const PHASE_DUSK = 'DUSK';

export function getSundialPhase(turnNumber) {
  // Cycles every 2 turns: Turns 1-2 Sunlit Zenith, 3-4 Dusk Shadow, etc.
  const cycle = Math.floor((turnNumber - 1) / 2) % 2;
  return cycle === 0 ? PHASE_SUNLIT : PHASE_DUSK;
}

export function getSundialAngle(turnNumber) {
  return ((turnNumber - 1) % 4) * (Math.PI / 2) + 0.35;
}

export function inBounds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

export function getTile(grid, x, y) {
  return inBounds(grid, x, y) ? grid.tiles[y][x] : null;
}

export function getUnitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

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
    hoveredTile: null,
    floatingTexts: [],
    effects: [],
    combatLog: [`Turn 1: Sunlit Zenith (+1 Solar DMG). Select a hero & strike!`],
    outcome: null, // null | 'victory' | 'defeat'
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
  const visited = new Map();
  const queue = [{ x: unit.x, y: unit.y, dist: 0 }];
  visited.set(`${unit.x},${unit.y}`, 0);
  const result = [];

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const cur = queue.shift();
    const curTile = getTile(grid, cur.x, cur.y);
    if (cur.dist > 0) result.push({ x: cur.x, y: cur.y, dist: cur.dist });
    if (cur.dist >= unit.move) continue;

    for (const [dx, dy] of dirs) {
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

  if (ability.kind === 'aura_taunt') {
    return [{ x: unit.x, y: unit.y }];
  }

  if (ability.kind === 'line_push') {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      for (let step = ability.rangeMin; step <= ability.rangeMax; step++) {
        const nx = unit.x + dx * step;
        const ny = unit.y + dy * step;
        const tile = getTile(grid, nx, ny);
        if (!tile) break;
        if (tile.feature === 'wall') break;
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
      if (ability.kind === 'leap_push') {
        if (!tile.walkable || getUnitAt(state, x, y)) continue;
      } else if (ability.kind === 'swap_unit') {
        const occ = getUnitAt(state, x, y);
        if (!occ || occ.id === unit.id) continue;
      }
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function computeKnockbackOutcome(state, target, dirX, dirY, crashBonus = 0) {
  const nx = target.x + dirX;
  const ny = target.y + dirY;
  const nextTile = getTile(state.grid, nx, ny);
  if (!nextTile || nextTile.type === 'water') {
    return {
      kind: 'water_ko',
      destX: nx,
      destY: ny,
      crashDmg: 99,
      label: 'WATER KO!',
    };
  }
  if (nextTile.feature === 'brazier') {
    return {
      kind: 'brazier_blast',
      destX: nx,
      destY: ny,
      crashDmg: 4,
      label: 'OIL BLAST +4!',
    };
  }
  if (nextTile.feature === 'wall' || nextTile.feature === 'prism') {
    return {
      kind: 'wall_crash',
      destX: target.x,
      destY: target.y,
      crashDmg: 3 + crashBonus,
      label: `WALL CRASH +${3 + crashBonus}`,
    };
  }
  const blocker = getUnitAt(state, nx, ny);
  if (blocker) {
    return {
      kind: 'unit_crash',
      destX: target.x,
      destY: target.y,
      blockerId: blocker.id,
      crashDmg: 3 + crashBonus,
      label: `COLLISION +${3 + crashBonus}`,
    };
  }
  return {
    kind: 'slide',
    destX: nx,
    destY: ny,
    crashDmg: 0,
    label: 'PUSH 1',
  };
}

export function previewAbility(state, attacker, ability, targetX, targetY) {
  if (!attacker || !ability) return null;
  const attackerTile = getTile(state.grid, attacker.x, attacker.y);
  const targetTile = getTile(state.grid, targetX, targetY);
  if (!attackerTile || !targetTile) return null;

  const phase = getSundialPhase(state.turnNumber);
  const crashBonus = state.upgrades?.crashBonus || 0;
  const sunlitExtra = state.upgrades?.sunlitBonus || 0;

  if (ability.kind === 'leap_push') {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const impacts = [];
    for (const [dx, dy] of dirs) {
      const u = getUnitAt(state, targetX + dx, targetY + dy);
      if (u && u.team !== attacker.team) {
        const kb = computeKnockbackOutcome(state, u, dx, dy, crashBonus);
        impacts.push({ unit: u, dmg: ability.damage, kb });
      }
    }
    return {
      kind: 'leap_push',
      targetX,
      targetY,
      hitChance: 100,
      totalDmg: ability.damage,
      impacts,
      modifiers: impacts.some((i) => i.kb.kind === 'water_ko')
        ? ['LEAP + WATER KO!']
        : ['AEGEAN LEAP', `${impacts.length} TARGETS`],
      headline: impacts.some((i) => i.kb.kind === 'water_ko')
        ? 'LEAP -> WATER KO!'
        : `LEAP · ${ability.damage} AOE DMG`,
    };
  }

  if (ability.kind === 'aura_taunt') {
    const nearby = state.units.filter(
      (u) => u.alive && u.team !== attacker.team && manhattan(attacker.x, attacker.y, u.x, u.y) <= ability.radius
    );
    return {
      kind: 'aura_taunt',
      targetX: attacker.x,
      targetY: attacker.y,
      hitChance: 100,
      totalDmg: ability.damage,
      affected: nearby,
      modifiers: [`+${ability.selfShield} SHIELD`, `TAUNT ${nearby.length} FOES`],
      headline: `SHIELD +${ability.selfShield} · TAUNT`,
    };
  }

  const targetUnit = getUnitAt(state, targetX, targetY);
  if (!targetUnit) {
    if (targetTile.feature === 'brazier' && (ability.kind === 'melee_push' || ability.kind === 'line_push')) {
      const blastUnits = state.units.filter(
        (u) => u.alive && Math.max(Math.abs(u.x - targetX), Math.abs(u.y - targetY)) <= 1
      );
      return {
        kind: 'brazier_hit',
        targetX,
        targetY,
        hitChance: 100,
        totalDmg: 4,
        affected: blastUnits,
        modifiers: ['3x3 OLIVE-OIL BLAST', `${blastUnits.length} IN RANGE`],
        headline: 'IGNITE BRAZIER · +4 AOE!',
      };
    }
    if (targetTile.feature === 'prism' && ability.kind === 'line_push') {
      const bonus = phase === PHASE_SUNLIT ? (ability.solarBonus || 1) + sunlitExtra : 0;
      return {
        kind: 'prism_hit',
        targetX,
        targetY,
        hitChance: 100,
        totalDmg: ability.damage + bonus,
        modifiers: ['ORTHOGONAL SPLIT', '2 SOLAR RAYS + PUSH'],
        headline: `PRISM REFRACT · ${ability.damage + bonus} DMG`,
      };
    }
    return null;
  }

  if (ability.kind === 'swap_unit') {
    const isEnemy = targetUnit.team !== attacker.team;
    return {
      kind: 'swap_unit',
      targetX,
      targetY,
      targetUnit,
      hitChance: 100,
      totalDmg: isEnemy ? ability.damage : 0,
      modifiers: isEnemy ? ['GRAVITY SWAP', `${ability.damage} DMG`] : ['ALLY RESCUE SWAP'],
      headline: isEnemy ? `SWAP · ${ability.damage} DMG` : 'SWAP POSITION',
    };
  }

  // Standard targeted damage + knockback (melee_push / line_push)
  let dmg = ability.damage;
  const modifiers = [];

  if (attackerTile.elev > targetTile.elev) {
    dmg += 2;
    modifiers.push('HIGH GROUND +2');
  }
  if (phase === PHASE_SUNLIT && (ability.solarBonus || attacker.archetype === 'arcanist')) {
    const bonus = (ability.solarBonus || 1) + sunlitExtra;
    dmg += bonus;
    modifiers.push(`SUNLIT +${bonus}`);
  } else if (phase === PHASE_SUNLIT) {
    dmg += 1;
    modifiers.push('SUNLIT +1');
  }

  let hitChance = 100;
  if (targetTile.feature === 'olive') {
    hitChance -= 15;
    modifiers.push('OLIVE COVER -15% HIT');
  }
  if (phase === PHASE_DUSK && targetTile.elev <= 1) {
    hitChance -= 10;
    dmg = Math.max(1, dmg - 1);
    modifiers.push('DUSK SHADOW -1 DMG');
  }
  hitChance = Math.max(55, Math.min(100, hitChance));

  const dx = Math.sign(targetX - attacker.x);
  const dy = Math.sign(targetY - attacker.y);
  const kb = ability.push ? computeKnockbackOutcome(state, targetUnit, dx, dy, crashBonus) : null;
  if (kb && kb.kind === 'water_ko') {
    modifiers.push('PUSH -> WATER KO!');
  } else if (kb && kb.crashDmg > 0) {
    modifiers.push(kb.label);
  } else if (kb) {
    modifiers.push('PUSH 1');
  }

  const totalWithCrash = dmg + (kb && kb.kind !== 'water_ko' ? kb.crashDmg : 0);
  const headline =
    kb && kb.kind === 'water_ko'
      ? `${dmg} DMG + WATER KO!`
      : kb && kb.crashDmg > 0
      ? `${dmg}+${kb.crashDmg} DMG (${kb.kind === 'wall_crash' ? 'WALL' : 'CRASH'})`
      : `${hitChance}% · ${totalWithCrash} DMG`;

  return {
    kind: ability.kind,
    targetX,
    targetY,
    targetUnit,
    hitChance,
    baseDmg: dmg,
    totalDmg: totalWithCrash,
    kb,
    modifiers,
    headline,
  };
}

export function addFloatingText(state, x, y, text, color = '#fff7d6') {
  state.floatingTexts.push({
    x,
    y,
    text,
    color,
    age: 0,
    duration: 1.5,
  });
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
  if (reasonTag) {
    addFloatingText(state, unit.x, unit.y, reasonTag, '#ffd166');
  }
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

  const preview = previewAbility(state, attacker, ability, targetX, targetY);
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
    const ox = other.x;
    const oy = other.y;
    other.x = attacker.x;
    other.y = attacker.y;
    attacker.x = ox;
    attacker.y = oy;
    if (other.team !== attacker.team) {
      applyDamageToUnit(state, other, preview.totalDmg, 'GRAVITY SWAP!');
    } else if (preview.kind === 'brazier_hit') {
    detonateBrazier(state, targetX, targetY);
  } else if (preview.kind === 'prism_hit') {
    const dx = Math.sign(targetX - attacker.x);
    const dy = Math.sign(targetY - attacker.y);
    refractPrismBeam(state, attacker, targetX, targetY, dx, dy, preview.totalDmg);
  } else {
      addFloatingText(state, other.x, other.y, 'SWAPPED!', '#72efdd');
    }
    state.combatLog.unshift(`${attacker.name} swapped positions with ${other.name}.`);
  } else if (preview.kind === 'brazier_hit') {
    detonateBrazier(state, targetX, targetY);
  } else if (preview.kind === 'prism_hit') {
    const dx = Math.sign(targetX - attacker.x);
    const dy = Math.sign(targetY - attacker.y);
    refractPrismBeam(state, attacker, targetX, targetY, dx, dy, preview.totalDmg);
  } else {
    const target = preview.targetUnit;
    const roll = state.rng.next() * 100;
    if (roll > preview.hitChance) {
      state.stats.misses += 1;
      addFloatingText(state, target.x, target.y, 'GLANCING MISS (SHADOW COVER)', '#bde0fe');
      state.combatLog.unshift(`${attacker.name}'s ${ability.name} glanced off ${target.name} in shadow cover!`);
    } else if (preview.kind === 'brazier_hit') {
    detonateBrazier(state, targetX, targetY);
  } else if (preview.kind === 'prism_hit') {
    const dx = Math.sign(targetX - attacker.x);
    const dy = Math.sign(targetY - attacker.y);
    refractPrismBeam(state, attacker, targetX, targetY, dx, dy, preview.totalDmg);
  } else {
      const highTag = preview.modifiers.find((m) => m.startsWith('HIGH GROUND'));
      if (highTag) state.stats.highGroundHits += 1;
      applyDamageToUnit(state, target, preview.baseDmg, highTag || null);
      if (target.alive && preview.kb) {
        resolveKnockback(state, target, preview.kb);
      }
      state.combatLog.unshift(`${attacker.name} hit ${target.name} with ${ability.name}: ${preview.headline}`);
    }
  }

  checkOutcome(state);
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
    if (!u.alive) continue;
    if (Math.max(Math.abs(u.x - bx), Math.abs(u.y - by)) <= 1) {
      applyDamageToUnit(state, u, 4);
    }
  }
  state.combatLog.unshift(`Olive-Oil Brazier detonated at (${bx},${by}) for 4 AOE Fire DMG!`);
}

export function refractPrismBeam(state, attacker, px, py, inDx, inDy, dmg) {
  const branches = [
    [-inDy, inDx],
    [inDy, -inDx],
  ];
  addFloatingText(state, px, py, 'PRISM REFRACT!', '#fff3b0');
  const crashBonus = state.upgrades?.crashBonus || 0;

  for (const [dx, dy] of branches) {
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
        if (victim.alive) {
          const kb = computeKnockbackOutcome(state, victim, dx, dy, crashBonus);
          resolveKnockback(state, victim, kb);
        }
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
      unit.intent.tiles = unit.intent.tiles
        .map((t) => ({ x: t.x + dx, y: t.y + dy }))
        .filter((t) => getTile(state.grid, t.x, t.y));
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
  if (state.phase === PHASE_SUNLIT) {
    state.solarCharge = Math.min(3, state.solarCharge + 1);
  }
  for (const u of state.units) {
    if (!u.alive) continue;
    u.moved = false;
    u.acted = false;
    if (u.team === 'hero') {
      for (const ab of u.abilities) {
        if (ab.currentCd > 0) ab.currentCd -= 1;
      }
    }
  }
  state.turnOrder = computeTurnOrder(state.units);
  const firstHero = state.units.find((u) => u.alive && u.team === 'hero');
  if (firstHero) {
    state.selectedUnitId = firstHero.id;
    state.activeUnitId = firstHero.id;
  }
}
