// The match: screens, the clock, the score, kickoffs and the whistle.
// A match is title -> play -> (goal -> kickoff)* -> full time, then restart.

import { HOME, AWAY, MATCH_SECONDS, GOAL_PAUSE_SECONDS, KICKOFF_PAUSE_SECONDS } from './config.js';
import { createBall, resetBall, stepBall, carryBall, passBall, shootBall, canTakePossession } from './ball.js';
import {
  createPlayers, homePlayers, awayPlayers, aiStep, aiCarrierStep, keeperStep,
  movePlayerToward, formationSpot,
} from './players.js';
import { kickoffSpots, attackedGoal, goalScoredBy, pitchCenterY } from './pitch.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1 << 0;
export const EVENT_WHISTLE = 1 << 1;
export const EVENT_KICK = 1 << 2;
export const EVENT_TACKLE = 1 << 3;

export function createMatch() {
  const players = createPlayers();
  const ball = createBall();
  const match = {
    players,
    ball,
    screen: SCREEN_TITLE,
    scoreHome: 0,
    scoreAway: 0,
    clock: 0, // seconds played
    pausedClock: 0,
    goalBanner: '',
    goalTimer: 0,
    kickoffTimer: 0,
    lastScorer: null,
    controlled: null, // the player the human drives (nearest Fox to the ball)
    goalFlash: 0, // crowd excitement, 0..1, decays after a goal
    events: EVENT_NONE,
  };
  placeKickoff(match, 'home');
  return match;
}

/** Put everyone on their kickoff spots; the named side takes the kickoff. */
export function placeKickoff(match, kickoffTeamId) {
  const { players, ball } = match;
  for (const side of [homePlayers(players), awayPlayers(players)]) {
    const team = side[0].team;
    const spots = kickoffSpots(team);
    side.forEach((p, i) => {
      p.x = spots[i].x;
      p.y = spots[i].y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = 100;
      p.tackleTimer = 0;
      p.hasBall = false;
      p.facing = team.attackDir === 1 ? 0 : Math.PI;
    });
  }
  resetBall(ball);
  // The kickoff taker stands on the ball, facing up the pitch.
  const taker = (kickoffTeamId === 'home' ? homePlayers(players) : awayPlayers(players))
    .find((p) => p.role === 'FW' && p.number === 4);
  taker.x = ball.x - 22;
  taker.y = ball.y;
  taker.facing = taker.team.attackDir === 1 ? 0 : Math.PI;
  ball.owner = taker;
  taker.hasBall = true;
  match.controlled = pickControlled(match);
  match.kickoffTimer = KICKOFF_PAUSE_SECONDS;
}

/** The human's player: the Fox nearest the ball (never the keeper). */
export function pickControlled(match) {
  const foxes = homePlayers(match.players).filter((p) => p.role !== 'GK');
  let best = foxes[0];
  let bestD = Infinity;
  for (const p of foxes) {
    const d = Math.hypot(match.ball.x - p.x, match.ball.y - p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function startMatch(match) {
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.clock = 0;
  match.goalBanner = '';
  match.goalFlash = 0;
  match.lastScorer = null;
  placeKickoff(match, 'home');
  match.screen = SCREEN_PLAY;
}

export function clockText(match) {
  const total = Math.floor(match.clock);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function scoreText(match) {
  return `${match.scoreHome} - ${match.scoreAway}`;
}

/**
 * The human's pass: to the teammate most in the direction the human is moving
 * (or facing), so a pass feels aimed, not random.
 */
export function humanPass(match) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team.id !== 'home') return false;
  const mates = homePlayers(match.players).filter((p) => p !== carrier);
  const dirX = Math.cos(carrier.facing);
  const dirY = Math.sin(carrier.facing);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - carrier.x;
    const dy = m.y - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    const alignment = (dx * dirX + dy * dirY) / len; // 1 = straight ahead
    const forward = m.x * carrier.team.attackDir; // prefer mates up the pitch
    const score = alignment * 2 + forward / 400 - len / 900;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  carrier.hasBall = false;
  passBall(ball, carrier, best);
  match.events |= EVENT_KICK;
  return true;
}

/** The human's shot: toward the goal the Foxes attack, rising off the grass. */
export function humanShoot(match, aimX, aimY) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team.id !== 'home') return false;
  const goal = attackedGoal(carrier.team);
  const cy = goalYOf(carrier);
  const tx = aimX !== undefined ? aimX : goal.x;
  const ty = aimY !== undefined ? aimY : cy + (carrier.y > cy ? -30 : 30);
  carrier.hasBall = false;
  shootBall(ball, carrier, tx, ty);
  match.events |= EVENT_KICK;
  return true;
}

function goalYOf(player) {
  return pitchCenterY();
}

/** Breathing room: distance to the nearest opponent. */
function spaceAround(player, players) {
  let best = Infinity;
  for (const q of players) {
    if (q.team.id === player.team.id) continue;
    const d = Math.hypot(q.x - player.x, q.y - player.y);
    if (d < best) best = d;
  }
  return best;
}

