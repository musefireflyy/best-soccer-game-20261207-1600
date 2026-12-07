// Pitch geometry: where the lines, boxes, spots and goals are, and the questions
// the rest of the game asks about them (is the ball in? did it cross the line?).

import { PITCH, GOAL_MOUTH_HALF, GOAL_DEPTH, CROSSBAR_Z } from './config.js';

export const pitchWidth = () => PITCH.right - PITCH.left;
export const pitchHeight = () => PITCH.bottom - PITCH.top;
export const pitchCenterX = () => (PITCH.left + PITCH.right) / 2;
export const pitchCenterY = () => (PITCH.top + PITCH.bottom) / 2;

/** The goal mouth a team defends: home defends the left line, away the right. */
export function defendedGoal(team) {
  const x = team.attackDir === 1 ? PITCH.left : PITCH.right;
  return { x, top: pitchCenterY() - GOAL_MOUTH_HALF, bottom: pitchCenterY() + GOAL_MOUTH_HALF };
}

/** The goal mouth a team attacks. */
export function attackedGoal(team) {
  const x = team.attackDir === 1 ? PITCH.right : PITCH.left;
  return { x, top: pitchCenterY() - GOAL_MOUTH_HALF, bottom: pitchCenterY() + GOAL_MOUTH_HALF };
}

/** Centre of the goal a team attacks — the shooter's target. */
export function attackGoalCenter(team) {
  const g = attackedGoal(team);
  return { x: g.x, y: pitchCenterY() };
}

/**
 * Did the ball cross a goal line inside the mouth and under the bar?
 * Returns 'home' | 'away' for the team that scored, or null.
 */
export function goalScoredBy(ball) {
  const cy = pitchCenterY();
  const insideMouth = ball.y > cy - GOAL_MOUTH_HALF && ball.y < cy + GOAL_MOUTH_HALF;
  if (!insideMouth || ball.z > CROSSBAR_Z) return null;
  if (ball.x < PITCH.left - 2) return 'away'; // ball in the left net: away attacked it
  if (ball.x > PITCH.right + 2) return 'home'; // ball in the right net: home attacked it
  return null;
}

/** Keep a point on the grass (balls may fly into the net, players may not). */
export function clampToPitch(p, margin = 0) {
  p.x = Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, p.x));
  p.y = Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, p.y));
  return p;
}

/** Kickoff spots for one side: the keeper guards their own goal, the rest take their half. */
export function kickoffSpots(team) {
  const cx = pitchCenterX();
  const cy = pitchCenterY();
  const d = team.attackDir;
  const ownGoalX = team.attackDir === 1 ? PITCH.left : PITCH.right;
  return [
    { x: ownGoalX + 46 * d, y: cy }, // goalkeeper, on their line
    { x: cx - 170 * d, y: cy - 130 },
    { x: cx - 170 * d, y: cy + 130 },
    { x: cx - 26 * d, y: cy - 52 },
    { x: cx - 26 * d, y: cy + 52 },
  ];
}
