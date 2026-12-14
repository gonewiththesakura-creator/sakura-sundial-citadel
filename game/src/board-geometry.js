// Isometric projection, zoomed camera framing, Aegean sea backdrop,
// sculpted harbor breakwaters, stepped limestone/terracotta tiles, and props.

import { PHASE_DUSK, getTile } from './forecast.js';

export const TILE_W = 132;
export const TILE_H = 66;
export const ELEV_STEP = 20;
export const CLIFF_BASE = 30;

export function createBoardGeometry(canvas) {
  let originX = canvas.width * 0.5;
  let originY = canvas.height * 0.215;

  function setOrigin(ox, oy) {
    originX = ox;
    originY = oy;
  }

  function gridToScreen(gx, gy, elev = 0) {
    return {
      x: originX + (gx - gy) * (TILE_W / 2),
      y: originY + (gx + gy) * (TILE_H / 2) - Math.max(0, elev) * ELEV_STEP,
    };
  }

  function screenToGrid(px, py, grid) {
    const candidates = [];
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        candidates.push({ x, y, tile: grid.tiles[y][x] });
      }
    }
    candidates.sort((a, b) => b.x + b.y - (a.x + a.y));

    for (const c of candidates) {
      const center = gridToScreen(c.x, c.y, Math.max(0, c.tile.elev));
      const dx = Math.abs(px - center.x) / (TILE_W / 2);
      const dy = Math.abs(py - center.y) / (TILE_H / 2);
      if (dx + dy <= 1.02) return { x: c.x, y: c.y };
    }
    return null;
  }

  return { setOrigin, gridToScreen, screenToGrid, TILE_W, TILE_H };
}

export function drawDiamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

