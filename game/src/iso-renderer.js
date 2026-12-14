// Thin isometric scene orchestrator composing board geometry, unit sprites,
// tactical overlays, and the Aegean Archipelago campaign map.

import { PHASE_DUSK } from './forecast.js';
import {
  createBoardGeometry,
  drawAegeanBackdrop,
  drawCitadelProp,
  drawHarborBreakwaters,
  drawSteppedTile,
} from './board-geometry.js';
import { drawTacticalUnit } from './unit-sprites.js';
import { drawTacticalOverlays } from './vfx-overlays.js';
import { drawArchipelagoMap } from './map-archipelago.js';

export function createIsoRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const geo = createBoardGeometry(canvas);
  let lastMapPoints = [];

  function renderBattle(state, time) {
    const width = canvas.width;
    const height = canvas.height;
    geo.setOrigin(width * 0.5, height * 0.195);

    const isDusk = state.phase === PHASE_DUSK;
    drawAegeanBackdrop(ctx, width, height, state.phase, time);
    drawHarborBreakwaters(ctx, geo, isDusk);

    const { grid } = state;
    const order = [];
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        order.push({ x, y, tile: grid.tiles[y][x] });
      }
    }
    order.sort((a, b) => a.x + a.y - (b.x + b.y));

    for (const cell of order) {
      drawSteppedTile(ctx, geo, cell.tile, grid, isDusk, time);
    }

    drawTacticalOverlays(ctx, geo, state, time, width);

    for (const cell of order) {
      if (['wall', 'olive', 'brazier', 'prism'].includes(cell.tile.feature)) {
        drawCitadelProp(ctx, geo, cell.tile, isDusk, time);
      }
      const unit = state.units.find((u) => u.alive && u.x === cell.x && u.y === cell.y);
      if (unit) {
        const isSelected = unit.id === state.selectedUnitId;
        const isHovered = state.hoveredTile && state.hoveredTile.x === unit.x && state.hoveredTile.y === unit.y;
        drawTacticalUnit(ctx, geo, unit, cell.tile, isSelected, isHovered, time);
      }
    }
  }

  function renderCampaignMap(islands, completedIds, currentIslandIdx, time) {
    lastMapPoints = drawArchipelagoMap(
      ctx,
      canvas.width,
      canvas.height,
      islands,
      completedIds,
      currentIslandIdx,
      time
    );
  }

  return {
    renderBattle,
    renderCampaignMap,
    getMapNodePoints: () => lastMapPoints,
    screenToGrid: geo.screenToGrid,
    gridToScreen: geo.gridToScreen,
  };
}
