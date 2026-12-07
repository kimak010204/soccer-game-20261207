'use strict';

/* main.js — the game loop and wiring: input, players, ball, match,
   crowd and rendering, plus the attract-mode AI that takes over the
   human team when nobody touches a key, and the __soccer hooks the
   screenshot maker uses to stage scenes. */

(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const sound = createSoundEngine();
  const input = createInput(canvas);
  const crowd = createCrowd();
  const match = createMatch();
  const ball = createBall();

  let azure = createTeamPlayers('azure');
  let crimson = createTeamPlayers('crimson');
  let allPlayers = azure.concat(crimson);
  let controlled = null;
  let carrier = null;
  let lastInputAt = performance.now();
  let attractMode = false;
  let lastTime = performance.now();
  let simTime = 0;
  let deadBallTimer = 0; // seconds the loose ball has sat untouched
  let deadBallNotice = 0; // seconds left to show the restart notice

  function allOutfield(teamKey) {
    return allPlayers.filter((pl) => pl.team === teamKey && pl.role !== 'keeper');
  }

  function resetPositions(kickoffTeam) {
    resetTeamPositions(azure, kickoffTeam);
    resetTeamPositions(crimson, kickoffTeam);
    placeBallAtCentre(ball);
    carrier = null;
    controlled = nearestPlayerTo(allOutfield('azure'), ball.x, ball.y);
  }

  function startFreshMatch() {
    startMatch(match, sound);
    resetPositions('azure');
  }

  function pickControlled() {
    // Control the Azure outfielder nearest the ball; switch only when
    // another is clearly closer, so control never flickers.
    const best = nearestPlayerTo(allOutfield('azure'), ball.x, ball.y);
    if (!best) return;
    if (!controlled || controlled.team !== 'azure' || controlled.role === 'keeper') {
      controlled = best;
      return;
    }
    const dBest = Math.hypot(best.x - ball.x, best.y - ball.y);
    const dCur = Math.hypot(controlled.x - ball.x, controlled.y - ball.y);
    if (dBest + 40 < dCur) controlled = best;
  }

  function updateControlled(dt) {
    if (!controlled) return;
    const move = input.moveVector();
    const sprinting = input.sprinting() && controlled.stamina > 1;
    controlled.sprinting = sprinting;
    const speed = SOCCER_CONFIG.walkSpeed * (sprinting ? SOCCER_CONFIG.sprintMultiplier : 1);
    if (move.x !== 0 || move.y !== 0) {
      controlled.x += move.x * speed * dt;
      controlled.y += move.y * speed * dt;
      controlled.vx = move.x * speed;
      controlled.vy = move.y * speed;
      controlled.faceX = move.x;
      controlled.faceY = move.y;
      lastInputAt = performance.now();
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }
    clampPlayerToPitch(controlled);
    updateStamina(controlled, dt);

    if (controlled.hasBall) {
      if (input.consumeClick()) {
        shootBall(ball, controlled, input.mouse.x, input.mouse.y, sound);
        carrier = null;
        lastInputAt = performance.now();
      } else if (input.consumeShoot()) {
        shootBall(ball, controlled, undefined, undefined, sound);
        carrier = null;
        lastInputAt = performance.now();
      } else if (input.consumePass()) {
        if (passBall(ball, controlled, azure, sound)) carrier = null;
        lastInputAt = performance.now();
      }
    }
  }

  function updateAi(dt) {
    for (const pl of allPlayers) {
      if (pl === controlled && !attractMode) continue;
      if (pl.role === 'keeper') {
        if (carrier === pl) {
          // Keeper with the ball: hold it only briefly, then
          // distribute upfield. A keeper must never stand on the
          // ball at his guard spot while play dies around him.
          pl.holdTime = (pl.holdTime || 0) + dt;
          if (pl.holdTime > 0.7) {
            const mates = allPlayers.filter((q) => q.team === pl.team);
            if (!passBall(ball, pl, mates, sound)) {
              // No team-mate in range: clear it up the pitch.
              const team = SOCCER_TEAMS[pl.team];
              kickBall(ball, team.attackX, (Math.random() - 0.5) * 0.6, 540, 60, pl.team, sound);
            }
            pl.holdTime = 0;
            carrier = null;
          }
        } else {
          pl.holdTime = 0;
          updateKeeper(pl, ball, dt);
        }
      } else {
        updateAiOutfielder(pl, ball, allPlayers, dt, sound, carrier);
      }
      clampPlayerToPitch(pl);
      updateStamina(pl, dt);
    }
  }

  /* Possession: a loose ball near a player is trapped and dribbled. */
  function updatePossession() {
    if (carrier) {
      if (!carrier.hasBall) carrier = null;
      return;
    }
    if (!ball.loose || ball.z > 12) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420) return; // too hot to trap
    const near = nearestPlayerTo(allPlayers, ball.x, ball.y);
    if (!near) return;
    const d = Math.hypot(near.x - ball.x, near.y - ball.y);
    if (d < SOCCER_CONFIG.playerRadius + SOCCER_CONFIG.ballRadius + 4) {
      near.hasBall = true;
      carrier = near;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      if (near.team === 'azure') pickControlled();
    }
  }

  function update(dt) {
    simTime += dt;
    crowd.update(dt);

    if (input.consumeMute()) sound.setMuted(!sound.isMuted());
    if (match.state === 'fulltime') {
      if (input.consumeRestart()) startFreshMatch();
      return;
    }

    // Attract mode: no input for 6 seconds and the AI plays Azure too,
    // so the game always looks alive on screen.
    attractMode = performance.now() - lastInputAt > 6000;

    const wasGoal = match.state === 'goal';
    updateMatchClock(match, dt, sound);
    if (match.state === 'play' && wasGoal) {
      resetPositions(match.kickoffTeam);
      sound.playWhistle(false);
    }
    if (match.state === 'goal') {
      // Celebration: freeze the ball where it is so it can neither
      // fly off the pitch nor re-trigger a goal while the banner
      // is up; players hold their spots until the kickoff reset.
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return;
    }

    updateControlled(dt);
    updateAi(dt);

    // An AI carrier that shot or passed has released the ball. Clear
    // the carrier NOW: otherwise the dribble step below snaps the
    // kicked ball back to the shooter's feet with loose=false, and
    // updatePossession then drops the carrier while leaving the ball
    // un-trappable — a zombie ball that rolls to a stop and can never
    // be collected again.
    if (carrier && !carrier.hasBall) carrier = null;

    if (carrier) {
      dribbleBallWithCarrier(ball, carrier);
      const foes = allPlayers.filter((pl) => pl.team !== carrier.team);
      if (trySteal(ball, carrier, foes, sound)) carrier = null;
    } else if (match.state === 'play') {
      const goal = updateBall(ball, dt, sound);
      if (goal === 'goal-azure' && registerGoal(match, 'azure', sound)) {
        // Stop the ball dead the moment the goal counts.
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        crowd.celebrate();
        carrier = null;
      } else if (goal === 'goal-crimson' && registerGoal(match, 'crimson', sound)) {
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        crowd.celebrate();
        carrier = null;
      }
    }

    updatePossession();
    if (carrier) pickControlled();

    // Dead-ball watchdog: a ball sitting still with no carrier for
    // 3 seconds (e.g. wedged near a goal, or left un-trappable)
    // restarts at the centre spot, so play can never die with the
    // ball sitting still. No distance exception: a trap happens
    // within a frame of anyone reaching the ball, so a ball still
    // for 3 s with no carrier is dead even with players next to it.
    if (match.state === 'play') {
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (!carrier && ballSpeed < 5 && ball.z === 0) {
        deadBallTimer += dt;
        if (deadBallTimer > 3) {
          placeBallAtCentre(ball);
          deadBallTimer = 0;
          deadBallNotice = 2.5;
        }
      } else {
        deadBallTimer = 0;
      }
    }
    if (deadBallNotice > 0) deadBallNotice -= dt;
  }

  function render() {
    drawPitch(ctx);
    drawCrowd(ctx, crowd, simTime);
    // Draw order: players behind the ball when it is high.
    const sorted = allPlayers.slice().sort((a, b) => a.y - b.y);
    for (const pl of sorted) {
      drawPlayer(ctx, pl, pl === controlled && match.state !== 'fulltime');
    }
    drawBall(ctx, ball);
    drawScoreboard(ctx, match);
    drawStaminaBar(ctx, controlled);
    drawControlHints(ctx);
    drawAimIndicator(ctx, input, controlled, ball);
    drawKickoffHint(ctx, match);
    drawDeadBallNotice(ctx, deadBallNotice);
    if (match.state === 'goal' && match.lastScorer) {
      drawGoalBanner(ctx, match.lastScorer, match.celebration);
    }
    if (match.state === 'fulltime') {
      drawFullTimeOverlay(ctx, match);
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  /* Scene hooks for screenshots: stage a real game state, rendered
     by the game's own code, and let the loop keep it alive. */
  window.__soccer = {
    state() {
      return {
        score: match.score,
        clock: formatMatchClock(match),
        matchState: match.state,
        ball: { x: ball.x, y: ball.y, z: ball.z },
        ballSpeed: Math.hypot(ball.vx, ball.vy),
        carrier: carrier ? carrier.team + '#' + carrier.number : null,
        deadBallTimer,
        controlled: controlled ? controlled.number : null,
      };
    },
    setScene(name) {
      if (name === 'kickoff') {
        startFreshMatch();
      } else if (name === 'play') {
        startFreshMatch();
        match.elapsed = 45;
        ball.x = 470;
        ball.y = 290;
        ball.vx = 260;
        ball.vy = 60;
        ball.vz = 0;
        ball.loose = true;
        carrier = null;
        // Spread the players into a midfield chase.
        for (const pl of allPlayers) {
          pl.x = pl.homeX + (Math.random() - 0.5) * 160;
          pl.y = pl.homeY + (Math.random() - 0.5) * 140;
          clampPlayerToPitch(pl);
        }
        lastInputAt = performance.now();
      } else if (name === 'goal') {
        startFreshMatch();
        match.score.azure = 1;
        match.score.crimson = 0;
        match.elapsed = 61;
        match.lastScorer = 'azure';
        match.state = 'goal';
        match.celebration = 2.4;
        crowd.celebrate();
        const p = SOCCER_CONFIG.pitch;
        ball.x = p.x + p.w + 12;
        ball.y = p.y + p.h / 2 - 6;
        ball.z = 0;
        ball.vx = 0;
        ball.vy = 0;
        ball.loose = true;
        carrier = null;
      } else if (name === 'fulltime') {
        startFreshMatch();
        match.score.azure = 2;
        match.score.crimson = 1;
        match.elapsed = SOCCER_CONFIG.matchSeconds;
        match.state = 'fulltime';
      }
    },
  };

  // Any key or click unlocks audio and counts as input.
  window.addEventListener('keydown', () => { sound.unlock(); lastInputAt = performance.now(); });
  canvas.addEventListener('mousedown', () => { sound.unlock(); lastInputAt = performance.now(); });

  resetPositions('azure');
  requestAnimationFrame(frame);
})();