export function drawAegeanBackdrop(ctx, width, height, phase, time) {
  const isDusk = phase === PHASE_DUSK;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (isDusk) {
    sky.addColorStop(0, '#1a2f4f');
    sky.addColorStop(0.26, '#395370');
    sky.addColorStop(0.48, '#0c6875');
    sky.addColorStop(1, '#074356');
  } else {
    sky.addColorStop(0, '#5ac4e2');
    sky.addColorStop(0.24, '#8de0ec');
    sky.addColorStop(0.42, '#1da4b9');
    sky.addColorStop(1, '#0b657b');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const sunGrad = ctx.createRadialGradient(width * 0.2, height * 0.14, 12, width * 0.2, height * 0.14, 380);
  sunGrad.addColorStop(0, isDusk ? 'rgba(255, 169, 98, 0.36)' : 'rgba(255, 248, 204, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 248, 204, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height);

  // Diagonal directional sunbeams
  ctx.save();
  ctx.fillStyle = isDusk ? 'rgba(255, 180, 110, 0.045)' : 'rgba(255, 250, 210, 0.08)';
  for (let i = 0; i < 4; i++) {
    const bx = width * (0.08 + i * 0.22);
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + 115, 0);
    ctx.lineTo(bx + 370, height);
    ctx.lineTo(bx + 215, height);
    ctx.closePath();
    ctx.fill();
  }

  // Animated sea wave crests
  ctx.strokeStyle = isDusk ? 'rgba(155, 232, 242, 0.18)' : 'rgba(225, 253, 255, 0.28)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 12; row++) {
    const y = 135 + row * 48;
    for (let col = 0; col < 7; col++) {
      const x = ((col * 220 + row * 75 + time * 14) % (width + 180)) - 90;
      const bob = Math.sin(time * 2 + row + col) * 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + bob);
      ctx.quadraticCurveTo(x + 22, y - 4 + bob, x + 44, y + bob);
      ctx.stroke();
    }
  }

  // Floating sunlit dust motes across the sky
  ctx.fillStyle = isDusk ? 'rgba(255, 206, 138, 0.38)' : 'rgba(255, 250, 212, 0.52)';
  for (let m = 0; m < 18; m++) {
    const mx = ((m * 149 + time * 9) % (width - 80)) + 40;
    const my = ((m * 97 + Math.sin(time + m) * 14) % (height - 160)) + 80;
    ctx.beginPath();
    ctx.arc(mx, my, (m % 3) * 0.7 + 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHarborBreakwaters(ctx, geo, isDusk) {
  // Decorative sunken marble breakwater ruins flanking the outer Aegean waters
  const ruins = [
    { gx: -1.4, gy: 3.4, w: 46, h: 18, col: true },
    { gx: 7.4, gy: 0.6, w: 42, h: 16, col: false },
    { gx: 1.5, gy: 7.7, w: 50, h: 18, col: true },
  ];
  ctx.save();
  for (const r of ruins) {
    const p = geo.gridToScreen(r.gx, r.gy, 0);
    ctx.fillStyle = 'rgba(114, 239, 221, 0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 18, r.w * 0.9, r.h * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isDusk ? '#8d7554' : '#b79e79';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, r.w * 0.56, r.h * 0.56, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDusk ? '#c2ad8e' : '#e6d5b8';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, r.w * 0.5, r.h * 0.48, -0.1, 0, Math.PI * 2);
    ctx.fill();

    if (r.col) {
      ctx.fillStyle = isDusk ? '#b8a286' : '#efe3cc';
      ctx.fillRect(p.x - 6, p.y - 6, 12, 16);
      ctx.fillStyle = '#d48a5b';
      ctx.fillRect(p.x - 8, p.y - 9, 16, 4);
    }
  }
  ctx.restore();
}

function tilePalette(tile, isDusk) {
  if (tile.type === 'citadel') {
    return isDusk
      ? { top: '#e4cca9', left: '#b5875f', right: '#8c6142', rim: '#f7e4c6' }
      : { top: '#f9eed7', left: '#d4a679', right: '#b28056', rim: '#fff9ec' };
  }
  if (tile.type === 'terrace' || tile.type === 'stone') {
    return isDusk
      ? { top: '#cf8e63', left: '#9e5d3b', right: '#784229', rim: '#e6ac82' }
      : { top: '#eba97c', left: '#c57b52', right: '#9b5837', rim: '#fad0ad' };
  }
  return isDusk
    ? { top: '#bfa882', left: '#8d7554', right: '#6c583e', rim: '#d9c5a3' }
    : { top: '#e2cda3', left: '#b69b71', right: '#8f7653', rim: '#f4e6c8' };
}

export function drawSteppedTile(ctx, geo, tile, grid, isDusk, time) {
  const { x: cx, y: cy } = geo.gridToScreen(tile.x, tile.y, Math.max(0, tile.elev));

  if (tile.type === 'water') {
    const hasLand = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const nt = getTile(grid, tile.x + dx, tile.y + dy);
      return nt && nt.type !== 'water';
    });
    if (hasLand) {
      ctx.save();
      drawDiamond(ctx, cx, cy + 20, TILE_W * 0.98, TILE_H * 0.98);
      ctx.fillStyle = isDusk ? 'rgba(42, 175, 190, 0.28)' : 'rgba(96, 238, 236, 0.36)';
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 255, 255, ${0.34 + 0.14 * Math.sin(time * 2.5 + tile.x + tile.y)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      drawDiamond(ctx, cx, cy + 20, TILE_W * 0.72, TILE_H * 0.72);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  const depth = CLIFF_BASE + tile.elev * ELEV_STEP;
  const pal = tilePalette(tile, isDusk);
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + depth);
  ctx.lineTo(cx - hw, cy + depth);
  ctx.closePath();
  ctx.fillStyle = pal.left;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + depth);
  ctx.lineTo(cx + hw, cy + depth);
  ctx.closePath();
  ctx.fillStyle = pal.right;
  ctx.fill();

  ctx.strokeStyle = 'rgba(55, 28, 16, 0.24)';
  ctx.lineWidth = 1.2;
  // Ashlar masonry courses on left & right cliff faces
  for (let course = 14; course < depth; course += 14) {
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + course);
    ctx.lineTo(cx, cy + hh + course);
    ctx.lineTo(cx + hw, cy + course);
    ctx.stroke();
  }
  // Staggered vertical stone joints
  for (const frac of [0.35, 0.7]) {
    ctx.beginPath();
    ctx.moveTo(cx - hw * frac, cy + hh * (1 - frac));
    ctx.lineTo(cx - hw * frac, cy + hh * (1 - frac) + Math.min(14, depth));
    ctx.moveTo(cx + hw * frac, cy + hh * (1 - frac) + 14);
    ctx.lineTo(cx + hw * frac, cy + hh * (1 - frac) + Math.min(28, depth));
    ctx.stroke();
  }

  drawDiamond(ctx, cx, cy, TILE_W, TILE_H);
  ctx.fillStyle = pal.top;
  ctx.fill();
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Crisp sunlit top-left limestone slab bevel highlight
  ctx.beginPath();
  ctx.moveTo(cx - hw + 2, cy);
  ctx.lineTo(cx, cy - hh + 1.5);
  ctx.lineTo(cx + hw - 2, cy);
  ctx.strokeStyle = isDusk ? 'rgba(255, 224, 178, 0.42)' : 'rgba(255, 255, 245, 0.78)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Directional cast shadow from elevated west/north neighbors matching Sundial angle
  const west = getTile(grid, tile.x - 1, tile.y);
  const north = getTile(grid, tile.x, tile.y - 1);
  const dropW = west && west.type !== 'water' && west.elev > tile.elev;
  const dropN = north && north.type !== 'water' && north.elev > tile.elev;
  if (dropW || dropN) {
    ctx.save();
    ctx.fillStyle = isDusk ? 'rgba(24, 34, 58, 0.34)' : 'rgba(65, 42, 24, 0.16)';
    const reach = isDusk ? 0.56 : 0.32;
    ctx.beginPath();
    if (dropW) {
      ctx.moveTo(cx - hw, cy);
      ctx.lineTo(cx, cy - hh);
      ctx.lineTo(cx + hw * reach, cy - hh + hh * reach);
      ctx.lineTo(cx - hw + hw * reach, cy + hh * reach);
    } else {
      ctx.moveTo(cx, cy - hh);
      ctx.lineTo(cx + hw, cy);
      ctx.lineTo(cx + hw - hw * reach, cy + hh * reach);
      ctx.lineTo(cx - hw * reach, cy - hh + hh * reach);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Inner courtyard bevel + terracotta parapet trim on high ground (elev 2)
  drawDiamond(ctx, cx, cy, TILE_W - 14, TILE_H - 7);
  ctx.strokeStyle = tile.elev === 2 ? 'rgba(196, 114, 48, 0.38)' : 'rgba(115, 70, 40, 0.16)';
  ctx.lineWidth = tile.elev === 2 ? 1.8 : 1;
  ctx.stroke();

  if (tile.feature === 'beacon') {
    drawDiamond(ctx, cx, cy, TILE_W * 0.62, TILE_H * 0.62);
    ctx.fillStyle = 'rgba(255, 214, 90, 0.36)';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 17, 9, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#c97b1e';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx, cy + 6);
    ctx.strokeStyle = '#ffe58f';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (tile.feature === 'scorched') {
    ctx.save();
    ctx.fillStyle = 'rgba(42, 22, 14, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 130, 50, 0.62)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawCitadelProp(ctx, geo, tile, isDusk, time) {
  const { x: cx, y: cy } = geo.gridToScreen(tile.x, tile.y, Math.max(0, tile.elev));
  ctx.save();

  if (tile.feature === 'wall') {
    const shLen = isDusk ? 26 : 13;
    ctx.fillStyle = isDusk ? 'rgba(20, 30, 50, 0.34)' : 'rgba(20, 35, 45, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx + shLen, cy + 4, 24, 11, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDusk ? '#b8a184' : '#e0d2b8';
    ctx.fillRect(cx - 16, cy - 10, 32, 12);

    const grad = ctx.createLinearGradient(cx - 12, cy, cx + 12, cy);
    grad.addColorStop(0, isDusk ? '#d6c4ab' : '#faf2e1');
    grad.addColorStop(0.6, isDusk ? '#b49c7e' : '#dfcfb2');
    grad.addColorStop(1, isDusk ? '#856e54' : '#b89f7d');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 12, cy - 52, 24, 42);
    ctx.strokeStyle = 'rgba(92, 62, 34, 0.25)';
    ctx.lineWidth = 1.1;
    for (const fx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(cx + fx, cy - 49);
      ctx.lineTo(cx + fx, cy - 12);
      ctx.stroke();
    }
    ctx.fillStyle = isDusk ? '#c8b295' : '#f2e5ce';
    ctx.fillRect(cx - 17, cy - 59, 34, 8);
    ctx.strokeStyle = 'rgba(80, 52, 28, 0.35)';
    ctx.strokeRect(cx - 17, cy - 59, 34, 8);
  } else if (tile.feature === 'brazier') {
    ctx.fillStyle = 'rgba(20, 24, 30, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy + 3, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c4121';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy);
    ctx.lineTo(cx - 6, cy - 18);
    ctx.moveTo(cx + 13, cy);
    ctx.lineTo(cx + 6, cy - 18);
    ctx.stroke();
    ctx.fillStyle = '#9c5b28';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 19, 16, 8, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#d48b3b';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 19, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const flicker = Math.sin(time * 9 + tile.x) * 2.5;
    // Warm flickering firelight pool on stone beneath Brazier
    const fireGlow = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy - 4, isDusk ? 46 : 30);
    fireGlow.addColorStop(0, isDusk ? 'rgba(255, 168, 56, 0.48)' : 'rgba(255, 180, 70, 0.26)');
    fireGlow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = fireGlow;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, isDusk ? 46 : 30, isDusk ? 23 : 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 145, 40, 0.3)';
    ctx.beginPath();
    ctx.arc(cx, cy - 28, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6b2b';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 20);
    ctx.quadraticCurveTo(cx - 6, cy - 42 + flicker, cx, cy - 48 + flicker);
    ctx.quadraticCurveTo(cx + 7, cy - 40 + flicker, cx + 10, cy - 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 20);
    ctx.quadraticCurveTo(cx, cy - 36 + flicker, cx + 5, cy - 20);
    ctx.closePath();
    ctx.fill();
  } else if (tile.feature === 'prism') {
    ctx.fillStyle = 'rgba(18, 36, 48, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy + 3, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5d4b7';
    ctx.fillRect(cx - 15, cy - 11, 30, 11);
    ctx.strokeStyle = '#b0895a';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx - 15, cy - 11, 30, 11);

    const glow = 0.28 + 0.1 * Math.sin(time * 3.5);
    ctx.fillStyle = `rgba(114, 239, 221, ${glow})`;
    ctx.beginPath();
    ctx.arc(cx, cy - 34, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#72efdd';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 62);
    ctx.lineTo(cx + 14, cy - 32);
    ctx.lineTo(cx, cy - 12);
    ctx.lineTo(cx - 14, cy - 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 205, 0.74)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 62);
    ctx.lineTo(cx + 6, cy - 32);
    ctx.lineTo(cx, cy - 12);
    ctx.lineTo(cx - 3, cy - 32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (tile.feature === 'olive') {
    ctx.fillStyle = 'rgba(18, 35, 30, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx + 9, cy + 3, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f4e37';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx - 4, cy - 15, cx + 2, cy - 28);
    ctx.stroke();

    const sway = Math.sin(time * 1.8 + tile.x) * 1.8;
    const puffs = [
      { dx: -15 + sway, dy: -32, r: 14, col: isDusk ? '#3f5f47' : '#588157' },
      { dx: 15 + sway, dy: -31, r: 13, col: isDusk ? '#38543f' : '#4e754d' },
      { dx: -6 + sway, dy: -41, r: 15, col: isDusk ? '#55795d' : '#749b6c' },
      { dx: 8 + sway, dy: -39, r: 14, col: isDusk ? '#658b6c' : '#8ab17d' },
      { dx: sway, dy: -46, r: 13, col: isDusk ? '#759a7b' : '#a3c48e' },
    ];
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(cx + p.dx, cy + p.dy, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.col;
      ctx.fill();
    }
  }
  ctx.restore();
}
