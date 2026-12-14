// Pure tactical forecasting: shortest-path movement trails, knockback outcomes,
// and exact damage / hit-chance math displayed before committing an action.

export const PHASE_SUNLIT = 'SUNLIT';
export const PHASE_DUSK = 'DUSK';

export function getSundialPhase(turnNumber) {
  return Math.floor((turnNumber - 1) / 2) % 2 === 0 ? PHASE_SUNLIT : PHASE_DUSK;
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

/**
 * Reconstruct a valid stepped movement path on walkable tiles up to unit.move
 * so the renderer can draw a clear dotted movement trail into attack range.
 */
export function computeMovePath(state, unit, destX, destY) {
  if (!unit || (unit.x === destX && unit.y === destY)) return [];
  const { grid } = state;
  const startKey = `${unit.x},${unit.y}`;
  const destKey = `${destX},${destY}`;
  const parent = new Map();
  const dist = new Map([[startKey, 0]]);
  const queue = [{ x: unit.x, y: unit.y }];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  while (queue.length > 0) {
    const cur = queue.shift();
    const curKey = `${cur.x},${cur.y}`;
    if (curKey === destKey) break;
    const curDist = dist.get(curKey);
    if (curDist >= unit.move) continue;
    const curTile = getTile(grid, cur.x, cur.y);

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nt = getTile(grid, nx, ny);
      if (!nt || !nt.walkable) continue;
      if (!unit.flying && curTile && Math.abs(nt.elev - curTile.elev) > 1) continue;
      const occ = getUnitAt(state, nx, ny);
      if (occ && occ.id !== unit.id && `${nx},${ny}` !== destKey) continue;
      const nKey = `${nx},${ny}`;
      if (!dist.has(nKey)) {
        dist.set(nKey, curDist + 1);
        parent.set(nKey, curKey);
        queue.push({ x: nx, y: ny });
      }
    }
  }

  if (!parent.has(destKey)) return [];
  const path = [];
  let cursor = destKey;
  while (cursor) {
    const [px, py] = cursor.split(',').map(Number);
    path.unshift({ x: px, y: py });
    cursor = parent.get(cursor);
  }
  return path;
}

