// Multi-part sculpted Canvas 2D unit silhouettes for the 3 Heroes and 3 Enemies,
// with clear weapon/shield/prism forms, crisp HP readouts, and High Ground badges.

import { drawDiamond } from './board-geometry.js';

export function drawTacticalUnit(ctx, geo, unit, tile, isSelected, isHovered, time) {
  const pos = geo.gridToScreen(unit.x, unit.y, Math.max(0, tile ? tile.elev : 0));
  const bob = unit.archetype === 'harrier' || unit.archetype === 'arcanist' ? Math.sin(time * 3 + unit.x) * 3 : 0;
  const cx = pos.x + unit.hitOffset.x;
  const cy = pos.y + unit.hitOffset.y - bob;

  ctx.save();

  // Selection / target reticle drawn cleanly under the unit's feet (never covering sprite)
  if (isSelected) {
    drawDiamond(ctx, pos.x, pos.y, geo.TILE_W * 0.72, geo.TILE_H * 0.72);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (isHovered && unit.team === 'enemy') {
    ctx.strokeStyle = '#ffcf48';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 2, 27, 13.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ff5c6c';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 2, 33, 16.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (isHovered) {
    drawDiamond(ctx, pos.x, pos.y, geo.TILE_W * 0.68, geo.TILE_H * 0.68);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(16, 28, 36, 0.36)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 4, 19, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = unit.flashTimer > 0;
  const bodyCol = flash ? '#ffffff' : unit.accent;
  const trimCol = flash ? '#ffffff' : unit.trim;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.18, 1.18);

  if (unit.archetype === 'lancer') {
    ctx.fillStyle = '#157685';
    ctx.beginPath();
    ctx.moveTo(-4, -28);
    ctx.lineTo(-20, -4);
    ctx.lineTo(-3, -7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-9, -31, 18, 23, 5);
    ctx.fill();
    ctx.fillStyle = trimCol;
    ctx.fillRect(-9, -17, 18, 3);
    ctx.beginPath();
    ctx.arc(-8, -28, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f0dc';
    ctx.beginPath();
    ctx.arc(0, -37, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d98c2b';
    ctx.fillRect(-3, -38, 6, 3);
    ctx.fillStyle = trimCol;
    ctx.beginPath();
    ctx.moveTo(-7, -43);
    ctx.quadraticCurveTo(0, -56, 11, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c4d25';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, -3);
    ctx.lineTo(23, -47);
    ctx.stroke();
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.moveTo(23, -47);
    ctx.lineTo(30, -56);
    ctx.lineTo(18, -51);
    ctx.closePath();
    ctx.fill();
  } else if (unit.archetype === 'warden') {
    ctx.fillStyle = '#8b4a2b';
    ctx.fillRect(-9, -9, 6, 9);
    ctx.fillRect(3, -9, 6, 9);
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-13, -33, 26, 25, 6);
    ctx.fill();
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#eadbc0';
    ctx.beginPath();
    ctx.arc(0, -39, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trimCol;
    ctx.fillRect(-11, -46, 22, 4);
    ctx.fillStyle = '#c85a32';
    ctx.beginPath();
    ctx.arc(11, -18, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(11, -18, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.archetype === 'arcanist') {
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -35, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(114, 239, 221, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -35, 21, 7, 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(13, -5);
    ctx.lineTo(-13, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(0, -31);
    ctx.lineTo(4, -6);
    ctx.lineTo(-4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3d1';
    ctx.beginPath();
    ctx.arc(0, -38, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b5e34';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-14, -44);
    ctx.stroke();
    ctx.fillStyle = trimCol;
    ctx.beginPath();
    ctx.moveTo(-14, -54);
    ctx.lineTo(-8, -45);
    ctx.lineTo(-14, -36);
    ctx.lineTo(-20, -45);
    ctx.closePath();
    ctx.fill();
  } else if (unit.archetype === 'ram') {
    ctx.fillStyle = '#3a222d';
    ctx.fillRect(-12, -8, 6, 8);
    ctx.fillRect(6, -8, 6, 8);
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-16, -28, 32, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(-12, -29, 8.5, Math.PI * 0.6, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, -29, 8.5, -Math.PI * 0.7, Math.PI * 0.4);
    ctx.stroke();
    ctx.fillStyle = '#ffdf6b';
    ctx.fillRect(-7, -21, 14, 4.5);
  } else if (unit.archetype === 'mortar') {
    ctx.strokeStyle = '#2e2438';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-13, -2);
    ctx.lineTo(0, -16);
    ctx.lineTo(13, -2);
    ctx.stroke();
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, -19, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b997d6';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#34293d';
    ctx.save();
    ctx.translate(0, -25);
    ctx.rotate(-0.55);
    ctx.fillRect(-5, -19, 10, 19);
    ctx.fillStyle = trimCol;
    ctx.fillRect(-6, -21, 12, 4);
    ctx.restore();
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(0, -18, 4.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Clockwork Gale Harrier hovering high above its shadow with bright Aegean cobalt wings
    ctx.fillStyle = flash ? '#ffffff' : '#4a8ea6';
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(26, -34);
    ctx.lineTo(9, -24);
    ctx.lineTo(0, -14);
    ctx.lineTo(-9, -24);
    ctx.lineTo(-26, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#d9f2f7';
    ctx.beginPath();
    ctx.moveTo(-16, -33);
    ctx.lineTo(0, -40);
    ctx.lineTo(16, -33);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(0, -31, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (tile && tile.elev === 2) {
    ctx.fillStyle = 'rgba(255, 209, 102, 0.94)';
    ctx.beginPath();
    ctx.roundRect(cx - 21, cy + 6, 42, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#132230';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIGH +2', cx, cy + 16);
  }

  // Crisp HP bar + numeric HP/MaxHP pill
  const barW = 46;
  const barH = 7;
  const bx = cx - barW / 2;
  const by = cy - 72;
  ctx.fillStyle = 'rgba(13, 23, 36, 0.88)';
  ctx.beginPath();
  ctx.roundRect(bx - 1, by - 1, barW + 2, barH + 2, 3);
  ctx.fill();

  const hpRatio = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.team === 'hero' ? '#38d9a9' : '#ff5c6c';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW * hpRatio, barH, 2);
  ctx.fill();

  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, by - 4);

  if (unit.shield > 0) {
    ctx.fillStyle = '#48cae4';
    ctx.beginPath();
    ctx.arc(bx + barW + 8, by + 3.5, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#082032';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(`${unit.shield}`, bx + barW + 8, by + 7);
  }

  ctx.restore();
}
