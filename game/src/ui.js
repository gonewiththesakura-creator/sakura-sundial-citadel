// DOM HUD controller: Turn Order bar, Golden Sundial widget, Ability Dock,
// Campaign Map overlay, and Victory / Squad Armory screen.

import { ARMORY_UPGRADES } from './units.js';
import { ISLAND_CAMPAIGN } from './maps.js';
import { PHASE_SUNLIT, getSundialAngle } from './tactics.js';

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
    statusLine: document.getElementById('status-line'),
    endTurnBtn: document.getElementById('end-turn-btn'),
    muteBtn: document.getElementById('mute-btn'),
    mapBtn: document.getElementById('map-btn'),
    campaignTitle: document.getElementById('campaign-island-title'),
    campaignLore: document.getElementById('campaign-island-lore'),
    campaignDeployBtn: document.getElementById('campaign-deploy-btn'),
    campaignArmoryBtn: document.getElementById('campaign-armory-btn'),
    armoryShards: document.getElementById('armory-shards'),
    armoryStats: document.getElementById('armory-stats'),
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
    if (el.objectiveBadge) {
      el.objectiveBadge.textContent = `DEFEAT FOES ${defeatedEnemies}/${totalEnemies}`;
    }
    el.phaseLabel.textContent = isSunlit ? 'SUNLIT ZENITH' : 'DUSK SHADOW';
    el.phaseLabel.className = isSunlit ? 'phase-tag sunlit' : 'phase-tag dusk';
    el.phaseBonus.textContent = isSunlit ? '+1 Solar DMG · +1 Charge' : '-1 Incoming DMG · +15% Dodge';
    el.shardsCount.textContent = `${totalShards}`;
    el.muteBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';

    const deg = Math.round((getSundialAngle(state.turnNumber) * 180) / Math.PI);
    el.sundialNeedle.style.transform = `rotate(${deg}deg)`;

    // Turn Order initiative strip
    el.turnOrderList.innerHTML = '';
    for (const id of state.turnOrder) {
      const unit = state.units.find((u) => u.id === id && u.alive);
      if (!unit) continue;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `turn-chip ${unit.team}${unit.id === state.selectedUnitId ? ' selected' : ''}`;
      const done = unit.team === 'hero' && unit.moved && unit.acted;
      if (done) chip.classList.add('done');

      const hpPct = Math.round((unit.hp / unit.maxHp) * 100);
      chip.innerHTML = `
        <span class="chip-name">${unit.name}</span>
        <span class="chip-hp-bar"><span style="width:${hpPct}%"></span></span>
      `;
      if (unit.team === 'hero') {
        chip.addEventListener('click', () => callbacks.onSelectHero(unit.id));
      }
      el.turnOrderList.appendChild(chip);
    }

    // Bottom Ability Dock for selected hero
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
        btn.innerHTML = `
          <div class="ab-head"><strong>${ab.name}</strong><span class="ab-key">${cdText}</span></div>
          <div class="ab-desc">${ab.desc}</div>
        `;
        btn.addEventListener('click', () => callbacks.onSelectAbility(idx));
        el.abilityButtons.appendChild(btn);
      });
    } else {
      el.heroTitle.textContent = 'Select a Hero';
      el.heroStats.textContent = '';
      el.abilityButtons.innerHTML = '';
    }

    el.statusLine.textContent = state.outcome
      ? state.outcome === 'victory'
        ? 'VICTORY! All citadel raiders defeated.'
        : 'DEFEAT! Squad overwhelmed — retry island.'
      : state.combatLog[0] || 'Click cyan tiles to move, amber tiles to strike.';
    el.endTurnBtn.textContent = state.outcome === 'defeat' ? 'Retry Island' : 'End Turn [Space]';
  }

  function renderCampaignOverlay(currentIslandIdx, completedIds, totalShards) {
    const isl = ISLAND_CAMPAIGN[currentIslandIdx] || ISLAND_CAMPAIGN[0];
    const isDone = completedIds.includes(isl.id);
    el.campaignTitle.textContent = `Island ${currentIslandIdx + 1}/5: ${isl.name} — ${isl.subtitle}`;
    el.campaignLore.textContent = `${isl.lore} (Reward: +${isl.rewardShards} Solar Shards · Squad Shards: ${totalShards})`;
    el.campaignDeployBtn.textContent = isDone ? `Replay ${isl.name}` : `Deploy to ${isl.name}`;
  }

  function renderArmoryOverlay(lastOutcomeStats, totalShards, purchasedIds, currentIslandIdx) {
    el.armoryShards.textContent = `${totalShards} Solar Shards Available`;
    if (lastOutcomeStats) {
      el.armoryStats.innerHTML = `
        <span class="stat-pill">Victory: ${lastOutcomeStats.islandName}</span>
        <span class="stat-pill">Water KOs: ${lastOutcomeStats.waterKos}</span>
        <span class="stat-pill">Wall Crashes: ${lastOutcomeStats.wallCrashes}</span>
        <span class="stat-pill">High Ground Hits: ${lastOutcomeStats.highGroundHits}</span>
      `;
    } else {
      el.armoryStats.innerHTML = `<span class="stat-pill">Squad Armory · Equip Solar Relics</span>`;
    }

    el.armoryGrid.innerHTML = '';
    for (const upg of ARMORY_UPGRADES) {
      const owned = purchasedIds.includes(upg.id);
      const card = document.createElement('div');
      card.className = `armory-card${owned ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="arm-top">
          <span class="arm-hero">${upg.hero}</span>
          <span class="arm-cost">${owned ? 'EQUIPPED' : `${upg.cost} Shards`}</span>
        </div>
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

  return {
    setScreen,
    renderBattleHud,
    renderCampaignOverlay,
    renderArmoryOverlay,
  };
}
