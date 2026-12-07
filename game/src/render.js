'use strict';

/* render.js — everything drawn above the pitch: the scoreboard with
   both clubs and the match clock, the stamina bar, the control hints
   and the full-time overlay. */

function drawScoreboard(ctx, match) {
  const W = SOCCER_CONFIG.canvasWidth;
  const cx = W / 2;
  const y = 8;
  const w = 420;
  const h = 34;

  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px sans-serif';

  // Azure side.
  ctx.fillStyle = SOCCER_TEAMS.azure.shirt;
  ctx.fillRect(cx - w / 2 + 6, y + 7, 20, 20);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('AZR', cx - w / 2 + 32, y + h / 2 + 1);

  // Crimson side.
  ctx.fillStyle = SOCCER_TEAMS.crimson.shirt;
  ctx.fillRect(cx + w / 2 - 26, y + 7, 20, 20);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText('CRI', cx + w / 2 - 32, y + h / 2 + 1);

  // Score in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(match.score.azure + '  -  ' + match.score.crimson, cx, y + h / 2 + 1);

  // Clock and half, one line to the right of the board.
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.fillText(formatMatchClock(match) + '  ', cx + w / 2 + 14, y + h / 2 + 1);
  const clockWidth = ctx.measureText(formatMatchClock(match) + '  ').width;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(matchHalfLabel(match), cx + w / 2 + 14 + clockWidth, y + h / 2 + 1);
}

function drawStaminaBar(ctx, player) {
  if (!player) return;
  const x = 14;
  const y = SOCCER_CONFIG.canvasHeight - 34;
  const w = 170;
  const h = 12;

  ctx.fillStyle = 'rgba(2,6,23,0.7)';
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 18, w + 12, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA  #' + player.number, x, y - 10);

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, h);
  const frac = player.stamina / SOCCER_CONFIG.staminaMax;
  ctx.fillStyle = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#facc15' : '#ef4444';
  ctx.fillRect(x, y, w * frac, h);
}

function drawControlHints(ctx) {
  const W = SOCCER_CONFIG.canvasWidth;
  const H = SOCCER_CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move  ·  SPACE shoot  ·  X pass  ·  SHIFT sprint  ·  CLICK shoot at cursor  ·  M mute', W - 12, H - 14);
}

function drawAimIndicator(ctx, input, controlled, ball) {
  // No aim line until the mouse has actually moved: at load the
  // cursor sits at (0, 0) and the line would streak across the pitch.
  if (!controlled || !controlled.hasBall || !input.mouse.moved) return;
  const mx = input.mouse.x;
  const my = input.mouse.y;
  ctx.strokeStyle = 'rgba(250,204,21,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(mx, my);
  ctx.stroke();
  ctx.fillStyle = 'rgba(250,204,21,0.9)';
  ctx.beginPath();
  ctx.arc(mx, my, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawKickoffHint(ctx, match) {
  if (match.elapsed > 4 || match.state !== 'play') return;
  const team = SOCCER_TEAMS[match.kickoffTeam];
  ctx.fillStyle = 'rgba(2,6,23,0.75)';
  ctx.beginPath();
  ctx.roundRect(SOCCER_CONFIG.canvasWidth / 2 - 190, 56, 380, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.name + ' kick off — chase the ball!', SOCCER_CONFIG.canvasWidth / 2, 72);
}

/* Dead-ball notice: shown briefly after the watchdog restarts play. */
function drawDeadBallNotice(ctx, secondsLeft) {
  if (secondsLeft <= 0) return;
  ctx.fillStyle = 'rgba(2,6,23,0.75)';
  ctx.beginPath();
  ctx.roundRect(SOCCER_CONFIG.canvasWidth / 2 - 170, 56, 340, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Dead ball — restarted at centre', SOCCER_CONFIG.canvasWidth / 2, 72);
}

/* Full-time overlay: final score, winner line and restart prompt. */
function drawFullTimeOverlay(ctx, match) {
  const W = SOCCER_CONFIG.canvasWidth;
  const H = SOCCER_CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('FULL TIME', W / 2, H / 2 - 90);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(
    'Azure FC  ' + match.score.azure + '  -  ' + match.score.crimson + '  Crimson Rovers',
    W / 2, H / 2 - 30
  );

  let verdict;
  if (match.score.azure > match.score.crimson) verdict = 'Azure FC win the match!';
  else if (match.score.crimson > match.score.azure) verdict = 'Crimson Rovers win the match!';
  else verdict = 'Honours even — a hard-fought draw.';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px sans-serif';
  ctx.fillText(verdict, W / 2, H / 2 + 22);

  // Always visible: the old 500 ms blink hid the prompt in
  // screenshots half the time.
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R to play again', W / 2, H / 2 + 70);
}
