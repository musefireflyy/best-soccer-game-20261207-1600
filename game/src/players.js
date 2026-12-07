// The players: who they are, how they move, their stamina, and the AI that runs
// everyone the human is not controlling — pressing, covering, making runs, keeping goal.

import {
  HOME, AWAY, ROLES, PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED,
  SPRINT_DRAIN, STAMINA_REGEN, SPRINT_MIN, TACKLE_RADIUS, TACKLE_COOLDOWN,
} from './config.js';
import { clampToPitch, defendedGoal, attackedGoal, pitchCenterX, pitchCenterY } from './pitch.js';

export function createPlayers() {
  const makeSide = (team) => team.squad.map((name, i) => ({
    name,
    team,
    role: ROLES[i],
    number: i + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team.attackDir === 1 ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    tackleTimer: 0,
    aiTarget: null, // where the AI wants to be this frame
    hasBall: false,
  }));
  return [...makeSide(HOME), ...makeSide(AWAY)];
}

export function homePlayers(players) {
  return players.filter((p) => p.team.id === 'home');
}

export function awayPlayers(players) {
  return players.filter((p) => p.team.id === 'away');
}

export function teamOf(player) {
  return player.team;
}

export function opponentOf(player) {
  return player.team.id === 'home' ? AWAY : HOME;
}

/** Where a player holds their shape when the ball is elsewhere (formation anchor). */
export function formationSpot(player, ball) {
  const cx = pitchCenterX();
  const cy = pitchCenterY();
  const d = player.team.attackDir;
  const shift = (ball.x - cx) * 0.22; // the whole shape leans toward the ball
  const vShift = (ball.y - cy) * 0.18;
  switch (player.role) {
    case 'GK': {
      const goal = defendedGoal(player.team);
      return { x: goal.x + 34 * d, y: cy + (ball.y - cy) * 0.35 };
    }
    case 'DF':
      return { x: cx - 260 * d + shift, y: cy + (player.number === 2 ? -150 : 150) + vShift };
    default: // FW
      return { x: cx - 60 * d + shift * 1.4, y: cy + (player.number === 4 ? -110 : 110) + vShift };
  }
}

/**
 * Move a player toward a target at a speed, with acceleration so they feel weighty.
 * Sprinting costs stamina; out of breath, they jog.
 */
export function movePlayerToward(player, tx, ty, dt, wantSprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    player.sprinting = false;
    return;
  }
  const canSprint = wantSprint && player.stamina > SPRINT_MIN;
  const speed = canSprint ? SPRINT_SPEED : WALK_SPEED;
  player.sprinting = canSprint;
  if (canSprint) player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
  else player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * dt);
  const accel = 1400;
  const tx2 = (dx / dist) * speed;
  const ty2 = (dy / dist) * speed;
  player.vx += Math.max(-accel * dt, Math.min(accel * dt, tx2 - player.vx));
  player.vy += Math.max(-accel * dt, Math.min(accel * dt, ty2 - player.vy));
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (Math.hypot(player.vx, player.vy) > 20) {
    player.facing = Math.atan2(player.vy, player.vx);
  }
  clampToPitch(player, PLAYER_RADIUS);
}

/** A defender's tackle: close to the carrier, off cooldown, wins the ball. */
export function tryTackle(defender, ball, dt) {
  defender.tackleTimer = Math.max(0, defender.tackleTimer - dt);
  if (!ball.owner || ball.owner.team.id === defender.team.id) return false;
  if (defender.tackleTimer > 0) return false;
  const d = Math.hypot(ball.x - defender.x, ball.y - defender.y);
  if (d < TACKLE_RADIUS) {
    defender.tackleTimer = TACKLE_COOLDOWN;
    ball.owner = defender;
    defender.hasBall = true;
    return true;
  }
  return false;
}

