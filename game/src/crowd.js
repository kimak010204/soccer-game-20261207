'use strict';

/* crowd.js — the crowd around the pitch. Hundreds of little fans in
   the stands who bounce when the excitement rises, and the big GOAL!
   banner that fills the screen after a goal. */

function createCrowd() {
  const p = SOCCER_CONFIG.pitch;
  const W = SOCCER_CONFIG.canvasWidth;
  const H = SOCCER_CONFIG.canvasHeight;
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
  const fans = [];
  let seed = 1234567;
  function rand() {
    // Deterministic pseudo-random so the stands look the same every load.
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  }

  // Stands: strips above, below and beside the pitch.
  function addStrip(x0, y0, x1, y1, count) {
    for (let i = 0; i < count; i++) {
      fans.push({
        x: x0 + rand() * (x1 - x0),
        y: y0 + rand() * (y1 - y0),
        color: palette[Math.floor(rand() * palette.length)],
        phase: rand() * Math.PI * 2,
        energy: 0.4 + rand() * 0.6,
      });
    }
  }
  addStrip(p.x - 55, 8, p.x + p.w + 55, p.y - 12, 130); // north stand
  addStrip(p.x - 55, p.y + p.h + 12, p.x + p.w + 55, H - 8, 130); // south stand
  addStrip(8, p.y + 10, p.x - 12, p.y + p.h - 10, 45); // west stand
  addStrip(p.x + p.w + 12, p.y + 10, W - 8, p.y + p.h - 10, 45); // east stand

  return {
    fans,
    excitement: 0, // 0 calm .. 1 roaring; decays back to a murmur
    celebrate() { this.excitement = 1; },
    update(dt) {
      this.excitement = Math.max(0.12, this.excitement - dt * 0.25);
    },
  };
}

function drawCrowd(ctx, crowd, time) {
  for (const fan of crowd.fans) {
    // Fans bob gently; a roaring crowd jumps higher and faster.
    const bounce = Math.abs(Math.sin(time * (2 + crowd.excitement * 7) + fan.phase));
    const lift = bounce * (1 + crowd.excitement * 9) * fan.energy;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - lift, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* The GOAL! banner: big letters, team colour, slight pop-in scale. */
function drawGoalBanner(ctx, scoringTeam, celebrationLeft) {
  const cfg = SOCCER_CONFIG;
  const total = cfg.goalCelebrationSeconds;
  const progress = 1 - celebrationLeft / total;
  const pop = progress < 0.15 ? 0.6 + (progress / 0.15) * 0.4 : 1;
  const team = SOCCER_TEAMS[scoringTeam];
  const cx = cfg.canvasWidth / 2;
  const cy = cfg.canvasHeight / 2 - 40;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(-215, -58, 430, 116);
  ctx.strokeStyle = team.shirt;
  ctx.lineWidth = 4;
  ctx.strokeRect(-215, -58, 430, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -12);
  // Yellow on dark, never the team blue: the old blue-on-dark line
  // was unreadable at a glance.
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(team.name + ' score!', 0, 32);
  ctx.restore();
}
