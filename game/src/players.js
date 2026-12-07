'use strict';

/* players.js — the players: formation spots, running with stamina,
   dribbling, passing, shooting, pressing, goalkeeping and tackling.
   Azure FC is the human team; Crimson Rovers are AI. The human
   controls the Azure outfield player nearest the ball. */

const PLAYER_NUMBERS = [1, 2, 3, 4, 5];
const PLAYER_ROLES = ['keeper', 'defender', 'defender2', 'midfielder', 'striker'];

function createTeamPlayers(teamKey) {
  const team = SOCCER_TEAMS[teamKey];
  const p = SOCCER_CONFIG.pitch;
  const players = [];
  for (let i = 0; i < 5; i++) {
    const role = PLAYER_ROLES[i];
    const [fx, fy] = SOCCER_FORMATIONS[role];
    // x is measured from the goal this team defends.
    const homeX = team.homeGoalX === 0
      ? p.x + fx * p.w
      : p.x + p.w - fx * p.w;
    const homeY = p.y + fy * p.h;
    players.push({
      team: teamKey,
      role,
      number: PLAYER_NUMBERS[i],
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      vx: 0,
      vy: 0,
      faceX: team.attackX,
      faceY: 0,
      stamina: SOCCER_CONFIG.staminaMax,
      sprinting: false,
      stealCooldown: 0,
      hasBall: false,
      holdTime: 0, // seconds the keeper has held the ball
      pressTarget: false,
    });
  }
  return players;
}

function resetTeamPositions(players, kickoffTeamKey) {
  for (const pl of players) {
    pl.x = pl.homeX;
    pl.y = pl.homeY;
    pl.vx = 0;
    pl.vy = 0;
    pl.hasBall = false;
    pl.holdTime = 0;
    pl.stamina = SOCCER_CONFIG.staminaMax;
    pl.stealCooldown = 0;
    pl.faceX = SOCCER_TEAMS[pl.team].attackX;
    pl.faceY = 0;
  }
  // Kickoff team lines up around the centre spot.
  const kickoff = players.filter((pl) => pl.team === kickoffTeamKey);
  const striker = kickoff.find((pl) => pl.role === 'striker');
  const mid = kickoff.find((pl) => pl.role === 'midfielder');
  if (striker && mid) {
    const p = SOCCER_CONFIG.pitch;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    striker.x = cx - SOCCER_TEAMS[kickoffTeamKey].attackX * 14;
    striker.y = cy - 8;
    mid.x = cx - SOCCER_TEAMS[kickoffTeamKey].attackX * 26;
    mid.y = cy + 10;
  }
}

/* Move a player toward a point at a given speed; returns true on arrival. */
function movePlayerToward(pl, tx, ty, speed, dt) {
  const dx = tx - pl.x;
  const dy = ty - pl.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    pl.vx = 0;
    pl.vy = 0;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  pl.x += (dx / dist) * step;
  pl.y += (dy / dist) * step;
  pl.vx = (dx / dist) * speed;
  pl.vy = (dy / dist) * speed;
  pl.faceX = dx / dist;
  pl.faceY = dy / dist;
  return step >= dist;
}

function clampPlayerToPitch(pl) {
  const p = SOCCER_CONFIG.pitch;
  const r = SOCCER_CONFIG.playerRadius;
  pl.x = Math.max(p.x + r, Math.min(p.x + p.w - r, pl.x));
  pl.y = Math.max(p.y + r, Math.min(p.y + p.h - r, pl.y));
}

/* Stamina: sprinting drains it, walking and standing refill it. */
function updateStamina(pl, dt) {
  const cfg = SOCCER_CONFIG;
  if (pl.sprinting && (Math.abs(pl.vx) > 1 || Math.abs(pl.vy) > 1)) {
    pl.stamina = Math.max(0, pl.stamina - cfg.staminaSprintDrain * dt);
  } else if (Math.abs(pl.vx) > 1 || Math.abs(pl.vy) > 1) {
    pl.stamina = Math.min(cfg.staminaMax, pl.stamina + cfg.staminaWalkRegen * dt);
  } else {
    pl.stamina = Math.min(cfg.staminaMax, pl.stamina + cfg.staminaIdleRegen * dt);
  }
  if (pl.stealCooldown > 0) pl.stealCooldown -= dt;
}