/** The goalkeeper reads a shot: dives across the mouth when the ball is coming in fast. */
export function keeperStep(keeper, ball, dt) {
  const goal = defendedGoal(keeper.team);
  const d = keeper.team.attackDir;
  const shotComing = !ball.owner && Math.abs(ball.vx) > 300 &&
    ((d === 1 && ball.vx < 0) || (d === -1 && ball.vx > 0));
  if (shotComing) {
    // Dive toward the ball's line: fast, committed, and it costs stamina.
    movePlayerToward(keeper, keeper.x, ball.y, dt, true);
    return;
  }
  const spot = formationSpot(keeper, ball);
  movePlayerToward(keeper, spot.x, spot.y, dt, false);
}

/** One AI-controlled outfield player: press the carrier, or hold shape and offer a run. */
export function aiStep(player, ball, players, dt) {
  const carrier = ball.owner;
  const myTeam = players.filter((p) => p.team.id === player.team.id);
  const isClosest = myTeam
    .filter((p) => p.role !== 'GK')
    .every((p) => p === player || Math.hypot(ball.x - p.x, ball.y - p.y) >= Math.hypot(ball.x - player.x, ball.y - player.y));

  if (carrier && carrier.team.id !== player.team.id) {
    if (isClosest) {
      // Press: chase the carrier and try the tackle on contact.
      movePlayerToward(player, ball.x, ball.y, dt, true);
      tryTackle(player, ball, dt);
      return;
    }
    // Second defender cuts the passing lane between carrier and their nearest mate.
    const mates = players.filter((p) => p.team.id === carrier.team.id && p !== carrier);
    const nearest = mates.reduce((a, b) =>
      (Math.hypot(ball.x - a.x, ball.y - a.y) < Math.hypot(ball.x - b.x, ball.y - b.y) ? a : b), mates[0]);
    if (nearest) {
      movePlayerToward(player, (ball.x + nearest.x) / 2, (ball.y + nearest.y) / 2, dt, false);
      return;
    }
  }

  if (carrier && carrier.team.id === player.team.id) {
    if (player === carrier) return; // the carrier is driven by input or by aiCarrierStep
    // Make a run: push up the pitch, away from the carrier, into space.
    const spot = formationSpot(player, ball);
    const push = player.team.attackDir * 90;
    const spreadY = player.number === 2 || player.number === 4 ? -60 : 60;
    movePlayerToward(player, spot.x + push, spot.y + spreadY, dt, false);
    return;
  }

  // Loose ball: the closest chases it, everyone else holds shape.
  if (!carrier) {
    if (isClosest) {
      movePlayerToward(player, ball.x, ball.y, dt, true);
      return;
    }
  }
  const spot = formationSpot(player, ball);
  movePlayerToward(player, spot.x, spot.y, dt, false);
}

/** AI with the ball: dribble toward the goal, pass when pressed, shoot when in range. */
export function aiCarrierStep(carrier, ball, players, dt) {
  const goal = attackedGoal(carrier.team);
  const goalX = goal.x;
  const goalY = pitchCenterY();
  const distToGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);
  const pressers = players.filter((p) => p.team.id !== carrier.team.id &&
    Math.hypot(p.x - carrier.x, p.y - carrier.y) < 90);
  const mates = players.filter((p) => p.team.id === carrier.team.id && p !== carrier);
  if (distToGoal < 260 && pressers.length < 2) return 'shoot';
  if (pressers.length >= 2 && mates.length > 0) {
    // Pass to the mate with the most space ahead of them.
    const best = mates.reduce((a, b) => {
      const spaceA = Math.min(...players.filter((p) => p.team.id !== a.team.id)
        .map((p) => Math.hypot(p.x - a.x, p.y - a.y)));
      const spaceB = Math.min(...players.filter((p) => p.team.id !== b.team.id)
        .map((p) => Math.hypot(p.x - b.x, p.y - b.y)));
      return spaceA > spaceB ? a : b;
    });
    return { passTo: best };
  }
  // Dribble: toward the goal, steering around the nearest presser.
  let tx = goalX;
  let ty = goalY + (carrier.y < goalY ? -40 : 40);
  if (pressers.length > 0) {
    const p = pressers[0];
    ty = carrier.y + (carrier.y > p.y ? 60 : -60);
  }
  movePlayerToward(carrier, tx, ty, dt, carrier.stamina > 40);
  return 'dribble';
}

export { PLAYER_RADIUS };
