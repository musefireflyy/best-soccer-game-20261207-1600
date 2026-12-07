// The ball: position, height (z), velocity, and the passes and shots that move it.
// A pass travels along the grass; a shot rises, then drops back to it.

import {
  BALL_RADIUS, PASS_SPEED, SHOT_SPEED, SHOT_RISE, DRIBBLE_AHEAD,
  POSSESSION_RADIUS, PITCH, GOAL_MOUTH_HALF,
} from './config.js';
import { pitchCenterY } from './pitch.js';

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: pitchCenterY(),
    z: 0, // height above the grass, in pixels
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it is loose
    lastTouch: null,
    moving: false,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Put the ball at the centre spot for a kickoff. */
export function resetBall(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = pitchCenterY();
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.moving = false;
}

/**
 * A loose ball rolls with friction, bounces off the ground when it was in the air,
 * and stays inside the nets once it crosses a goal line (the match code reads the goal
 * before the next step clamps it).
 */
export function stepBall(ball, dt) {
  if (ball.owner) return; // a dribbled ball follows its carrier
  const FRICTION = 0.55; // per-second decay of ground speed
  const BOUNCE = 0.45;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 420 * dt; // gravity pulls a rising shot back down
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -60) ball.vz = -ball.vz * BOUNCE;
    else ball.vz = 0;
  }
  const damp = Math.max(0, 1 - FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.moving = ballSpeed(ball) > 30 || ball.z > 2;

  // Sidelines and the back of the nets: the ball stays in the arena.
  const top = PITCH.top - 2;
  const bottom = PITCH.bottom + 2;
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.4; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.4; }
  const cy = pitchCenterY();
  const inMouth = ball.y > cy - GOAL_MOUTH_HALF && ball.y < cy + GOAL_MOUTH_HALF;
  if (!inMouth) {
    if (ball.x < PITCH.left) { ball.x = PITCH.left; ball.vx = Math.abs(ball.vx) * 0.4; }
    if (ball.x > PITCH.right) { ball.x = PITCH.right; ball.vx = -Math.abs(ball.vx) * 0.4; }
  } else {
    // Inside the mouth the net catches it a little past the line.
    if (ball.x < PITCH.left - 22) { ball.x = PITCH.left - 22; ball.vx = 0; }
    if (ball.x > PITCH.right + 22) { ball.x = PITCH.right + 22; ball.vx = 0; }
  }
}

/** The carrier dribbles: the ball rides just ahead of them, in their facing. */
export function carryBall(ball, carrier) {
  ball.x = carrier.x + Math.cos(carrier.facing) * DRIBBLE_AHEAD;
  ball.y = carrier.y + Math.sin(carrier.facing) * DRIBBLE_AHEAD;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.moving = Math.hypot(carrier.vx, carrier.vy) > 30;
}

/**
 * Kick the ball from `from` toward a point, at a speed; rise lifts it off the grass.
 * Returns the ball, now loose.
 */
export function kickBall(ball, from, targetX, targetY, speed, rise = 0) {
  const dx = targetX - from.x;
  const dy = targetY - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise;
  ball.lastTouch = from;
  ball.moving = true;
  return ball;
}

/** A ground pass to a teammate: the ball leads them a little, so it arrives in stride. */
export function passBall(ball, passer, receiver) {
  const lead = 0.35;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  return kickBall(ball, passer, tx, ty, PASS_SPEED, 0);
}

/** A shot at the goal the shooter's team attacks, with a rising ball. */
export function shootBall(ball, shooter, goalX, goalY) {
  // Aim slightly inside the far post so the shot reads as placed, not centred.
  const spread = 34;
  const aimY = goalY + (shooter.y > goalY ? -spread : spread) * 0.6;
  return kickBall(ball, shooter, goalX, aimY, SHOT_SPEED, SHOT_RISE);
}

/** Is a player close enough, and the ball slow enough, to take possession? */
export function canTakePossession(ball, player) {
  if (ball.owner) return false;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  return d < POSSESSION_RADIUS && ball.z < 26 && ballSpeed(ball) < 420;
}

export { BALL_RADIUS };
