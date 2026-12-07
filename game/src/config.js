'use strict';

/* config.js — every tunable constant for Azure Strikers Soccer.
   One place holds the pitch size, the teams, the match length and the
   physics numbers, so balancing the game never means hunting literals. */

const SOCCER_CONFIG = {
  canvasWidth: 960,
  canvasHeight: 600,
  // Playable pitch rectangle, in canvas pixels.
  pitch: { x: 80, y: 70, w: 800, h: 460 },
  goalHalfHeight: 42,
  goalDepth: 20,
  playerRadius: 11,
  ballRadius: 9, // readable at a glance; was 7
  // Real seconds of play; shown as a 90-minute match clock.
  matchSeconds: 120,
  goalCelebrationSeconds: 3,
  // Physics.
  ballFriction: 0.40, // per-second exponential damping of ball speed
  ballBounce: 0.62, // speed kept after a wall bounce
  ballGravity: 520, // px/s^2 pulling a rising shot back down
  // Movement.
  walkSpeed: 165,
  sprintMultiplier: 1.38,
  aiSpeed: 150,
  keeperSpeed: 205,
  // Stamina: sprint drains, walking and standing refill.
  staminaMax: 100,
  staminaSprintDrain: 26,
  staminaWalkRegen: 13,
  staminaIdleRegen: 22,
  // Shooting and passing.
  shotSpeed: 720,
  shotRise: 175,
  passSpeed: 540,
  dribbleOffset: 15,
  // Steal: a defender touching the carrier knocks the ball loose.
  stealCooldownSeconds: 0.9,
  stealRadius: 15,
};

/* Two original, fictional clubs. No real club names, badges or kits. */
const SOCCER_TEAMS = {
  azure: {
    key: 'azure',
    name: 'Azure FC',
    short: 'AZR',
    shirt: '#2563eb',
    shorts: '#dbeafe',
    trim: '#ffffff',
    attackX: 1, // attacks the right-hand goal
    homeGoalX: 0, // defends the left-hand goal
  },
  crimson: {
    key: 'crimson',
    name: 'Crimson Rovers',
    short: 'CRI',
    shirt: '#dc2626',
    shorts: '#fee2e2',
    trim: '#ffffff',
    attackX: -1, // attacks the left-hand goal
    homeGoalX: 1, // defends the right-hand goal
  },
};

/* 5-a-side formations: [x, y] as fractions of the pitch, from each
   team's own half (x measured from the goal it defends). */
const SOCCER_FORMATIONS = {
  keeper: [0.04, 0.5],
  defender: [0.28, 0.30],
  defender2: [0.28, 0.70],
  midfielder: [0.48, 0.5],
  striker: [0.66, 0.5],
};
