// DOM HUD controller: Turn Order with class badges, Attack Forecast card,
// Mission Reconnaissance preview, and Squad Armory loadout with portrait deltas.

import { ARMORY_UPGRADES, ENEMY_TEMPLATES, HERO_TEMPLATES } from './units.js';
import { ISLAND_CAMPAIGN } from './maps.js';
import { PHASE_SUNLIT, computeDamageForecast, getSundialAngle } from './forecast.js';

const ROLE_TAGS = {
  lancer: 'Lancer',
  warden: 'Warden',
  arcanist: 'Arcanist',
  ram: 'Ram',
  mortar: 'Mortar',
  harrier: 'Harrier',
};

const PORTRAIT_SVGS = {
  lancer: '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="19" r="9" fill="#2ec4d6"/><path d="M12 11 Q18 3 25 12" fill="#f4b942"/><path d="M9 30 L28 6" stroke="#ffe082" stroke-width="2.5"/></svg>',
  warden: '<svg viewBox="0 0 36 36" width="32" height="32"><rect x="10" y="10" width="16" height="18" rx="4" fill="#e07a3f"/><circle cx="23" cy="21" r="8" fill="#c85a32" stroke="#ffd166" stroke-width="2"/><circle cx="23" cy="21" r="2.5" fill="#ffd166"/></svg>',
  arcanist: '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="16" r="10" fill="none" stroke="#ffd166" stroke-width="2"/><polygon points="18,12 26,30 10,30" fill="#f5b82e"/><polygon points="8,7 11,12 8,17 5,12" fill="#4ae3e8"/></svg>',
};