function nearestPlayerTo(players, x, y, teamKey, outfieldOnly) {
  let best = null;
  let bestDist = Infinity;
  for (const pl of players) {
    if (teamKey && pl.team !== teamKey) continue;
    if (outfieldOnly && pl.role === 'keeper') continue;
    const d = Math.hypot(pl.x - x, pl.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = pl;
    }
  }
  return best;
}

/* The ball sticks to its carrier, just ahead of the feet. */
function dribbleBallWithCarrier(ball, carrier) {
  ball.x = carrier.x + carrier.faceX * SOCCER_CONFIG.dribbleOffset;
  ball.y = carrier.y + carrier.faceY * SOCCER_CONFIG.dribbleOffset;
  ball.z = 0;
  ball.vx = carrier.vx * 0.9;
  ball.vy = carrier.vy * 0.9;
  ball.vz = 0;
  ball.loose = false;
  ball.lastTouch = carrier.team;
}

/* Pick the best pass target: a teammate ahead, in the facing cone,
   preferring forward progress and open space. */
function pickPassTarget(passer, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 20 || dist > 420) continue;
    const facing = (dx * passer.faceX + dy * passer.faceY) / dist;
    if (facing < -0.2) continue; // never pass backwards into trouble
    const forward = dx * SOCCER_TEAMS[passer.team].attackX;
    const score = facing * 2 + forward / 200 - dist / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (best) return best;
  // Fallback: nobody ahead (the passer is the furthest forward) —
  // pass to the nearest teammate instead of keeping a dead ball.
  let nearest = null;
  let nearestDist = Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    if (dist < nearestDist && dist < 420) {
      nearestDist = dist;
      nearest = mate;
    }
  }
  return nearest;
}

function passBall(ball, passer, teammates, sound) {
  const target = pickPassTarget(passer, teammates);
  if (!target) return false;
  passer.hasBall = false;
  // Lead the receiver slightly so the pass travels onto the run.
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  kickBall(ball, leadX - ball.x, leadY - ball.y, SOCCER_CONFIG.passSpeed, 0, passer.team, sound);
  if (sound) sound.playPass();
  return true;
}

function shootBall(ball, shooter, aimX, aimY, sound) {
  const p = SOCCER_CONFIG.pitch;
  const cy = p.y + p.h / 2;
  const goalX = SOCCER_TEAMS[shooter.team].attackX > 0 ? p.x + p.w : p.x;
  const tx = aimX !== undefined ? aimX : goalX;
  const ty = aimY !== undefined ? aimY : cy + (Math.random() - 0.5) * 30;
  shooter.hasBall = false;
  const dist = Math.hypot(goalX - shooter.x, cy - shooter.y);
  const speed = Math.min(SOCCER_CONFIG.shotSpeed, 480 + dist * 0.9);
  kickBall(ball, tx - ball.x, ty - ball.y, speed, SOCCER_CONFIG.shotRise, shooter.team, sound);
}

/* A defender touching the carrier knocks the ball loose. */
function trySteal(ball, carrier, defenders, sound) {
  for (const def of defenders) {
    if (def.stealCooldown > 0 || def === carrier) continue;
    const d = Math.hypot(def.x - ball.x, def.y - ball.y);
    if (d < SOCCER_CONFIG.stealRadius + SOCCER_CONFIG.playerRadius) {
      def.stealCooldown = SOCCER_CONFIG.stealCooldownSeconds;
      carrier.hasBall = false;
      const away = Math.atan2(ball.y - def.y, ball.x - def.x);
      kickBall(ball, Math.cos(away), Math.sin(away), 170, 30, def.team, sound);
      return def;
    }
  }
  return null;
}

/* --- AI ---------------------------------------------------------------- */

/* Formation anchor, shifted toward the ball so the team shapes up. */
function formationAnchor(pl, ball, hasPossession) {
  const p = SOCCER_CONFIG.pitch;
  const shift = hasPossession ? 0.16 : 0.05;
  const pullX = (ball.x - (p.x + p.w / 2)) * shift;
  const pullY = (ball.y - (p.y + p.h / 2)) * 0.12;
  return {
    x: pl.homeX + pullX * SOCCER_TEAMS[pl.team].attackX * 0.6,
    y: pl.homeY + pullY,
  };
}

