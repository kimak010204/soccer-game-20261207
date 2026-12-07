'use strict';

/* ball.js — the ball: position, height above the pitch, velocity,
   friction, wall bounces, goal-mouth openings and drawing.
   A shot "rises": z grows, the shadow stays on the grass and the
   drawn ball lifts and grows slightly with height. */

function createBall() {
  return {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    lastTouch: null, // team key that last touched the ball
    loose: true,
  };
}

function placeBallAtCentre(ball) {
  const p = SOCCER_CONFIG.pitch;
  ball.x = p.x + p.w / 2;
  ball.y = p.y + p.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.loose = true;
  ball.lastTouch = null;
}

/* One physics step. Returns 'goal-azure' | 'goal-crimson' | null. */
function updateBall(ball, dt, sound) {
  const cfg = SOCCER_CONFIG;
  const p = cfg.pitch;
  const cy = p.y + p.h / 2;
  const gh = cfg.goalHalfHeight;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= cfg.ballGravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * 0.35; // small bounce on landing
        if (sound) sound.playBounce();
      } else {
        ball.vz = 0;
      }
    }
  }

  // Air drag / grass friction.
  const damp = Math.exp(-cfg.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const r = cfg.ballRadius;
  // Goal-mouth height: a shot rises to z ≈ 29 at its peak
  // (shotRise 175 vs gravity 520), so the mouth must accept rising
  // mid-range shots (z 27-29 at the line) while still rejecting
  // balls clearly ballooned over the bar (z >= 40).
  const inMouth = Math.abs(ball.y - cy) < gh - 2 && ball.z < 40;

  // Goal lines: open at the mouth, solid posts elsewhere.
  if (ball.x - r < p.x) {
    if (inMouth) {
      if (ball.x < p.x - cfg.goalDepth) return 'goal-crimson';
    } else {
      ball.x = p.x + r;
      ball.vx = Math.abs(ball.vx) * cfg.ballBounce;
      if (sound && Math.abs(ball.vx) > 60) sound.playBounce();
    }
  }
  if (ball.x + r > p.x + p.w) {
    if (inMouth) {
      if (ball.x > p.x + p.w + cfg.goalDepth) return 'goal-azure';
    } else {
      ball.x = p.x + p.w - r;
      ball.vx = -Math.abs(ball.vx) * cfg.ballBounce;
      if (sound && Math.abs(ball.vx) > 60) sound.playBounce();
    }
  }
  // Touchlines always bounce the ball back in.
  if (ball.y - r < p.y) {
    ball.y = p.y + r;
    ball.vy = Math.abs(ball.vy) * cfg.ballBounce;
  }
  if (ball.y + r > p.y + p.h) {
    ball.y = p.y + p.h - r;
    ball.vy = -Math.abs(ball.vy) * cfg.ballBounce;
  }
  return null;
}

function kickBall(ball, dirX, dirY, speed, rise, teamKey, sound) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = rise || 0;
  ball.loose = true;
  ball.lastTouch = teamKey;
  if (sound) sound.playKick(Math.min(1, speed / 720));
}

function drawBall(ctx, ball) {
  const cfg = SOCCER_CONFIG;
  const lift = ball.z * 0.9;
  const scale = 1 + ball.z * 0.004;

  // Shadow stays on the grass and shrinks as the ball rises.
  const shadowScale = Math.max(0.45, 1 - ball.z * 0.006);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, cfg.ballRadius * shadowScale, cfg.ballRadius * 0.55 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ball: white with dark patches and a dark outline, so it reads
  // at speed; a short trail when it is moving fast.
  const bx = ball.x;
  const by = ball.y - lift;
  const r = cfg.ballRadius * scale;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    const tx = -ball.vx / speed;
    const ty = -ball.vy / speed;
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = 'rgba(248,250,252,' + (0.28 - i * 0.06) + ')';
      ctx.beginPath();
      ctx.arc(bx + tx * i * 9, by + ty * i * 9, r * (1 - i * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(bx, by, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.68, by + Math.sin(a) * r * 0.68, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
}
