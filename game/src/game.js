// Top-level game orchestrator: manages campaign progression, Armory upgrades,
// battle input, animation loop, and deterministic ?shot= staging scenes.

import { ARMORY_UPGRADES } from './units.js';
import { ISLAND_CAMPAIGN } from './maps.js';
import {
  PHASE_DUSK,
  addFloatingText,
  beginPlayerTurn,
  createBattleState,
  executeAbility,
  getAbilityTargetTiles,
  getReachableMoveTiles,
  getUnitAt,
  moveUnit,
} from './tactics.js';
import { planAllEnemyTelegraphs, resolveEnemyTurn } from './ai.js';
import { createIsoRenderer } from './iso-renderer.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';

export function startSundialGame(canvas) {
  const renderer = createIsoRenderer(canvas);
  const audio = createAudio();

  const params = new URLSearchParams(window.location.search);
  const shotMode = params.get('shot');
  const seed = Number(params.get('seed')) || 101;

  const campaign = {
    screen: 'battle', // 'battle' | 'campaign' | 'armory'
    currentIslandIdx: 0,
    completedIds: [],
    totalShards: 4,
    purchasedIds: [],
    lastOutcomeStats: null,
  };

  let battle = null;
  let simTime = 0;

  function computeUpgradeModifiers() {
    const mods = {};
    for (const id of campaign.purchasedIds) {
      const upg = ARMORY_UPGRADES.find((u) => u.id === id);
      if (!upg) continue;
      for (const [k, v] of Object.entries(upg.apply)) {
        mods[k] = (mods[k] || 0) + v;
      }
    }
    return mods;
  }

  function refreshSelectionOverlays() {
    if (!battle || battle.outcome) {
      if (battle) {
        battle.reachableTiles = [];
        battle.targetTiles = [];
      }
      return;
    }
    const unit = battle.units.find((u) => u.id === battle.selectedUnitId && u.alive);
    if (!unit || unit.team !== 'hero') {
      battle.reachableTiles = [];
      battle.targetTiles = [];
      return;
    }
    battle.reachableTiles = getReachableMoveTiles(battle, unit);
    const ab = unit.abilities[battle.selectedAbilityIdx] || unit.abilities[0];
    battle.targetTiles = getAbilityTargetTiles(battle, unit, ab);
  }

  function startIslandBattle(islandIdx) {
    campaign.currentIslandIdx = islandIdx;
    campaign.screen = 'battle';
    battle = createBattleState(islandIdx, seed, computeUpgradeModifiers());
    planAllEnemyTelegraphs(battle, false);
    refreshSelectionOverlays();
    syncUI();
  }

  function handleEndTurn() {
    if (!battle) return;
    if (battle.outcome === 'defeat') {
      startIslandBattle(campaign.currentIslandIdx);
      return;
    }
    if (battle.outcome === 'victory') {
      openArmoryAfterVictory();
      return;
    }

    resolveEnemyTurn(battle);
    if (battle.outcome === 'victory') {
      audio.playVictory();
      openArmoryAfterVictory();
      return;
    }
    if (battle.outcome === 'defeat') {
      syncUI();
      return;
    }
    beginPlayerTurn(battle);
    refreshSelectionOverlays();
    audio.playSelect();
    syncUI();
  }

  function openArmoryAfterVictory() {
    const isl = ISLAND_CAMPAIGN[battle.islandIndex];
    if (!campaign.completedIds.includes(isl.id)) {
      campaign.completedIds.push(isl.id);
      campaign.totalShards += isl.rewardShards;
    }
    campaign.lastOutcomeStats = {
      islandName: isl.name,
      waterKos: battle.stats.waterKos,
      wallCrashes: battle.stats.wallCrashes,
      highGroundHits: battle.stats.highGroundHits,
    };
    if (campaign.currentIslandIdx < ISLAND_CAMPAIGN.length - 1) {
      campaign.currentIslandIdx += 1;
    }
    campaign.screen = 'armory';
    syncUI();
  }

  const ui = createUI({
    onEndTurn: handleEndTurn,
    onToggleMute: () => {
      audio.toggleMute();
      syncUI();
    },
    onOpenCampaign: () => {
      campaign.screen = 'campaign';
      syncUI();
    },
    onDeployIsland: () => {
      startIslandBattle(campaign.currentIslandIdx);
    },
    onOpenArmory: () => {
      campaign.screen = 'armory';
      syncUI();
    },
    onDeployNext: () => {
      startIslandBattle(campaign.currentIslandIdx);
    },
    onSelectHero: (heroId) => {
      if (!battle || battle.outcome) return;
      battle.selectedUnitId = heroId;
      battle.selectedAbilityIdx = 0;
      refreshSelectionOverlays();
      audio.playSelect();
      syncUI();
    },
    onSelectAbility: (idx) => {
      if (!battle || battle.outcome) return;
      battle.selectedAbilityIdx = idx;
      refreshSelectionOverlays();
      audio.playSelect();
      syncUI();
    },
    onBuyUpgrade: (upgId) => {
      const upg = ARMORY_UPGRADES.find((u) => u.id === upgId);
      if (!upg || campaign.purchasedIds.includes(upgId) || campaign.totalShards < upg.cost) return;
      campaign.totalShards -= upg.cost;
      campaign.purchasedIds.push(upgId);
      audio.playSelect();
      syncUI();
    },
  });

  function syncUI() {
    ui.setScreen(campaign.screen);
    if (campaign.screen === 'battle' && battle) {
      ui.renderBattleHud(battle, campaign.totalShards, audio.isMuted());
    } else if (campaign.screen === 'campaign') {
      ui.renderCampaignOverlay(campaign.currentIslandIdx, campaign.completedIds, campaign.totalShards);
    } else if (campaign.screen === 'armory') {
      ui.renderArmoryOverlay(
        campaign.lastOutcomeStats,
        campaign.totalShards,
        campaign.purchasedIds,
        campaign.currentIslandIdx
      );
    }
  }

  function handleCanvasPoint(clientX, clientY, isClick) {
    if (campaign.screen === 'campaign') {
      if (!isClick) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * canvas.width;
      const py = ((clientY - rect.top) / rect.height) * canvas.height;
      ISLAND_CAMPAIGN.forEach((isl, idx) => {
        const ix = isl.mapPos.x * canvas.width;
        const iy = isl.mapPos.y * canvas.height;
        if (Math.hypot(px - ix, py - iy) < 55) {
          campaign.currentIslandIdx = idx;
          audio.playSelect();
          syncUI();
        }
      });
      return;
    }

    if (campaign.screen !== 'battle' || !battle || battle.outcome) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    const hit = renderer.screenToGrid(px, py, battle.grid);

    if (!isClick) {
      battle.hoveredTile = hit;
      return;
    }
    if (!hit) return;

    const selected = battle.units.find((u) => u.id === battle.selectedUnitId && u.alive);
    const clickedUnit = getUnitAt(battle, hit.x, hit.y);

    // Clicking a targetable enemy/tile triggers the active ability
    const isTarget = battle.targetTiles.some((t) => t.x === hit.x && t.y === hit.y);
    if (selected && isTarget) {
      const prevKos = battle.stats.waterKos;
      const ab = selected.abilities[battle.selectedAbilityIdx];
      const res = executeAbility(battle, selected, battle.selectedAbilityIdx, hit.x, hit.y);
      if (res) {
        if (battle.stats.waterKos > prevKos) audio.playSplash();
        else if (ab && ab.id === 'beam') audio.playBeam();
        else audio.playHit();
        refreshSelectionOverlays();
        syncUI();
        if (battle.outcome === 'victory') {
          audio.playVictory();
          setTimeout(() => {
            if (battle && battle.outcome === 'victory') openArmoryAfterVictory();
          }, 950);
        }
        return;
      }
    }

    // Clicking another hero selects them
    if (clickedUnit && clickedUnit.team === 'hero') {
      battle.selectedUnitId = clickedUnit.id;
      battle.selectedAbilityIdx = 0;
      refreshSelectionOverlays();
      audio.playSelect();
      syncUI();
      return;
    }

    // Clicking a cyan reachable tile moves the selected hero
    const isMove = battle.reachableTiles.some((t) => t.x === hit.x && t.y === hit.y);
    if (selected && isMove) {
      moveUnit(battle, selected, hit.x, hit.y);
      refreshSelectionOverlays();
      audio.playMove();
      syncUI();
    }
  }

  canvas.addEventListener('mousemove', (e) => handleCanvasPoint(e.clientX, e.clientY, false));
  canvas.addEventListener('click', (e) => handleCanvasPoint(e.clientX, e.clientY, true));

  window.addEventListener('keydown', (e) => {
    if (campaign.screen !== 'battle' || !battle) return;
    if (e.key === '1') {
      battle.selectedAbilityIdx = 0;
      refreshSelectionOverlays();
      syncUI();
    } else if (e.key === '2') {
      battle.selectedAbilityIdx = 1;
      refreshSelectionOverlays();
      syncUI();
    } else if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      handleEndTurn();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const heroes = battle.units.filter((u) => u.alive && u.team === 'hero');
      if (heroes.length > 0) {
        const curIdx = heroes.findIndex((h) => h.id === battle.selectedUnitId);
        battle.selectedUnitId = heroes[(curIdx + 1) % heroes.length].id;
        battle.selectedAbilityIdx = 0;
        refreshSelectionOverlays();
        syncUI();
      }
    }
  });

  // Deterministic ?shot= scenes for crisp automated showcase & Playwright verification
  function applyShotScene(mode) {
    if (mode === 'campaign') {
      campaign.completedIds = [0, 1];
      campaign.currentIslandIdx = 2;
      campaign.totalShards = 6;
      campaign.screen = 'campaign';
      syncUI();
      return;
    }

    if (mode === 'armory') {
      campaign.completedIds = [0, 1];
      campaign.purchasedIds = ['bronze_spearhead', 'prism_focus'];
      campaign.totalShards = 5;
      campaign.currentIslandIdx = 2;
      campaign.lastOutcomeStats = {
        islandName: 'Olive Promontory',
        waterKos: 2,
        wallCrashes: 3,
        highGroundHits: 4,
      };
      campaign.screen = 'armory';
      syncUI();
      return;
    }

    if (mode === 'combo') {
      startIslandBattle(0);
      battle.turnNumber = 3;
      battle.phase = PHASE_DUSK;
      const lancer = battle.units.find((u) => u.archetype === 'lancer');
      const warden = battle.units.find((u) => u.archetype === 'warden');
      const arcanist = battle.units.find((u) => u.archetype === 'arcanist');
      const ram = battle.units.find((u) => u.archetype === 'ram');
      const mortar = battle.units.find((u) => u.archetype === 'mortar');
      const harrier = battle.units.find((u) => u.archetype === 'harrier');
      if (lancer) { lancer.x = 4; lancer.y = 4; lancer.moved = true; }
      if (warden) { warden.x = 1; warden.y = 2; warden.shield = 4; }
      if (arcanist) { arcanist.x = 1; arcanist.y = 3; arcanist.moved = true; arcanist.acted = true; }
      if (ram) { ram.x = 3; ram.y = 0; ram.hp = 3; }
      if (mortar) { mortar.x = 2; mortar.y = 5; mortar.hp = 6; }
      if (harrier) { harrier.alive = false; }

      // Mark Brazier at (5,1) as just detonated
      const brazierTile = battle.grid.tiles[1][5];
      if (brazierTile) { brazierTile.feature = 'scorched'; brazierTile.walkable = true; }

      planAllEnemyTelegraphs(battle, false);
      battle.selectedUnitId = arcanist.id;
      battle.effects.push({ kind: 'beam', fromX: 1, fromY: 3, toX: 3, toY: 3, age: 0.08, duration: 1.0 });
      battle.effects.push({ kind: 'beam', fromX: 3, fromY: 3, toX: 3, toY: 0, age: 0.08, duration: 1.0 });
      battle.effects.push({ kind: 'brazier', fromX: 5, fromY: 1, toX: 5, toY: 1, age: 0.12, duration: 1.0 });
      battle.effects.push({ kind: 'splash', fromX: 7, fromY: 3, toX: 7, toY: 3, age: 0.15, duration: 1.0 });
      addFloatingText(battle, 3, 0, 'PRISM REFRACT + WALL CRASH!', '#ffd166');
      addFloatingText(battle, 6, 2, 'OIL BLAST +4!', '#ff8c42');
      addFloatingText(battle, 1, 6, 'GLANCING MISS - SHADOW COVER', '#bde0fe');
      addFloatingText(battle, 7, 3, 'WATER KO!', '#48cae4');
      battle.combatLog.unshift('Lyra refracted Solar Beam off Crystal Prism -> OIL BLAST +4 & WATER KO!');
      refreshSelectionOverlays();
      syncUI();
      return;
    }

    // Default cover shot (?shot=cover): Terraces of Delos mid-battle with cliff-edge WATER KO preview!
    startIslandBattle(0);
    const lancer = battle.units.find((u) => u.archetype === 'lancer');
    const warden = battle.units.find((u) => u.archetype === 'warden');
    const arcanist = battle.units.find((u) => u.archetype === 'arcanist');
    const ram = battle.units.find((u) => u.archetype === 'ram');
    const mortar = battle.units.find((u) => u.archetype === 'mortar');
    const harrier = battle.units.find((u) => u.archetype === 'harrier');

    if (lancer) { lancer.x = 5; lancer.y = 3; }
    if (warden) { warden.x = 2; warden.y = 4; warden.shield = 2; }
    if (arcanist) { arcanist.x = 2; arcanist.y = 1; }
    if (ram) { ram.x = 4; ram.y = 1; ram.hp = 7; }
    if (mortar) { mortar.x = 4; mortar.y = 5; mortar.hp = 8; }
    if (harrier) { harrier.x = 6; harrier.y = 3; harrier.hp = 5; }

    planAllEnemyTelegraphs(battle, false);
    battle.selectedUnitId = lancer.id;
    battle.selectedAbilityIdx = 0;
    refreshSelectionOverlays();
    battle.hoveredTile = { x: 6, y: 3 };
    battle.combatLog.unshift('Kallisto aims Piercing Thrust at Gale Harrier on the eastern cliff!');
    syncUI();
  }

  if (shotMode) {
    applyShotScene(shotMode);
  } else {
    startIslandBattle(0);
  }

  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!shotMode) simTime += dt;

    if (campaign.screen === 'battle' && battle) {
      if (!shotMode) {
        for (const u of battle.units) {
          if (u.flashTimer > 0) u.flashTimer = Math.max(0, u.flashTimer - dt);
        }
        battle.floatingTexts = battle.floatingTexts.filter((f) => {
          f.age += dt;
          return f.age < f.duration;
        });
        battle.effects = battle.effects.filter((fx) => {
          fx.age += dt;
          return fx.age < fx.duration;
        });
      }
      renderer.renderBattle(battle, simTime);
    } else {
      renderer.renderCampaignMap(
        ISLAND_CAMPAIGN,
        campaign.completedIds,
        campaign.currentIslandIdx,
        simTime
      );
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}
