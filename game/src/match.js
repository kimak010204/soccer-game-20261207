'use strict';

/* match.js — the match itself: score, the 90-minute clock shown over
   120 real seconds, kickoffs, goal detection, celebration and the
   full-time whistle. A match state machine: 'play', 'goal',
   'fulltime'. */

function createMatch() {
  return {
    state: 'play', // 'play' | 'goal' | 'fulltime'
    score: { azure: 0, crimson: 0 },
    elapsed: 0, // real seconds played
    celebration: 0, // seconds left of the goal celebration
    lastScorer: null, // 'azure' | 'crimson' | null
    kickoffTeam: 'azure',
    startedAt: 0,
  };
}

function startMatch(match, sound) {
  match.state = 'play';
  match.score.azure = 0;
  match.score.crimson = 0;
  match.elapsed = 0;
  match.celebration = 0;
  match.lastScorer = null;
  match.kickoffTeam = 'azure';
  if (sound) sound.playWhistle(false);
}

/* Game-clock minutes: 120 real seconds stand for a 90-minute match. */
function matchClockMinutes(match) {
  return (match.elapsed / SOCCER_CONFIG.matchSeconds) * 90;
}

function formatMatchClock(match) {
  const mins = matchClockMinutes(match);
  const m = Math.floor(mins);
  const s = Math.floor((mins - m) * 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function matchHalfLabel(match) {
  return matchClockMinutes(match) < 45 ? '1ST HALF' : '2ND HALF';
}

/* Advance the clock and the celebration timer. Returns true when the
   match has just reached full time. */
function updateMatchClock(match, dt, sound) {
  if (match.state === 'fulltime') return false;
  if (match.state === 'goal') {
    match.celebration -= dt;
    if (match.celebration <= 0) {
      match.state = 'play';
      return false;
    }
    return false;
  }
  match.elapsed += dt;
  if (match.elapsed >= SOCCER_CONFIG.matchSeconds) {
    match.elapsed = SOCCER_CONFIG.matchSeconds;
    match.state = 'fulltime';
    if (sound) sound.playWhistle(true);
    return true;
  }
  return false;
}

/* Called when the ball crosses a goal line. Awards the goal and
   starts the celebration; the caller resets positions on kickoff.
   Guarded: a goal only counts while the match is in 'play', so a
   ball sitting past the line during the celebration can never
   re-register and soft-lock the match. Returns true on a new goal. */
function registerGoal(match, scoringTeam, sound) {
  if (match.state !== 'play') return false;
  match.score[scoringTeam] += 1;
  match.lastScorer = scoringTeam;
  match.state = 'goal';
  match.celebration = SOCCER_CONFIG.goalCelebrationSeconds;
  match.kickoffTeam = scoringTeam === 'azure' ? 'crimson' : 'azure';
  if (sound) sound.playGoalCheer();
  return true;
}

function isMatchOver(match) {
  return match.state === 'fulltime';
}