/**
 * One fixed step of the match. `drive` is the human's input for this step:
 * { dx, dy, sprint, pass, shoot, shootX, shootY }.
 * Returns the events that fired this step (goal, whistle, kick, tackle).
 */
export function stepMatch(match, drive, dt) {
  match.events = EVENT_NONE;
  const { ball, players } = match;

  if (match.screen === SCREEN_GOAL) {
    match.goalTimer -= dt;
    match.goalFlash = Math.max(0, match.goalFlash - dt * 0.25);
    stepBall(ball, dt);
    if (match.goalTimer <= 0) {
      placeKickoff(match, match.lastScorer === 'home' ? 'away' : 'home');
      match.screen = SCREEN_PLAY;
    }
    return match.events;
  }
  if (match.screen !== SCREEN_PLAY) return match.events;

  match.clock += dt;
  match.goalFlash = Math.max(0, match.goalFlash - dt * 0.1);

  // The human drives the controlled Fox; switch control to the Fox nearest the ball.
  const controlled = pickControlled(match);
  match.controlled = controlled;
  if (drive) {
    if (ball.owner === controlled) {
      if (drive.pass) humanPass(match);
      else if (drive.shoot) humanShoot(match, drive.shootX, drive.shootY);
    }
    if (drive.dx !== 0 || drive.dy !== 0) {
      const len = Math.hypot(drive.dx, drive.dy) || 1;
      const tx = controlled.x + (drive.dx / len) * 60;
      const ty = controlled.y + (drive.dy / len) * 60;
      movePlayerToward(controlled, tx, ty, dt, drive.sprint);
      controlled.facing = Math.atan2(drive.dy, drive.dx);
    } else {
      controlled.vx *= 0.85;
      controlled.vy *= 0.85;
      controlled.sprinting = false;
      controlled.stamina = Math.min(100, controlled.stamina + 15 * dt);
    }
  }

  // Everyone else thinks for themselves.
  for (const p of players) {
    if (p === controlled) continue;
    if (p.role === 'GK') {
      if (ball.owner === p) {
        // A keeper with the ball distributes at once: to the outfield mate
        // with the most space, like a goal kick played out from the back.
        const mates = players.filter((q) => q.team.id === p.team.id && q.role !== 'GK');
        const best = mates.reduce((a, b) => (spaceAround(a, players) > spaceAround(b, players) ? a : b), mates[0]);
        p.hasBall = false;
        passBall(ball, p, best);
        match.events |= EVENT_KICK;
      } else {
        keeperStep(p, ball, dt);
      }
      continue;
    }
    if (ball.owner === p) {
      const decision = aiCarrierStep(p, ball, players, dt);
      if (decision === 'shoot') {
        const goal = attackedGoal(p.team);
        p.hasBall = false;
        shootBall(ball, p, goal.x, pitchCenterY());
        match.events |= EVENT_KICK;
      } else if (decision && decision.passTo) {
        p.hasBall = false;
        passBall(ball, p, decision.passTo);
        match.events |= EVENT_KICK;
      }
      continue;
    }
    aiStep(p, ball, players, dt);
  }

  // The ball: dribbled by its owner, or rolling free.
  if (ball.owner) {
    carryBall(ball, ball.owner);
    ball.owner.hasBall = true;
  } else {
    stepBall(ball, dt);
    // Someone close to a slow ball takes it.
    for (const p of players) {
      if (canTakePossession(ball, p)) {
        ball.owner = p;
        p.hasBall = true;
        break;
      }
    }
  }

  // A tackle by an AI defender may have changed the owner; the keeper can smother it.
  for (const p of players) {
    if (p.role === 'GK' && !ball.owner) {
      const d = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (d < 30 && ball.z < 20 && Math.hypot(ball.vx, ball.vy) < 500) {
        ball.owner = p;
        p.hasBall = true;
      }
    }
  }

  // Did it cross the line?
  const scorer = goalScoredBy(ball);
  if (scorer) {
    if (scorer === 'home') match.scoreHome += 1;
    else match.scoreAway += 1;
    match.lastScorer = scorer;
    const team = scorer === 'home' ? HOME : AWAY;
    match.goalBanner = `GOAL! ${team.name} score!`;
    match.goalTimer = GOAL_PAUSE_SECONDS;
    match.goalFlash = 1;
    match.screen = SCREEN_GOAL;
    match.events |= EVENT_GOAL;
    return match.events;
  }

  // Full time?
  if (match.clock >= MATCH_SECONDS) {
    match.clock = MATCH_SECONDS;
    match.screen = SCREEN_FULLTIME;
    match.goalBanner = match.scoreHome === match.scoreAway
      ? 'Full time — a draw!'
      : `Full time — ${match.scoreHome > match.scoreAway ? HOME.name : AWAY.name} win!`;
    match.events |= EVENT_WHISTLE;
  }
  return match.events;
}