/* Keeper: guard the line, track the ball, rush out for a close ball. */
function updateKeeper(pl, ball, dt) {
  const p = SOCCER_CONFIG.pitch;
  const cy = p.y + p.h / 2;
  const goalX = SOCCER_TEAMS[pl.team].homeGoalX === 0 ? p.x : p.x + p.w;
  const toward = SOCCER_TEAMS[pl.team].attackX;
  const ballDist = Math.hypot(ball.x - goalX, ball.y - cy);
  const ballComing = (ball.vx * toward < -40 && ballDist < 320) || ballDist < 90;

  let tx;
  let ty;
  let speed = SOCCER_CONFIG.keeperSpeed;
  if (ballComing && ball.z < 30) {
    // Rush to cut off the ball's line to goal.
    const t = Math.max(0, Math.min(1, (goalX - ball.x) / (ball.vx || 1)));
    tx = ball.x + ball.vx * Math.min(t, 0.4);
    ty = ball.y + ball.vy * Math.min(t, 0.4);
    speed = SOCCER_CONFIG.keeperSpeed * 1.15;
  } else {
    tx = goalX + toward * 26;
    ty = cy + (ball.y - cy) * 0.32;
    tx = Math.max(p.x, Math.min(p.x + p.w, tx));
    ty = Math.max(p.y + 30, Math.min(p.y + p.h - 30, ty));
  }
  movePlayerToward(pl, tx, ty, speed, dt);
}

/* AI outfield brain: press when defending, support and shoot when
   attacking, dribble up the pitch with the ball. */
function updateAiOutfielder(pl, ball, allPlayers, dt, sound, carrier) {
  const cfg = SOCCER_CONFIG;
  const team = SOCCER_TEAMS[pl.team];
  const hasPossession = carrier && carrier.team === pl.team;
  const defending = !hasPossession;
  const myTeam = allPlayers.filter((q) => q.team === pl.team);
  const foes = allPlayers.filter((q) => q.team !== pl.team);

  if (carrier === pl) {
    // With the ball: dribble at goal, shoot in range, pass if pressed.
    const p = cfg.pitch;
    const goalX = team.attackX > 0 ? p.x + p.w : p.x;
    const cy = p.y + p.h / 2;
    const distGoal = Math.hypot(goalX - pl.x, cy - pl.y);
    const nearestFoe = nearestPlayerTo(foes, pl.x, pl.y, null, false);
    const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - pl.x, nearestFoe.y - pl.y) : 999;
    if (distGoal < 250 && ball.z === 0) {
      shootBall(ball, pl, undefined, undefined, sound);
      return;
    }
    if (foeDist < 34 && Math.random() < 0.5) {
      if (passBall(ball, pl, myTeam, sound)) return;
    }
    // Dribble toward goal, veering away from the nearest foe.
    let tx = goalX;
    let ty = cy + (pl.y - cy) * 0.4;
    if (nearestFoe && foeDist < 70) {
      ty += (pl.y - nearestFoe.y) * 0.8;
    }
    movePlayerToward(pl, tx, ty, cfg.aiSpeed, dt);
    return;
  }

  if (defending) {
    // Nearest outfielder presses the carrier; the rest hold shape.
    const presser = nearestPlayerTo(myTeam, ball.x, ball.y, null, true);
    if (presser === pl) {
      const target = carrier || ball;
      movePlayerToward(pl, target.x, target.y, cfg.aiSpeed * 1.08, dt);
      return;
    }
  } else {
    // Attacking support: push up and offer a passing lane.
    const anchor = formationAnchor(pl, ball, true);
    const push = 60;
    movePlayerToward(pl, anchor.x + team.attackX * push, anchor.y, cfg.aiSpeed * 0.9, dt);
    return;
  }

  const anchor = formationAnchor(pl, ball, false);
  movePlayerToward(pl, anchor.x, anchor.y, cfg.aiSpeed * 0.85, dt);
}

function drawPlayer(ctx, pl, isControlled) {
  const cfg = SOCCER_CONFIG;
  const team = SOCCER_TEAMS[pl.team];
  const r = cfg.playerRadius;

  // Controlled-player ring, so the human always knows who they are.
  if (isControlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y + r * 0.7, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shirt, shorts, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y + r * 0.45, r * 0.55, 0, Math.PI);
  ctx.fill();

  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pl.x, pl.y);
  ctx.lineTo(pl.x + pl.faceX * (r + 3), pl.y + pl.faceY * (r + 3));
  ctx.stroke();

  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(pl.number), pl.x, pl.y - 1);

  // Stamina ring under a sprinting player.
  if (pl.sprinting && pl.stamina < 99) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, r + 9, -Math.PI / 2, -Math.PI / 2 + (pl.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
}
