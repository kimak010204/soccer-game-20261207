'use strict';

/* pitch.js — draws the pitch: mowing stripes, white markings,
   penalty areas, corner arcs and both goals with nets. */

function drawPitch(ctx) {
  const cfg = SOCCER_CONFIG;
  const p = cfg.pitch;
  const W = cfg.canvasWidth;
  const H = cfg.canvasHeight;

  // Surround: dark green apron around the playing surface.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, W, H);

  // Mowing stripes across the pitch.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.fillRect(p.x + (p.w / stripes) * i, p.y, p.w / stripes + 1, p.h);
  }

  // Pitch outline and markings, all in white.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;

  ctx.strokeRect(p.x, p.y, p.w, p.h);

  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(p.x + p.w / 2, p.y);
  ctx.lineTo(p.x + p.w / 2, p.y + p.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  drawPenaltyArea(ctx, p, 'left');
  drawPenaltyArea(ctx, p, 'right');

  // Corner arcs.
  const corners = [
    [p.x, p.y, 0],
    [p.x + p.w, p.y, Math.PI / 2],
    [p.x + p.w, p.y + p.h, Math.PI],
    [p.x, p.y + p.h, -Math.PI / 2],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, start, start + Math.PI / 2);
    ctx.stroke();
  }

  drawGoal(ctx, p, 'left');
  drawGoal(ctx, p, 'right');
}

function drawPenaltyArea(ctx, p, side) {
  const dir = side === 'left' ? 1 : -1;
  const x0 = side === 'left' ? p.x : p.x + p.w;
  const cy = p.y + p.h / 2;

  // Penalty box.
  ctx.strokeRect(
    side === 'left' ? x0 : x0 - 120,
    cy - 105,
    120,
    210
  );
  // Six-yard box.
  ctx.strokeRect(
    side === 'left' ? x0 : x0 - 52,
    cy - 62,
    52,
    124
  );
  // Penalty spot.
  ctx.beginPath();
  ctx.arc(x0 + dir * 84, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty arc.
  ctx.beginPath();
  ctx.arc(x0 + dir * 84, cy, 46, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
  ctx.stroke();
}

function drawGoal(ctx, p, side) {
  const cfg = SOCCER_CONFIG;
  const cy = p.y + p.h / 2;
  const gh = cfg.goalHalfHeight;
  const depth = cfg.goalDepth;
  const x0 = side === 'left' ? p.x : p.x + p.w;
  const gx0 = side === 'left' ? x0 - depth : x0;
  const gy0 = cy - gh;

  // Net: light mesh on a dark backing, so the goal reads at a glance.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(gx0, gy0, depth, gh * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(gx0 + (depth / 4) * i, gy0);
    ctx.lineTo(gx0 + (depth / 4) * i, gy0 + gh * 2);
    ctx.stroke();
  }
  for (let j = 1; j < 6; j++) {
    ctx.beginPath();
    ctx.moveTo(gx0, gy0 + (gh * 2 / 6) * j);
    ctx.lineTo(gx0 + depth, gy0 + (gh * 2 / 6) * j);
    ctx.stroke();
  }
  // Goal frame: thick white posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx0, gy0);
  ctx.lineTo(gx0, gy0 + gh * 2);
  ctx.moveTo(x0, gy0);
  ctx.lineTo(x0, gy0 + gh * 2);
  ctx.moveTo(gx0, gy0);
  ctx.lineTo(x0, gy0);
  ctx.moveTo(gx0, gy0 + gh * 2);
  ctx.lineTo(x0, gy0 + gh * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
}
