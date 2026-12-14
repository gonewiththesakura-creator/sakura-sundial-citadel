// Aegean Archipelago Campaign Map renderer: stylized island coastlines,
// elevation contour rings, miniature temples & lighthouses, sea routes with triremes.

import { PHASE_SUNLIT } from './forecast.js';
import { drawAegeanBackdrop } from './board-geometry.js';

function drawCoastPolygon(ctx, cx, cy, rx, ry, seed) {
  ctx.beginPath();
  const pts = 14;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const wobble = 1 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.cos(a * 5 - seed);
    const px = cx + Math.cos(a) * rx * wobble;
    const py = cy + Math.sin(a) * ry * wobble;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawTrireme(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#8b4a2b';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(13, -4);
  ctx.lineTo(15, 0);
  ctx.lineTo(13, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff5db';
  ctx.fillRect(-4, -9, 9, 10);
  ctx.strokeStyle = '#d9534f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(5, -4);
  ctx.stroke();
  ctx.restore();
}

export function drawArchipelagoMap(ctx, width, height, islands, completedIds, currentIslandIdx, time) {
  drawAegeanBackdrop(ctx, width, height, PHASE_SUNLIT, time);
  ctx.save();

  // Delicate Aegean rhumb-line web radiating from compass rose
  const rx = 74;
  const ry = height - 142;
  ctx.strokeStyle = 'rgba(255, 244, 210, 0.12)';
  ctx.lineWidth = 1;
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(ang) * 38, ry + Math.sin(ang) * 38);
    ctx.lineTo(rx + Math.cos(ang) * 980, ry + Math.sin(ang) * 980);
    ctx.stroke();
  }

  // Sea chart grid & latitude/longitude lines (leave right side room for mission preview card)
  const mapW = width * 0.72;
  ctx.strokeStyle = 'rgba(255, 248, 225, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 70; x < mapW; x += 110) {
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, height - 80);
    ctx.stroke();
  }
  for (let y = 80; y < height - 60; y += 110) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(mapW, y);
    ctx.stroke();
  }

  // Dotted sea route connecting the 5 islands + miniature trireme markers
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  const points = islands.map((isl) => ({
    x: isl.mapPos.x * mapW + 30,
    y: isl.mapPos.y * height,
  }));
  points.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    drawTrireme(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x));
  }

  // Stylized Aegean island polygons with contour rings, temples, and lighthouses
  islands.forEach((isl, idx) => {
    const ix = points[idx].x;
    const iy = points[idx].y;
    const done = completedIds.includes(isl.id);
    const isNext = idx === currentIslandIdx;

    // Outer bathymetric coastal shelf contours
    drawCoastPolygon(ctx, ix, iy + 9, 86, 50, idx * 2.1);
    ctx.strokeStyle = 'rgba(130, 248, 255, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner turquoise reef & foam contour
    drawCoastPolygon(ctx, ix, iy + 8, 72, 42, idx * 2.1);
    ctx.fillStyle = 'rgba(114, 239, 221, 0.34)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 255, 255, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Terracotta coastal cliff polygon
    drawCoastPolygon(ctx, ix, iy + 7, 56, 31, idx * 2.1);
    ctx.fillStyle = '#b56c45';
    ctx.fill();

    // Stepped limestone upper terrace + contour
    drawCoastPolygon(ctx, ix, iy, 50, 26, idx * 2.1);
    ctx.fillStyle = done ? '#f6e7cb' : isNext ? '#ffe49e' : '#e2c59f';
    ctx.fill();
    ctx.strokeStyle = isNext ? '#ffd166' : '#fff5e0';
    ctx.lineWidth = isNext ? 3 : 1.5;
    ctx.stroke();

    drawCoastPolygon(ctx, ix, iy - 2, 31, 16, idx * 2.1 + 1);
    ctx.strokeStyle = 'rgba(140, 88, 52, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Marble temple silhouette + tiny harbor lighthouse
    ctx.fillStyle = '#faf2e1';
    ctx.fillRect(ix - 20, iy - 19, 6, 14);
    ctx.fillRect(ix + 14, iy - 19, 6, 14);
    ctx.fillStyle = '#d48155';
    ctx.beginPath();
    ctx.moveTo(ix - 25, iy - 19);
    ctx.lineTo(ix, iy - 30);
    ctx.lineTo(ix + 25, iy - 19);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff3d1';
    ctx.fillRect(ix + 26, iy - 22, 6, 16);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(ix + 29, iy - 24, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = done ? '#2ec4b6' : isNext ? '#ff9f1c' : '#6c584c';
    ctx.beginPath();
    ctx.arc(ix, iy - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : `${idx + 1}`, ix, iy);

    const label = `${idx + 1}. ${isl.name}`;
    ctx.font = 'bold 13px system-ui, sans-serif';
    const lw = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(13, 27, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(ix - lw / 2, iy + 36, lw, 26, 7);
    ctx.fill();
    ctx.strokeStyle = isNext ? '#ffd166' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = isNext ? '#ffe082' : '#f8f9fa';
    ctx.fillText(label, ix, iy + 53);
  });

  // Ornate compass rose
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rx, ry, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.72)';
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
  return points;
}