export function computeKnockbackOutcome(state, target, dirX, dirY, crashBonus = 0) {
  const nx = target.x + dirX;
  const ny = target.y + dirY;
  const nextTile = getTile(state.grid, nx, ny);
  if (!nextTile || nextTile.type === 'water') {
    return { kind: 'water_ko', destX: nx, destY: ny, crashDmg: 99, label: 'WATER KO!' };
  }
  if (nextTile.feature === 'brazier') {
    return { kind: 'brazier_blast', destX: nx, destY: ny, crashDmg: 4, label: 'OIL BLAST +4!' };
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
  return { kind: 'slide', destX: nx, destY: ny, crashDmg: 0, label: 'PUSH 1' };
}

export function computeDamageForecast(state, attacker, ability, targetX, targetY) {
  if (!attacker || !ability) return null;
  const attackerTile = getTile(state.grid, attacker.x, attacker.y);
  const targetTile = getTile(state.grid, targetX, targetY);
  if (!attackerTile || !targetTile) return null;

  const phase = getSundialPhase(state.turnNumber);
  const crashBonus = state.upgrades?.crashBonus || 0;
  const sunlitExtra = state.upgrades?.sunlitBonus || 0;

  if (ability.kind === 'leap_push') {
    const impacts = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = getUnitAt(state, targetX + dx, targetY + dy);
      if (u && u.team !== attacker.team) {
        impacts.push({ unit: u, dmg: ability.damage, kb: computeKnockbackOutcome(state, u, dx, dy, crashBonus) });
      }
    }
    const waterKo = impacts.some((i) => i.kb.kind === 'water_ko');
    return {
      kind: 'leap_push',
      abilityName: ability.name,
      targetX,
      targetY,
      hitChance: 100,
      baseDmg: ability.damage,
      totalDmg: ability.damage,
      impacts,
      modifiers: waterKo ? ['LEAP SHOCK', 'WATER KO!'] : ['AEGEAN LEAP', `${impacts.length} TARGETS`],
      formula: `Base ${ability.damage} AOE · ${impacts.length} Targets`,
      headline: waterKo ? 'LEAP -> WATER KO!' : `LEAP · ${ability.damage} AOE DMG`,
    };
  }

  if (ability.kind === 'aura_taunt') {
    const nearby = state.units.filter(
      (u) => u.alive && u.team !== attacker.team && manhattan(attacker.x, attacker.y, u.x, u.y) <= ability.radius
    );
    return {
      kind: 'aura_taunt',
      abilityName: ability.name,
      targetX: attacker.x,
      targetY: attacker.y,
      hitChance: 100,
      baseDmg: ability.damage,
      totalDmg: ability.damage,
      affected: nearby,
      modifiers: [`+${ability.selfShield} SHIELD`, `TAUNT ${nearby.length} FOES`],
      formula: `+${ability.selfShield} Shield · ${ability.damage} Pulse`,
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
        abilityName: ability.name,
        targetX,
        targetY,
        hitChance: 100,
        baseDmg: 4,
        totalDmg: 4,
        affected: blastUnits,
        modifiers: ['3x3 OIL BLAST', `${blastUnits.length} IN RANGE`],
        formula: `Ignite Brazier -> +4 Fire 3x3`,
        headline: 'IGNITE BRAZIER · +4 AOE!',
      };
    }
    if (targetTile.feature === 'prism' && ability.kind === 'line_push') {
      const bonus = phase === PHASE_SUNLIT ? (ability.solarBonus || 1) + sunlitExtra : 0;
      return {
        kind: 'prism_hit',
        abilityName: ability.name,
        targetX,
        targetY,
        hitChance: 100,
        baseDmg: ability.damage + bonus,
        totalDmg: ability.damage + bonus,
        modifiers: ['ORTHOGONAL SPLIT', '2 SOLAR RAYS + PUSH'],
        formula: `Base ${ability.damage}${bonus ? ` + Sunlit +${bonus}` : ''} · 2 Rays`,
        headline: `PRISM REFRACT · ${ability.damage + bonus} DMG`,
      };
    }
    return null;
  }

  if (ability.kind === 'swap_unit') {
    const isEnemy = targetUnit.team !== attacker.team;
    return {
      kind: 'swap_unit',
      abilityName: ability.name,
      targetX,
      targetY,
      targetUnit,
      hitChance: 100,
      baseDmg: isEnemy ? ability.damage : 0,
      totalDmg: isEnemy ? ability.damage : 0,
      modifiers: isEnemy ? ['GRAVITY SWAP', `${ability.damage} DMG`] : ['ALLY RESCUE SWAP'],
      formula: isEnemy ? `Swap Positions · ${ability.damage} DMG` : 'Swap Ally Position',
      headline: isEnemy ? `SWAP · ${ability.damage} DMG` : 'SWAP POSITION',
    };
  }

  let dmg = ability.damage;
  const parts = [`Base ${ability.damage}`];
  const modifiers = [];

  if (attackerTile.elev > targetTile.elev) {
    dmg += 2;
    parts.push('High +2');
    modifiers.push('HIGH GROUND +2');
  }
  if (phase === PHASE_SUNLIT && (ability.solarBonus || attacker.archetype === 'arcanist')) {
    const bonus = (ability.solarBonus || 1) + sunlitExtra;
    dmg += bonus;
    parts.push(`Sunlit +${bonus}`);
    modifiers.push(`SUNLIT +${bonus}`);
  } else if (phase === PHASE_SUNLIT) {
    dmg += 1;
    parts.push('Sunlit +1');
    modifiers.push('SUNLIT +1');
  }

  let hitChance = 100;
  if (targetTile.feature === 'olive') {
    hitChance -= 25;
    modifiers.push('OLIVE COVER -25% HIT');
  }
  if (phase === PHASE_DUSK && targetTile.elev <= 1) {
    hitChance -= 15;
    dmg = Math.max(1, dmg - 1);
    parts.push('Dusk -1');
    modifiers.push('DUSK SHADOW +15% DODGE');
  }
  hitChance = Math.max(55, Math.min(100, hitChance));

  const dx = Math.sign(targetX - attacker.x);
  const dy = Math.sign(targetY - attacker.y);
  const kb = ability.push ? computeKnockbackOutcome(state, targetUnit, dx, dy, crashBonus) : null;
  if (kb && kb.kind === 'water_ko') {
    modifiers.push('PUSH -> WATER KO!');
  } else if (kb && kb.crashDmg > 0) {
    parts.push(`${kb.kind === 'brazier_blast' ? 'Oil' : 'Crash'} +${kb.crashDmg}`);
    modifiers.push(kb.label);
  } else if (kb) {
    modifiers.push('PUSH 1');
  }

  const totalWithCrash = dmg + (kb && kb.kind !== 'water_ko' ? kb.crashDmg : 0);
  const formula = `${parts.join(' + ')} = ${totalWithCrash} DMG · ${hitChance}% HIT${kb?.kind === 'water_ko' ? ' -> WATER KO!' : ''}`;
  const headline =
    kb && kb.kind === 'water_ko'
      ? `${dmg} DMG + WATER KO!`
      : kb && kb.crashDmg > 0
      ? `${dmg}+${kb.crashDmg} DMG (${kb.kind === 'wall_crash' ? 'WALL' : kb.kind === 'brazier_blast' ? 'OIL' : 'CRASH'})`
      : `${hitChance}% · ${totalWithCrash} DMG`;

  return {
    kind: ability.kind,
    abilityName: ability.name,
    targetX,
    targetY,
    targetUnit,
    hitChance,
    baseDmg: dmg,
    totalDmg: totalWithCrash,
    kb,
    modifiers,
    formula,
    headline,
  };
}
