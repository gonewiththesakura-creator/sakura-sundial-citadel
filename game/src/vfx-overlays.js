// Tactical range overlays (move rim, attack dashed reticle, stepped move path arrow),
// enemy telegraphs, live target preview arc, VFX bursts, and floating combat feedback.

import { computeDamageForecast, getTile } from './forecast.js';
import { drawDiamond } from './board-geometry.js';

export function drawTacticalOverlays(ctx, geo, state, time, canvasW) {
  const { grid } = state;

  // 1. Reachable movement tiles (translucent cyan rim so terrain stays crisp)
  for (const m of state.reachableTiles) {
    const t = getTile(grid, m.x, m.y);
    if (!t) continue;
    const pos = geo.gridToScreen(m.x, m.y, Math.max(0, t.elev));
    ctx.save();
    drawDiamond(ctx, pos.x, pos.y, geo.TILE_W - 8, geo.TILE_H - 5);
    ctx.fillStyle = 'rgba(56, 217, 232, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 248, 255, 0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Attack range tiles (clean outline under units' feet, never obscuring enemy bodies)
  for (const tg of state.targetTiles) {
    const t = getTile(grid, tg.x, tg.y);
    if (!t) continue;
    const pos = geo.gridToScreen(tg.x, tg.y, Math.max(0, t.elev));
    ctx.save();
    drawDiamond(ctx, pos.x, pos.y, geo.TILE_W - 14, geo.TILE_H - 8);
    ctx.fillStyle = 'rgba(255, 196, 60, 0.08)';
    ctx.fill();
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Stepped dotted movement path arrow leading into attack/move position
  if (state.previewMovePath && state.previewMovePath.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#72efdd';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    state.previewMovePath.forEach((step, idx) => {
      const st = getTile(grid, step.x, step.y);
      const sp = geo.gridToScreen(step.x, step.y, Math.max(0, st ? st.elev : 0));
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const last = state.previewMovePath[state.previewMovePath.length - 1];
    const prev = state.previewMovePath[state.previewMovePath.length - 2];
    const lt = getTile(grid, last.x, last.y);
    const pt = getTile(grid, prev.x, prev.y);
    const p2 = geo.gridToScreen(last.x, last.y, Math.max(0, lt ? lt.elev : 0));
    const p1 = geo.gridToScreen(prev.x, prev.y, Math.max(0, pt ? pt.elev : 0));
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.fillStyle = '#72efdd';
    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p2.x - Math.cos(ang - 0.5) * 12, p2.y - Math.sin(ang - 0.5) * 12);
    ctx.lineTo(p2.x - Math.cos(ang + 0.5) * 12, p2.y - Math.sin(ang + 0.5) * 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 4. Red telegraphed enemy danger tiles & intent trajectories
  const pulse = 0.2 + 0.08 * Math.sin(time * 4.5);
  for (const enemy of state.units) {
    if (!enemy.alive || enemy.team !== 'enemy' || !enemy.intent) continue;
    const enemyTile = getTile(grid, enemy.x, enemy.y);
    const startPos = geo.gridToScreen(enemy.x, enemy.y, Math.max(0, enemyTile ? enemyTile.elev : 0));

    for (const z of enemy.intent.tiles) {
      const zt = getTile(grid, z.x, z.y);
      if (!zt || zt.type === 'water') continue;
      const zPos = geo.gridToScreen(z.x, z.y, Math.max(0, zt.elev));
      ctx.save();
      drawDiamond(ctx, zPos.x, zPos.y, geo.TILE_W - 14, geo.TILE_H - 8);
      ctx.fillStyle = `rgba(235, 59, 90, ${pulse})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 92, 110, 0.94)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.restore();
    }

    if (enemy.intent.center) {
      const ct = getTile(grid, enemy.intent.center.x, enemy.intent.center.y);
      const endPos = geo.gridToScreen(enemy.intent.center.x, enemy.intent.center.y, Math.max(0, ct ? ct.elev : 0));
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 86, 102, 0.88)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(startPos.x, startPos.y - 22);
      ctx.quadraticCurveTo((startPos.x + endPos.x) / 2, Math.min(startPos.y, endPos.y) - 56, endPos.x, endPos.y - 12);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5. Hovered target curved preview arc + knockback water/wall outcome badge
  const selected = state.units.find((u) => u.id === state.selectedUnitId && u.alive);
  if (selected && state.hoveredTile) {
    const isTargetable = state.targetTiles.some((t) => t.x === state.hoveredTile.x && t.y === state.hoveredTile.y);
    const ability = selected.abilities[state.selectedAbilityIdx];
    if (isTargetable && ability) {
      const forecast = computeDamageForecast(state, selected, ability, state.hoveredTile.x, state.hoveredTile.y);
      if (forecast) {
        const aTile = getTile(grid, selected.x, selected.y);
        const tTile = getTile(grid, state.hoveredTile.x, state.hoveredTile.y);
        const pA = geo.gridToScreen(selected.x, selected.y, Math.max(0, aTile ? aTile.elev : 0));
        const pB = geo.gridToScreen(state.hoveredTile.x, state.hoveredTile.y, Math.max(0, tTile ? tTile.elev : 0));

        ctx.save();
        // Sleek curved strike trajectory from attacker's weapon tip straight into target
        ctx.strokeStyle = '#ffcf48';
        ctx.lineWidth = 3.8;
        ctx.shadowColor = 'rgba(255, 190, 40, 0.8)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(pA.x + 16, pA.y - 46);
        ctx.quadraticCurveTo((pA.x + pB.x) / 2 + 12, Math.min(pA.y, pB.y) - 82, pB.x, pB.y - 26);
        ctx.stroke();

        if (forecast.kb) {
          const kTile = getTile(grid, forecast.kb.destX, forecast.kb.destY);
          const pK = geo.gridToScreen(forecast.kb.destX, forecast.kb.destY, kTile ? Math.max(0, kTile.elev) : 0);
          ctx.strokeStyle = forecast.kb.kind === 'water_ko' ? '#48cae4' : '#ff9f43';
          ctx.lineWidth = 3.4;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(pB.x, pB.y - 10);
          ctx.lineTo(pK.x, pK.y - 4);
          ctx.stroke();

          if (forecast.kb.kind === 'water_ko') {
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(72, 202, 228, 0.36)';
            ctx.beginPath();
            ctx.ellipse(pK.x, pK.y + 10, 28, 14, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#90e0ef';
            ctx.stroke();
          }
        }

        // Clean callout anchored in open water beside target (never covering enemy sprite)
        const pillText = forecast.headline;
        const modText = forecast.modifiers.slice(0, 2).join(' · ');
        ctx.font = 'bold 13px system-ui, sans-serif';
        const tw = Math.max(ctx.measureText(pillText).width, ctx.measureText(modText).width) + 28;
        const sideSign = pB.x >= canvasW * 0.5 ? 1 : -1;
        const px = Math.max(125, Math.min(canvasW - 125, pB.x + sideSign * (tw / 2 + 54)));
        const py = Math.max(98, pB.y - 24);

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pB.x + sideSign * 14, pB.y - 16);
        ctx.lineTo(px - sideSign * (tw / 2), py - 4);
        ctx.stroke();

        ctx.fillStyle = 'rgba(11, 25, 39, 0.95)';
        ctx.strokeStyle = forecast.kb?.kind === 'water_ko' ? '#48cae4' : '#ffd166';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(px - tw / 2, py - 24, tw, modText ? 44 : 28, 8);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe58f';
        ctx.fillText(pillText, px, py - 6);
        if (modText) {
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillStyle = '#a9def9';
          ctx.fillText(modText, px, py + 11);
        }
        ctx.restore();
      }
    }
  }

  // 6. Active combat VFX (Solar Beam, Brazier Blast, Water KO Splash)
  for (const fx of state.effects) {
    const t = fx.age / fx.duration;
    const fTile = getTile(grid, fx.fromX, fx.fromY);
    const tTile = getTile(grid, fx.toX, fx.toY);
    const p1 = geo.gridToScreen(fx.fromX, fx.fromY, Math.max(0, fTile ? fTile.elev : 0));
    const p2 = geo.gridToScreen(fx.toX, fx.toY, Math.max(0, tTile ? tTile.elev : 0));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    if (fx.kind === 'beam') {
      ctx.strokeStyle = '#fff8c9';
      ctx.lineWidth = 12 * (1 - t * 0.55);
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y - 28);
      ctx.lineTo(p2.x, p2.y - 22);
      ctx.stroke();
      // Caustic prism beam reflection highlights on target tile
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#72efdd';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(p2.x, p2.y - 2, 20 + t * 14, 10 + t * 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'splash') {
      for (let r = 0; r < 2; r++) {
        ctx.strokeStyle = '#caf0f8';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(p2.x, p2.y + 10, 16 + t * 42 + r * 12, 8 + t * 20 + r * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (fx.kind === 'brazier') {
      ctx.fillStyle = 'rgba(255, 118, 38, 0.42)';
      ctx.beginPath();
      ctx.ellipse(p2.x, p2.y - 6, 62 + t * 30, 32 + t * 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // Glowing ember sparks around brazier blast
      ctx.fillStyle = '#ffe066';
      for (let e = 0; e < 8; e++) {
        const ea = (e / 8) * Math.PI * 2 + time * 1.4;
        const ex = p2.x + Math.cos(ea) * (36 + t * 22);
        const ey = p2.y - 12 + Math.sin(ea) * (18 + t * 11);
        ctx.beginPath();
        ctx.arc(ex, ey, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(p2.x, p2.y - 10, 18 + t * 34, 9 + t * 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Floating combat callouts (raised cleanly above HP/MaxHP bars)
  for (const ft of state.floatingTexts) {
    const t = ft.age / ft.duration;
    const ftTile = getTile(grid, ft.x, ft.y);
    const pos = geo.gridToScreen(ft.x, ft.y, Math.max(0, ftTile ? ftTile.elev : 0));
    const yOff = -92 - t * 28;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - t) * 1.4);
    ctx.font = 'bold 13px system-ui, sans-serif';
    const w = ctx.measureText(ft.text).width + 18;
    ctx.fillStyle = 'rgba(11, 24, 38, 0.9)';
    ctx.beginPath();
    ctx.roundRect(pos.x - w / 2, pos.y + yOff - 14, w, 23, 6);
    ctx.fill();
    ctx.strokeStyle = ft.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pos.x, pos.y + yOff + 2);
    ctx.restore();
  }
}