export function createUI(callbacks) {
  const el = {
    battleHud: document.getElementById('battle-hud'),
    campaignPanel: document.getElementById('campaign-panel'),
    armoryPanel: document.getElementById('armory-panel'),
    turnBadge: document.getElementById('turn-badge'),
    islandBadge: document.getElementById('island-badge'),
    objectiveBadge: document.getElementById('objective-badge'),
    sundialNeedle: document.getElementById('sundial-needle'),
    phaseLabel: document.getElementById('phase-label'),
    phaseBonus: document.getElementById('phase-bonus'),
    turnOrderList: document.getElementById('turn-order-list'),
    shardsCount: document.getElementById('shards-count'),
    heroTitle: document.getElementById('hero-title'),
    heroStats: document.getElementById('hero-stats'),
    abilityButtons: document.getElementById('ability-buttons'),
    forecastLabel: document.getElementById('forecast-label'),
    forecastHeadline: document.getElementById('forecast-headline'),
    forecastFormula: document.getElementById('forecast-formula'),
    statusLine: document.getElementById('status-line'),
    endTurnBtn: document.getElementById('end-turn-btn'),
    muteBtn: document.getElementById('mute-btn'),
    mapBtn: document.getElementById('map-btn'),
    campaignTitle: document.getElementById('campaign-island-title'),
    campaignLore: document.getElementById('campaign-island-lore'),
    campaignReadiness: document.getElementById('campaign-readiness'),
    mpTitle: document.getElementById('mp-title'),
    mpTerrain: document.getElementById('mp-terrain'),
    mpHazards: document.getElementById('mp-hazards'),
    mpEnemies: document.getElementById('mp-enemies'),
    mpReward: document.getElementById('mp-reward'),
    campaignDeployBtn: document.getElementById('campaign-deploy-btn'),
    campaignArmoryBtn: document.getElementById('campaign-armory-btn'),
    armoryShards: document.getElementById('armory-shards'),
    armoryStats: document.getElementById('armory-stats'),
    armorySquadRow: document.getElementById('armory-squad-row'),
    armoryGrid: document.getElementById('armory-grid'),
    armoryNextBtn: document.getElementById('armory-next-btn'),
    armoryMapBtn: document.getElementById('armory-map-btn'),
  };

  el.endTurnBtn.addEventListener('click', () => callbacks.onEndTurn());
  el.muteBtn.addEventListener('click', () => callbacks.onToggleMute());
  el.mapBtn.addEventListener('click', () => callbacks.onOpenCampaign());
  el.campaignDeployBtn.addEventListener('click', () => callbacks.onDeployIsland());
  el.campaignArmoryBtn.addEventListener('click', () => callbacks.onOpenArmory());
  el.armoryNextBtn.addEventListener('click', () => callbacks.onDeployNext());
  el.armoryMapBtn.addEventListener('click', () => callbacks.onOpenCampaign());

  function setScreen(screen) {
    el.battleHud.classList.toggle('hidden', screen !== 'battle');
    el.campaignPanel.classList.toggle('hidden', screen !== 'campaign');
    el.armoryPanel.classList.toggle('hidden', screen !== 'armory');
  }

  function renderBattleHud(state, totalShards, muted) {
    const isSunlit = state.phase === PHASE_SUNLIT;
    const totalEnemies = state.stats.initialEnemies || state.units.filter((u) => u.team === 'enemy').length;
    const aliveEnemies = state.units.filter((u) => u.alive && u.team === 'enemy').length;
    const defeatedEnemies = Math.max(0, totalEnemies - aliveEnemies);

    el.turnBadge.textContent = `TURN ${state.turnNumber}`;
    el.islandBadge.textContent = `${state.islandName}`;
    el.objectiveBadge.textContent = `DEFEAT FOES ${defeatedEnemies}/${totalEnemies}`;
    el.phaseLabel.textContent = isSunlit ? 'SUNLIT ZENITH' : 'DUSK SHADOW';
    el.phaseLabel.className = isSunlit ? 'phase-tag sunlit' : 'phase-tag dusk';
    el.phaseBonus.textContent = isSunlit ? '+1 Solar DMG · +1 Charge' : '-1 Incoming DMG · +15% Dodge';
    el.shardsCount.textContent = `${totalShards}`;
    el.muteBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
    el.sundialNeedle.style.transform = `rotate(${Math.round((getSundialAngle(state.turnNumber) * 180) / Math.PI)}deg)`;

    el.turnOrderList.innerHTML = '';
    for (const id of state.turnOrder) {
      const unit = state.units.find((u) => u.id === id && u.alive);
      if (!unit) continue;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `turn-chip ${unit.team}${unit.id === state.selectedUnitId ? ' selected' : ''}`;
      if (unit.team === 'hero' && unit.moved && unit.acted) chip.classList.add('done');

      const hpPct = Math.round((unit.hp / unit.maxHp) * 100);
      const role = ROLE_TAGS[unit.archetype] || '';
      const pips = `${unit.shield > 0 ? '<span class="chip-pip shield" title="Shield"></span>' : ''}${unit.team === 'hero' && !unit.acted ? '<span class="chip-pip charge" title="Action Ready"></span>' : ''}`;
      chip.innerHTML = `
        <span class="chip-top"><span class="chip-name">${unit.name}</span><span class="chip-role">${role}</span>${pips}</span>
        <span class="chip-hp-bar"><span style="width:${hpPct}%"></span></span>
      `;
      if (unit.team === 'hero') {
        chip.addEventListener('click', () => callbacks.onSelectHero(unit.id));
      }
      el.turnOrderList.appendChild(chip);
    }

    const hero = state.units.find((u) => u.id === state.selectedUnitId && u.alive);
    if (hero && hero.team === 'hero') {
      el.heroTitle.textContent = `${hero.name} · ${hero.title}`;
      el.heroStats.textContent = `HP ${hero.hp}/${hero.maxHp} · Shield ${hero.shield} · Move ${hero.moved ? 0 : hero.move}`;
      el.abilityButtons.innerHTML = '';
      hero.abilities.forEach((ab, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const active = idx === state.selectedAbilityIdx && !hero.acted && ab.currentCd === 0;
        btn.className = `ability-btn${active ? ' active' : ''}`;
        btn.disabled = hero.acted || ab.currentCd > 0;
        const cdText = ab.currentCd > 0 ? `CD ${ab.currentCd}` : hero.acted ? 'USED' : `[${ab.key}]`;
        btn.innerHTML = `<div class="ab-head"><strong>${ab.name}</strong><span class="ab-key">${cdText}</span></div><div class="ab-desc">${ab.desc}</div>`;
        btn.addEventListener('click', () => callbacks.onSelectAbility(idx));
        el.abilityButtons.appendChild(btn);
      });

      // Live Attack Forecast Breakdown Card OR Combat Resolution Summary
      const ab = hero.abilities[state.selectedAbilityIdx];
      const hovered = state.hoveredTile;
      const isTarget = hovered && state.targetTiles.some((t) => t.x === hovered.x && t.y === hovered.y);
      const fc = isTarget && ab ? computeDamageForecast(state, hero, ab, hovered.x, hovered.y) : null;
      if (fc) {
        if (el.forecastLabel) el.forecastLabel.textContent = 'ATTACK FORECAST';
        el.forecastHeadline.textContent = `${fc.abilityName}: ${fc.headline}`;
        el.forecastFormula.textContent = fc.formula;
      } else if (state.lastResolution) {
        if (el.forecastLabel) el.forecastLabel.textContent = 'COMBAT RESOLUTION';
        el.forecastHeadline.textContent = state.lastResolution.title;
        el.forecastFormula.textContent = state.lastResolution.summary;
      } else {
        if (el.forecastLabel) el.forecastLabel.textContent = 'ATTACK FORECAST';
        el.forecastHeadline.textContent = ab ? `${ab.name} · Ready` : 'Select Ability';
        el.forecastFormula.textContent = 'Hover dashed target tile for DMG, Hit% & Push';
      }
    } else {
      el.heroTitle.textContent = 'Select a Hero';
      el.heroStats.textContent = '';
      el.abilityButtons.innerHTML = '';
      if (el.forecastLabel) el.forecastLabel.textContent = 'ATTACK FORECAST';
      el.forecastHeadline.textContent = 'Hover target to preview DMG';
      el.forecastFormula.textContent = 'Terrain, Sundial & Push physics';
    }

    el.statusLine.textContent = state.outcome
      ? state.outcome === 'victory'
        ? 'VICTORY! All citadel raiders defeated.'
        : 'DEFEAT! Squad overwhelmed — retry island.'
      : state.combatLog[0] || 'Click cyan tiles to move, dashed tiles to strike.';
    el.endTurnBtn.textContent = state.outcome === 'defeat' ? 'Retry Island' : 'End Turn [Space]';
  }

  function renderCampaignOverlay(currentIslandIdx, completedIds, totalShards, purchasedIds = [], modifiers = {}) {
    const isl = ISLAND_CAMPAIGN[currentIslandIdx] || ISLAND_CAMPAIGN[0];
    const isDone = completedIds.includes(isl.id);
    const flat = isl.rows.join('');
    const hazards = [];
    if (flat.includes('Z')) hazards.push('Olive-Oil Braziers');
    if (flat.includes('P')) hazards.push('Solar Crystal Prisms');
    if (flat.includes('O')) hazards.push('Olive Cover');
    if (flat.includes('B')) hazards.push('Sundial Beacon');

    const enemyCounts = {};
    for (const e of isl.enemies) {
      const name = ENEMY_TEMPLATES[e.key]?.name || e.key;
      enemyCounts[name] = (enemyCounts[name] || 0) + 1;
    }

    const totalHp = HERO_TEMPLATES.reduce((sum, h) => sum + h.maxHp, 0) + (modifiers.wardenHp || 0);
    el.campaignTitle.textContent = `Island ${currentIslandIdx + 1}/5: ${isl.name} — ${isl.subtitle}`;
    el.campaignLore.textContent = isl.lore;
    if (el.campaignReadiness) {
      el.campaignReadiness.textContent = `Squad HP ${totalHp}/${totalHp} · ${purchasedIds.length} Relics Equipped · ${totalShards} Shards`;
    }
    el.mpTitle.textContent = `${currentIslandIdx + 1}. ${isl.name}`;
    el.mpTerrain.innerHTML = `<strong>Terrain:</strong> 3-Elevation Limestone &amp; Sea Cliffs`;
    el.mpHazards.innerHTML = `<strong>Hazards:</strong> ${hazards.join(' · ')}`;
    el.mpEnemies.innerHTML = `<strong>Garrison:</strong> ${Object.entries(enemyCounts).map(([k, v]) => `${v}× ${k}`).join(', ')}`;
    el.mpReward.textContent = isDone ? `Cleared ✓ · Replay Bonus Available` : `Victory Reward: +${isl.rewardShards} Solar Shards`;
    el.campaignDeployBtn.textContent = isDone ? `Replay ${isl.name}` : `Deploy to ${isl.name}`;
  }

  function renderArmoryOverlay(lastOutcomeStats, totalShards, purchasedIds, currentIslandIdx, modifiers = {}) {
    el.armoryShards.textContent = `${totalShards} Solar Shards Available`;
    el.armoryStats.innerHTML = lastOutcomeStats
      ? `<span class="stat-pill">Victory: ${lastOutcomeStats.islandName}</span>
         <span class="stat-pill">Water KOs: ${lastOutcomeStats.waterKos}</span>
         <span class="stat-pill">Wall Crashes: ${lastOutcomeStats.wallCrashes}</span>
         <span class="stat-pill">High Ground: ${lastOutcomeStats.highGroundHits}</span>`
      : `<span class="stat-pill">Squad Armory · Equip Solar Relics</span>`;

    // Hero loadout cards with portrait silhouettes & visual stat bars + relic deltas
    el.armorySquadRow.innerHTML = '';
    for (const h of HERO_TEMPLATES) {
      const card = document.createElement('div');
      card.className = 'squad-loadout-card';
      const hpBonus = h.id === 'warden' ? modifiers.wardenHp || 0 : 0;
      const dmgBase = h.abilities[0].damage;
      const dmgBonus = h.id === 'lancer' ? modifiers.lancerDmg || 0 : 0;
      const moveBonus = modifiers.moveBonus || 0;
      const rngBase = h.abilities[0].rangeMax;
      const rngBonus = h.id === 'arcanist' ? modifiers.beamRange || 0 : 0;

      const makeBar = (label, base, bonus, maxVal, unitLabel = '') => {
        const bPct = Math.min(100, Math.round((base / maxVal) * 100));
        const dPct = Math.min(100 - bPct, Math.round((bonus / maxVal) * 100));
        const deltaText = bonus > 0 ? `<span class="sbar-delta">+${bonus}${unitLabel}</span>` : '';
        return `
          <div class="sbar-item">
            <div class="sbar-label"><span>${label} ${base + bonus}</span>${deltaText}</div>
            <div class="sbar-track"><span class="sbar-base" style="width:${bPct}%"></span><span class="sbar-bonus" style="width:${dPct}%"></span></div>
          </div>`;
      };

      card.innerHTML = `
        <div class="squad-head">
          <div class="squad-portrait">${PORTRAIT_SVGS[h.id] || ''}</div>
          <div class="squad-meta">
            <h4>${h.name}</h4>
            <div class="squad-deltas">${h.title}</div>
          </div>
        </div>
        <div class="squad-stat-bars">
          ${makeBar('HP', h.maxHp, hpBonus, 20)}
          ${makeBar('DMG', dmgBase, dmgBonus, 8, ' DMG')}
          ${makeBar('MOVE', h.move, moveBonus, 6, ' MOV')}
          ${makeBar('RNG', rngBase, rngBonus, 6, ' RNG')}
        </div>
      `;
      el.armorySquadRow.appendChild(card);
    }

    el.armoryGrid.innerHTML = '';
    for (const upg of ARMORY_UPGRADES) {
      const owned = purchasedIds.includes(upg.id);
      const card = document.createElement('div');
      card.className = `armory-card${owned ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="arm-top"><span class="arm-hero">${upg.hero}</span><span class="arm-cost">${owned ? 'EQUIPPED' : `${upg.cost} Shards`}</span></div>
        <h3>${upg.name}</h3>
        <p>${upg.desc}</p>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'arm-buy-btn';
      btn.disabled = owned || totalShards < upg.cost;
      btn.textContent = owned ? 'Active' : totalShards >= upg.cost ? 'Forge Relic' : 'Need Shards';
      btn.addEventListener('click', () => callbacks.onBuyUpgrade(upg.id));
      card.appendChild(btn);
      el.armoryGrid.appendChild(card);
    }

    const nextIdx = Math.min(ISLAND_CAMPAIGN.length - 1, currentIslandIdx);
    el.armoryNextBtn.textContent = `Deploy: ${ISLAND_CAMPAIGN[nextIdx].name}`;
  }

  return { setScreen, renderBattleHud, renderCampaignOverlay, renderArmoryOverlay };
}
