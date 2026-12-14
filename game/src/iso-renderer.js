// Sunlit terracotta & Aegean limestone 3-elevation isometric diorama renderer.
// Draws sea waves, stepped stone cliffs, olive trees, carved columns, range overlays,
// unit silhouettes, curved knockback/damage preview arcs, and floating feedback.

import { PHASE_DUSK, PHASE_SUNLIT, getTile, previewAbility } from './tactics.js';

const TILE_W = 104;
const TILE_H = 54;
const ELEV_STEP = 18;
const CLIFF_BASE = 28;

export function createIsoRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let originX = 640;
  let originY = 175;

  function gridToScreen(gx, gy, elev = 0) {
    const sx = originX + (gx - gy) * (TILE_W / 2);
    const sy = originY + (gx + gy) * (TILE_H / 2) - Math.max(0, elev) * ELEV_STEP;
    return { x: sx, y: sy };
  }

  function screenToGrid(px, py, grid) {
    // Check tiles front-to-back so higher elevation tiles win hit-testing accurately.
    const candidates = [];
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        candidates.push({ x, y, tile: grid.tiles[y][x] });
      }
    }
    candidates.sort((a, b) => b.x + b.y - (a.x + a.y));

    for (const c of candidates) {
      const e = Math.max(0, c.tile.elev);
      const center = gridToScreen(c.x, c.y, e);
      const dx = Math.abs(px - center.x) / (TILE_W / 2);
      const dy = Math.abs(py - center.y) / (TILE_H / 2);
      if (dx + dy <= 1.02) {
        return { x: c.x, y: c.y };
      }
    }
    return null;
  }

  function drawDiamond(cx, cy, w, h) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h / 2);
    ctx.lineTo(cx + w / 2, cy);
    ctx.lineTo(cx, cy + h / 2);
    ctx.lineTo(cx - w / 2, cy);
    ctx.closePath();
  }

  function drawBackdrop(width, height, phase, time) {
    const isDusk = phase === PHASE_DUSK;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    if (isDusk) {
      sky.addColorStop(0, '#1e3557');
      sky.addColorStop(0.28, '#415a77');
      sky.addColorStop(0.52, '#0d6e7a');
      sky.addColorStop(1, '#084c61');
    } else {
      sky.addColorStop(0, '#5ec8e5');
      sky.addColorStop(0.26, '#8ee0ec');
      sky.addColorStop(0.45, '#1ca3b8');
      sky.addColorStop(1, '#0c6980');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Horizon sun glow & subtle Aegean sea waves
    const sunGrad = ctx.createRadialGradient(width * 0.22, height * 0.14, 10, width * 0.22, height * 0.14, 340);
    sunGrad.addColorStop(0, isDusk ? 'rgba(255, 169, 98, 0.34)' : 'rgba(255, 246, 198, 0.42)');
    sunGrad.addColorStop(1, 'rgba(255, 246, 198, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, width, height);

    // Directional sunbeams across the sea & island
    ctx.save();
    ctx.fillStyle = isDusk ? 'rgba(255, 180, 110, 0.045)' : 'rgba(255, 250, 210, 0.075)';
    for (let i = 0; i < 4; i++) {
      const bx = width * (0.08 + i * 0.21);
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 110, 0);
      ctx.lineTo(bx + 360, height);
      ctx.lineTo(bx + 210, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Animated sea wave crests
    ctx.save();
    ctx.strokeStyle = isDusk ? 'rgba(155, 232, 242, 0.16)' : 'rgba(220, 252, 255, 0.26)';
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 12; row++) {
      const y = 150 + row * 48;
      for (let col = 0; col < 7; col++) {
        const x = ((col * 220 + row * 75 + time * 14) % (width + 180)) - 90;
        const bob = Math.sin(time * 2 + row + col) * 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y + bob);
        ctx.quadraticCurveTo(x + 22, y - 4 + bob, x + 44, y + bob);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function tileColors(tile, isDusk) {
    if (tile.type === 'citadel') {
      return isDusk
        ? { top: '#e2c9a6', left: '#b5875f', right: '#8c6142', rim: '#f5dfc0' }
        : { top: '#f7ebd2', left: '#d4a679', right: '#b28056', rim: '#fff7e6' };
    }
    if (tile.type === 'terrace' || tile.type === 'stone') {
      return isDusk
        ? { top: '#cf8e63', left: '#9e5d3b', right: '#784229', rim: '#e6ac82' }
        : { top: '#e8a87c', left: '#c57b52', right: '#9b5837', rim: '#f8c8a2' };
    }
    return isDusk
      ? { top: '#bfa882', left: '#8d7554', right: '#6c583e', rim: '#d9c5a3' }
      : { top: '#dfca9f', left: '#b69b71', right: '#8f7653', rim: '#f1e2c0' };
  }

  function drawIsoTile(tile, grid, isDusk, time) {
    const cx = gridToScreen(tile.x, tile.y, Math.max(0, tile.elev)).x;
    const cy = gridToScreen(tile.x, tile.y, Math.max(0, tile.elev)).y;

    if (tile.type === 'water') {
      // Breaking whitewater foam & turquoise shallows around cliff shores
      const hasLandNeighbor = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => {
        const nt = getTile(grid, tile.x + dx, tile.y + dy);
        return nt && nt.type !== 'water';
      });
      if (hasLandNeighbor) {
        ctx.save();
        drawDiamond(cx, cy + 18, TILE_W * 0.98, TILE_H * 0.98);
        ctx.fillStyle = isDusk ? 'rgba(42, 175, 190, 0.28)' : 'rgba(92, 234, 232, 0.36)';
        ctx.fill();
        ctx.strokeStyle = `rgba(242, 255, 255, ${0.32 + 0.14 * Math.sin(time * 2.5 + tile.x + tile.y)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        drawDiamond(cx, cy + 18, TILE_W * 0.72, TILE_H * 0.72);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    const depth = CLIFF_BASE + tile.elev * ELEV_STEP;
    const pal = tileColors(tile, isDusk);
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;

    // Left cliff face
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + depth);
    ctx.lineTo(cx - hw, cy + depth);
    ctx.closePath();
    ctx.fillStyle = pal.left;
    ctx.fill();

    // Right cliff face
    ctx.beginPath();
    ctx.moveTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + depth);
    ctx.lineTo(cx + hw, cy + depth);
    ctx.closePath();
    ctx.fillStyle = pal.right;
    ctx.fill();

    // Stone strata accent line & terracotta cornice on cliff face
    ctx.strokeStyle = 'rgba(55, 28, 16, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + 10);
    ctx.lineTo(cx, cy + hh + 10);
    ctx.lineTo(cx + hw, cy + 10);
    ctx.stroke();

    // Top diamond surface
    drawDiamond(cx, cy, TILE_W, TILE_H);
    ctx.fillStyle = pal.top;
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Inner stone inlay bevel (bronze parapet accent on high ground elev 2)
    drawDiamond(cx, cy, TILE_W - 12, TILE_H - 6);
    ctx.strokeStyle = tile.elev === 2 ? 'rgba(196, 118, 52, 0.34)' : 'rgba(115, 70, 40, 0.16)';
    ctx.lineWidth = tile.elev === 2 ? 1.5 : 1;
    ctx.stroke();

    // Special tile features
    if (tile.feature === 'beacon') {
      drawDiamond(cx, cy, TILE_W * 0.62, TILE_H * 0.62);
      ctx.fillStyle = 'rgba(255, 214, 90, 0.36)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#c97b1e';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.strokeStyle = '#ffe58f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (tile.feature === 'scorched') {
      ctx.save();
      ctx.fillStyle = 'rgba(42, 22, 14, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 130, 50, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFeatureProp(tile, isDusk, time) {
    const pos = gridToScreen(tile.x, tile.y, Math.max(0, tile.elev));
    const cx = pos.x;
    const cy = pos.y;

    if (tile.feature === 'wall') {
      // Sculpted fluted limestone column
      ctx.save();
      ctx.fillStyle = 'rgba(20, 35, 45, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx + 8, cy + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pedestal
      ctx.fillStyle = isDusk ? '#b8a184' : '#ded0b6';
      ctx.fillRect(cx - 13, cy - 8, 26, 10);

      // Fluted shaft with carved vertical grooves
      const grad = ctx.createLinearGradient(cx - 10, cy, cx + 10, cy);
      grad.addColorStop(0, isDusk ? '#d6c4ab' : '#faf2e1');
      grad.addColorStop(0.6, isDusk ? '#b49c7e' : '#dfcfb2');
      grad.addColorStop(1, isDusk ? '#856e54' : '#b89f7d');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 10, cy - 42, 20, 34);
      ctx.strokeStyle = 'rgba(92, 62, 34, 0.25)';
      ctx.lineWidth = 1;
      for (const fx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(cx + fx, cy - 40);
        ctx.lineTo(cx + fx, cy - 10);
        ctx.stroke();
      }

      // Column capital
      ctx.fillStyle = isDusk ? '#c8b295' : '#f2e5ce';
      ctx.fillRect(cx - 14, cy - 48, 28, 7);
      ctx.strokeStyle = 'rgba(80, 52, 28, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 14, cy - 48, 28, 7);
      ctx.restore();
    } else if (tile.feature === 'brazier') {
      // Aegean Olive-Oil Brazier (hit or push into for 3x3 +4 FIRE blast)
      ctx.save();
      ctx.fillStyle = 'rgba(20, 24, 30, 0.3)';
      ctx.beginPath();
      ctx.ellipse(cx + 5, cy + 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bronze tripod legs & bowl
      ctx.strokeStyle = '#6c4121';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx - 5, cy - 14);
      ctx.moveTo(cx + 10, cy);
      ctx.lineTo(cx + 5, cy - 14);
      ctx.stroke();
      ctx.fillStyle = '#9c5b28';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 15, 13, 6.5, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#d48b3b';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 15, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dancing olive-oil flame & glow
      const flicker = Math.sin(time * 9 + tile.x) * 2;
      ctx.fillStyle = 'rgba(255, 145, 40, 0.28)';
      ctx.beginPath();
      ctx.arc(cx, cy - 22, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b2b';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 16);
      ctx.quadraticCurveTo(cx - 5, cy - 34 + flicker, cx, cy - 38 + flicker);
      ctx.quadraticCurveTo(cx + 6, cy - 32 + flicker, cx + 8, cy - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 16);
      ctx.quadraticCurveTo(cx, cy - 29 + flicker, cx + 4, cy - 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (tile.feature === 'prism') {
      // Solar Crystal Prism (refracts Solar Lens Beam orthogonally)
      ctx.save();
      ctx.fillStyle = 'rgba(18, 36, 48, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 6, cy + 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Carved limestone plinth
      ctx.fillStyle = '#e5d4b7';
      ctx.fillRect(cx - 12, cy - 9, 24, 9);
      ctx.strokeStyle = '#b0895a';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - 12, cy - 9, 24, 9);

      // Translucent faceted solar crystal
      const glow = 0.28 + 0.1 * Math.sin(time * 3.5);
      ctx.fillStyle = `rgba(114, 239, 221, ${glow})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 28, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#72efdd';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 50);
      ctx.lineTo(cx + 11, cy - 26);
      ctx.lineTo(cx, cy - 10);
      ctx.lineTo(cx - 11, cy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 250, 205, 0.72)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 50);
      ctx.lineTo(cx + 5, cy - 26);
      ctx.lineTo(cx, cy - 10);
      ctx.lineTo(cx - 2, cy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    } else if (tile.feature === 'olive') {
      // Mediterranean Olive Tree (grants +15% cover dodge)
      ctx.save();
      ctx.fillStyle = 'rgba(18, 35, 30, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx + 7, cy + 2, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gnarled trunk
      ctx.strokeStyle = '#6f4e37';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx - 3, cy - 12, cx + 2, cy - 22);
      ctx.stroke();

      const sway = Math.sin(time * 1.8 + tile.x) * 1.5;
      const puffs = [
        { dx: -10 + sway, dy: -26, r: 12, col: isDusk ? '#4a6b52' : '#6b9467' },
        { dx: 10 + sway, dy: -25, r: 11, col: isDusk ? '#3e5c47' : '#588157' },
        { dx: sway, dy: -33, r: 14, col: isDusk ? '#5f8266' : '#84a97c' },
      ];
      for (const p of puffs) {
        ctx.beginPath();
        ctx.arc(cx + p.dx, cy + p.dy, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.col;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawUnit(unit, tile, isSelected, isHovered, time) {
    const pos = gridToScreen(unit.x, unit.y, Math.max(0, tile ? tile.elev : 0));
    const bob = unit.archetype === 'harrier' || unit.archetype === 'arcanist' ? Math.sin(time * 3 + unit.x) * 3 : 0;
    const cx = pos.x + unit.hitOffset.x;
    const cy = pos.y + unit.hitOffset.y - bob;

    ctx.save();

    // Selection or Hover base ring
    if (isSelected) {
      drawDiamond(pos.x, pos.y, TILE_W * 0.72, TILE_H * 0.72);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (isHovered) {
      drawDiamond(pos.x, pos.y, TILE_W * 0.68, TILE_H * 0.68);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(16, 28, 36, 0.34)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 3, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const flash = unit.flashTimer > 0;
    const bodyCol = flash ? '#ffffff' : unit.accent;
    const trimCol = flash ? '#ffffff' : unit.trim;

    if (unit.archetype === 'lancer') {
      // Flowing cloak
      ctx.fillStyle = '#157685';
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 28);
      ctx.lineTo(cx - 19, cy - 5);
      ctx.lineTo(cx - 3, cy - 7);
      ctx.closePath();
      ctx.fill();
      // Armored torso + bronze shoulder pauldron & belt
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.roundRect(cx - 9, cy - 31, 18, 23, 5);
      ctx.fill();
      ctx.fillStyle = trimCol;
      ctx.fillRect(cx - 9, cy - 17, 18, 3);
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 28, 5, 0, Math.PI * 2);
      ctx.fill();
      // Corinthian crested Aegean helm
      ctx.fillStyle = '#f8f0dc';
      ctx.beginPath();
      ctx.arc(cx, cy - 37, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d98c2b';
      ctx.fillRect(cx - 3, cy - 38, 6, 3);
      ctx.fillStyle = trimCol;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 43);
      ctx.quadraticCurveTo(cx, cy - 55, cx + 10, cy - 40);
      ctx.closePath();
      ctx.fill();
      // Long diagonal bronze spear
      ctx.strokeStyle = '#7c4d25';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 3);
      ctx.lineTo(cx + 22, cy - 46);
      ctx.stroke();
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      ctx.moveTo(cx + 22, cy - 46);
      ctx.lineTo(cx + 29, cy - 55);
      ctx.lineTo(cx + 18, cy - 50);
      ctx.closePath();
      ctx.fill();
    } else if (unit.archetype === 'warden') {
      // Broad armored hoplite + bronze greaves
      ctx.fillStyle = '#8b4a2b';
      ctx.fillRect(cx - 9, cy - 9, 6, 9);
      ctx.fillRect(cx + 3, cy - 9, 6, 9);
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.roundRect(cx - 13, cy - 33, 26, 25, 6);
      ctx.fill();
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Horned crest helmet
      ctx.fillStyle = '#eadbc0';
      ctx.beginPath();
      ctx.arc(cx, cy - 39, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = trimCol;
      ctx.fillRect(cx - 11, cy - 46, 22, 4);
      // Massive carved Aegis shield with sun emblem
      ctx.fillStyle = '#c85a32';
      ctx.beginPath();
      ctx.arc(cx + 11, cy - 18, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(cx + 11, cy - 18, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (unit.archetype === 'arcanist') {
      // Golden astrolabe sun-halo behind Arcanist
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy - 35, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(114, 239, 221, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 35, 20, 7, 0.45, 0, Math.PI * 2);
      ctx.stroke();
      // Levitating sunlit robes + gold stole
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 34);
      ctx.lineTo(cx + 13, cy - 5);
      ctx.lineTo(cx - 13, cy - 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 31);
      ctx.lineTo(cx + 4, cy - 6);
      ctx.lineTo(cx - 4, cy - 6);
      ctx.closePath();
      ctx.fill();
      // Head & hood
      ctx.fillStyle = '#fff3d1';
      ctx.beginPath();
      ctx.arc(cx, cy - 38, 7.5, 0, Math.PI * 2);
      ctx.fill();
      // Prism staff
      ctx.strokeStyle = '#8b5e34';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 4);
      ctx.lineTo(cx - 14, cy - 44);
      ctx.stroke();
      ctx.fillStyle = trimCol;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 53);
      ctx.lineTo(cx - 8, cy - 45);
      ctx.lineTo(cx - 14, cy - 37);
      ctx.lineTo(cx - 20, cy - 45);
      ctx.closePath();
      ctx.fill();
    } else if (unit.archetype === 'ram') {
      // Heavy Obsidian Ram construct with bronze plating & pistons
      ctx.fillStyle = '#3a222d';
      ctx.fillRect(cx - 12, cy - 8, 6, 8);
      ctx.fillRect(cx + 6, cy - 8, 6, 8);
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.roundRect(cx - 16, cy - 28, 32, 22, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Curved bronze horns
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 29, 8.5, Math.PI * 0.6, Math.PI * 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 12, cy - 29, 8.5, -Math.PI * 0.7, Math.PI * 0.4);
      ctx.stroke();
      // Glowing ember furnace core
      ctx.fillStyle = '#ffdf6b';
      ctx.fillRect(cx - 7, cy - 21, 14, 4.5);
    } else if (unit.archetype === 'mortar') {
      // Squat tripod bronze turret + angled dorsal mortar barrel + furnace core
      ctx.strokeStyle = '#2e2438';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 2);
      ctx.lineTo(cx, cy - 16);
      ctx.lineTo(cx + 13, cy - 2);
      ctx.stroke();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.arc(cx, cy - 19, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b997d6';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Mortar barrel
      ctx.fillStyle = '#34293d';
      ctx.save();
      ctx.translate(cx, cy - 25);
      ctx.rotate(-0.55);
      ctx.fillRect(-5, -19, 10, 19);
      ctx.fillStyle = trimCol;
      ctx.fillRect(-6, -21, 12, 4);
      ctx.restore();
      // Furnace eye
      ctx.fillStyle = '#ff6b4a';
      ctx.beginPath();
      ctx.arc(cx, cy - 18, 4.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Gale Harrier flying clockwork hawk with twin bronze pinions
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 37);
      ctx.lineTo(cx + 24, cy - 26);
      ctx.lineTo(cx + 8, cy - 16);
      ctx.lineTo(cx, cy - 7);
      ctx.lineTo(cx - 8, cy - 16);
      ctx.lineTo(cx - 24, cy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(cx, cy - 23, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // High-ground badge for elevation 2 advantage
    if (tile && tile.elev === 2) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.92)';
      ctx.beginPath();
      ctx.roundRect(cx - 18, cy + 5, 36, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#132230';
      ctx.font = 'bold 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIGH +2', cx, cy + 14);
    }

    // Compact high-contrast HP bar + Shield badge above unit
    const barW = 36;
    const barH = 6;
    const bx = cx - barW / 2;
    const by = cy - 58;
    ctx.fillStyle = 'rgba(15, 23, 34, 0.85)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, barW + 2, barH + 2, 3);
    ctx.fill();

    const hpRatio = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = unit.team === 'hero' ? '#38d9a9' : '#ff5c6c';
    ctx.beginPath();
    ctx.roundRect(bx, by, barW * hpRatio, barH, 2);
    ctx.fill();

    // Unit HP number & shield pip
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${unit.hp}`, cx, by - 3);

    if (unit.shield > 0) {
      ctx.fillStyle = '#48cae4';
      ctx.beginPath();
      ctx.arc(bx + barW + 6, by + 3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#082032';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillText(`${unit.shield}`, bx + barW + 6, by + 6);
    }

    // Dim badge if hero already acted
    if (unit.team === 'hero' && unit.moved && unit.acted) {
      ctx.fillStyle = 'rgba(20, 30, 40, 0.72)';
      ctx.beginPath();
      ctx.arc(bx - 6, by + 3, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawOverlays(state, time) {
    const { grid } = state;

    // 1. Reachable move tiles (crisp translucent cyan outline + gentle fill)
    for (const m of state.reachableTiles) {
      const t = getTile(grid, m.x, m.y);
      if (!t) continue;
      const pos = gridToScreen(m.x, m.y, Math.max(0, t.elev));
      ctx.save();
      drawDiamond(pos.x, pos.y, TILE_W - 6, TILE_H - 4);
      ctx.fillStyle = 'rgba(56, 217, 232, 0.20)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 248, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Ability targetable tiles (amber-gold outline)
    for (const tg of state.targetTiles) {
      const t = getTile(grid, tg.x, tg.y);
      if (!t) continue;
      const pos = gridToScreen(tg.x, tg.y, Math.max(0, t.elev));
      ctx.save();
      drawDiamond(pos.x, pos.y, TILE_W - 8, TILE_H - 5);
      ctx.fillStyle = 'rgba(255, 196, 60, 0.24)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Red telegraphed enemy attack zones & directional intent arrows
    const pulse = 0.22 + 0.1 * Math.sin(time * 4.5);
    for (const enemy of state.units) {
      if (!enemy.alive || enemy.team !== 'enemy' || !enemy.intent) continue;
      const enemyTile = getTile(grid, enemy.x, enemy.y);
      const startPos = gridToScreen(enemy.x, enemy.y, Math.max(0, enemyTile ? enemyTile.elev : 0));

      for (const z of enemy.intent.tiles) {
        const zt = getTile(grid, z.x, z.y);
        if (!zt || zt.type === 'water') continue;
        const zPos = gridToScreen(z.x, z.y, Math.max(0, zt.elev));
        ctx.save();
        drawDiamond(zPos.x, zPos.y, TILE_W - 10, TILE_H - 6);
        ctx.fillStyle = `rgba(235, 59, 90, ${pulse})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 92, 110, 0.92)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.restore();
      }

      if (enemy.intent.center) {
        const ct = getTile(grid, enemy.intent.center.x, enemy.intent.center.y);
        const endPos = gridToScreen(enemy.intent.center.x, enemy.intent.center.y, Math.max(0, ct ? ct.elev : 0));
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 86, 102, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(startPos.x, startPos.y - 18);
        ctx.quadraticCurveTo((startPos.x + endPos.x) / 2, Math.min(startPos.y, endPos.y) - 48, endPos.x, endPos.y - 12);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Hovered target preview arrow + knockback trajectory + high-contrast preview badge
    const selected = state.units.find((u) => u.id === state.selectedUnitId && u.alive);
    if (selected && state.hoveredTile) {
      const isTargetable = state.targetTiles.some(
        (t) => t.x === state.hoveredTile.x && t.y === state.hoveredTile.y
      );
      const ability = selected.abilities[state.selectedAbilityIdx];
      if (isTargetable && ability) {
        const preview = previewAbility(state, selected, ability, state.hoveredTile.x, state.hoveredTile.y);
        if (preview) {
          const aTile = getTile(grid, selected.x, selected.y);
          const tTile = getTile(grid, state.hoveredTile.x, state.hoveredTile.y);
          const pA = gridToScreen(selected.x, selected.y, Math.max(0, aTile ? aTile.elev : 0));
          const pB = gridToScreen(state.hoveredTile.x, state.hoveredTile.y, Math.max(0, tTile ? tTile.elev : 0));

          // Curved amber attack arc
          ctx.save();
          ctx.strokeStyle = '#ffcf48';
          ctx.lineWidth = 3.5;
          ctx.shadowColor = 'rgba(255, 190, 40, 0.7)';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y - 22);
          ctx.quadraticCurveTo((pA.x + pB.x) / 2, Math.min(pA.y, pB.y) - 66, pB.x, pB.y - 22);
          ctx.stroke();

          // Knockback arrow onto cliff or wall
          if (preview.kb) {
            const kTile = getTile(grid, preview.kb.destX, preview.kb.destY);
            const kElev = kTile ? Math.max(0, kTile.elev) : 0;
            const pK = gridToScreen(preview.kb.destX, preview.kb.destY, kElev);
            ctx.strokeStyle = preview.kb.kind === 'water_ko' ? '#48cae4' : '#ff9f43';
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(pB.x, pB.y - 10);
            ctx.lineTo(pK.x, pK.y - 6);
            ctx.stroke();

            if (preview.kb.kind === 'water_ko') {
              ctx.setLineDash([]);
              ctx.fillStyle = 'rgba(72, 202, 228, 0.35)';
              ctx.beginPath();
              ctx.ellipse(pK.x, pK.y + 8, 22, 11, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#90e0ef';
              ctx.stroke();
            }
          }

          // Crisp Floating Target Preview Pill (anchored cleanly off-unit to prevent overlap)
          const pillText = preview.headline;
          const modText = preview.modifiers.slice(0, 2).join(' · ');
          ctx.font = 'bold 13px system-ui, sans-serif';
          const tw = Math.max(ctx.measureText(pillText).width, ctx.measureText(modText).width) + 26;
          const sideSign = pB.x >= canvas.width * 0.5 ? 1 : -1;
          const px = Math.max(120, Math.min(canvas.width - 120, pB.x + sideSign * (tw / 2 + 44)));
          const py = Math.max(96, pB.y - 36);

          ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(pB.x, pB.y - 20);
          ctx.lineTo(px - sideSign * (tw / 2), py - 4);
          ctx.stroke();

          ctx.fillStyle = 'rgba(11, 25, 39, 0.94)';
          ctx.strokeStyle = preview.kb?.kind === 'water_ko' ? '#48cae4' : '#ffd166';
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

    // 5. Active VFX effects (solar beam, leap ring, water splash)
    for (const fx of state.effects) {
      const t = fx.age / fx.duration;
      const fTile = getTile(grid, fx.fromX, fx.fromY);
      const tTile = getTile(grid, fx.toX, fx.toY);
      const p1 = gridToScreen(fx.fromX, fx.fromY, Math.max(0, fTile ? fTile.elev : 0));
      const p2 = gridToScreen(fx.toX, fx.toY, Math.max(0, tTile ? tTile.elev : 0));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (fx.kind === 'beam') {
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 10 * (1 - t * 0.6);
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - 26);
        ctx.lineTo(p2.x, p2.y - 20);
        ctx.stroke();
      } else if (fx.kind === 'splash') {
        for (let r = 0; r < 2; r++) {
          ctx.strokeStyle = '#caf0f8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(p2.x, p2.y + 8, 12 + t * 38 + r * 10, 6 + t * 18 + r * 5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (fx.kind === 'brazier') {
        ctx.fillStyle = 'rgba(255, 118, 38, 0.35)';
        ctx.beginPath();
        ctx.ellipse(p2.x, p2.y - 6, 48 + t * 28, 25 + t * 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p2.x, p2.y - 10, 14 + t * 30, 8 + t * 15, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Floating combat feedback callouts
    for (const ft of state.floatingTexts) {
      const t = ft.age / ft.duration;
      const ftTile = getTile(grid, ft.x, ft.y);
      const pos = gridToScreen(ft.x, ft.y, Math.max(0, ftTile ? ftTile.elev : 0));
      const yOff = -82 - t * 28;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.4);
      ctx.font = 'bold 13px system-ui, sans-serif';
      const w = ctx.measureText(ft.text).width + 16;
      ctx.fillStyle = 'rgba(11, 24, 38, 0.86)';
      ctx.beginPath();
      ctx.roundRect(pos.x - w / 2, pos.y + yOff - 14, w, 21, 6);
      ctx.fill();
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y + yOff + 1);
      ctx.restore();
    }
  }

  function renderBattle(state, time) {
    const width = canvas.width;
    const height = canvas.height;
    originX = width * 0.5;
    originY = height * 0.245;

    const isDusk = state.phase === PHASE_DUSK;
    drawBackdrop(width, height, state.phase, time);

    const { grid } = state;
    // Draw island tiles in strict isometric painter's order (x + y ascending)
    const order = [];
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        order.push({ x, y, tile: grid.tiles[y][x] });
      }
    }
    order.sort((a, b) => a.x + a.y - (b.x + b.y));

    for (const cell of order) {
      drawIsoTile(cell.tile, grid, isDusk, time);
    }

    // Draw overlays on top of terrain but below elevated props/units
    drawOverlays(state, time);

    // Draw props and living units in back-to-front painter's order
    for (const cell of order) {
      if (['wall', 'olive', 'brazier', 'prism'].includes(cell.tile.feature)) {
        drawFeatureProp(cell.tile, isDusk, time);
      }
      const unit = state.units.find((u) => u.alive && u.x === cell.x && u.y === cell.y);
      if (unit) {
        const isSelected = unit.id === state.selectedUnitId;
        const isHovered =
          state.hoveredTile && state.hoveredTile.x === unit.x && state.hoveredTile.y === unit.y;
        drawUnit(unit, cell.tile, isSelected, isHovered, time);
      }
    }
  }

  function renderCampaignMap(islands, completedIds, currentIslandIdx, time) {
    const width = canvas.width;
    const height = canvas.height;
    drawBackdrop(width, height, PHASE_SUNLIT, time);

    // Parchment-like coastal sea chart grid lines
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 225, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 80; x < width; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, height - 60);
      ctx.stroke();
    }
    for (let y = 80; y < height; y += 120) {
      ctx.beginPath();
      ctx.moveTo(60, y);
      ctx.lineTo(width - 60, y);
      ctx.stroke();
    }

    // Dashed sea route connecting the 5 islands
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    islands.forEach((isl, idx) => {
      const ix = isl.mapPos.x * width;
      const iy = isl.mapPos.y * height;
      if (idx === 0) ctx.moveTo(ix, iy);
      else ctx.lineTo(ix, iy);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw each stylized Aegean island silhouette + beacon node
    islands.forEach((isl, idx) => {
      const ix = isl.mapPos.x * width;
      const iy = isl.mapPos.y * height;
      const done = completedIds.includes(isl.id);
      const isNext = idx === currentIslandIdx;

      // Turquoise shallows halo
      ctx.fillStyle = 'rgba(114, 239, 221, 0.36)';
      ctx.beginPath();
      ctx.ellipse(ix, iy + 8, 56, 32, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Terracotta island cliff base
      ctx.fillStyle = '#b56c45';
      ctx.beginPath();
      ctx.ellipse(ix, iy + 7, 44, 22, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Limestone upper terrace
      ctx.fillStyle = done ? '#f6e7cb' : isNext ? '#ffe49e' : '#e2c59f';
      ctx.beginPath();
      ctx.ellipse(ix, iy, 40, 20, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isNext ? '#ffd166' : '#fff5e0';
      ctx.lineWidth = isNext ? 3 : 1.5;
      ctx.stroke();

      // Tiny citadel temple silhouette + pillar marker
      ctx.fillStyle = '#e9d8bc';
      ctx.fillRect(ix - 18, iy - 16, 6, 12);
      ctx.fillRect(ix + 12, iy - 16, 6, 12);
      ctx.fillStyle = '#d48155';
      ctx.beginPath();
      ctx.moveTo(ix - 22, iy - 16);
      ctx.lineTo(ix, iy - 26);
      ctx.lineTo(ix + 22, iy - 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = done ? '#2ec4b6' : isNext ? '#ff9f1c' : '#6c584c';
      ctx.beginPath();
      ctx.arc(ix, iy - 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(done ? '✓' : `${idx + 1}`, ix, iy);

      // Island title banner
      const label = `${idx + 1}. ${isl.name}`;
      ctx.font = 'bold 13px system-ui, sans-serif';
      const lw = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(13, 27, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(ix - lw / 2, iy + 30, lw, 26, 7);
      ctx.fill();
      ctx.strokeStyle = isNext ? '#ffd166' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = isNext ? '#ffe082' : '#f8f9fa';
      ctx.fillText(label, ix, iy + 47);
    });

    // Compass rose in bottom-right sea corner
    const rx = width - 92;
    const ry = height - 154;
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rx, ry, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 209, 102, 0.65)';
    ctx.beginPath();
    ctx.moveTo(rx, ry - 30);
    ctx.lineTo(rx + 6, ry);
    ctx.lineTo(rx, ry + 30);
    ctx.lineTo(rx - 6, ry);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rx - 30, ry);
    ctx.lineTo(rx, ry + 6);
    ctx.lineTo(rx + 30, ry);
    ctx.lineTo(rx, ry - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe599';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', rx, ry - 38);

    ctx.restore();
  }

  return {
    renderBattle,
    renderCampaignMap,
    screenToGrid,
    gridToScreen,
  };
}
