// Screenshot staging: put the match in a photogenic state for each ?shot= scene,
// paint it twice and set window.__shotReady — the same code path the live game uses.

import { HOME, AWAY } from './config.js';
import { pitchCenterX, pitchCenterY } from './pitch.js';

function scatterForPlay(match) {
  const { players, ball } = match;
  const foxes = players.filter((p) => p.team.id === 'home');
  const waves = players.filter((p) => p.team.id === 'away');
  const spots = {
    fox: [
      [300, 300], [430, 470], [560, 220], [700, 430], [820, 300],
    ],
    wave: [
      [980, 360], [860, 180], [900, 540], [640, 300], [760, 500],
    ],
  };
  foxes.forEach((p, i) => { p.x = spots.fox[i][0]; p.y = spots.fox[i][1]; p.facing = 0; });
  waves.forEach((p, i) => { p.x = spots.wave[i][0]; p.y = spots.wave[i][1]; p.facing = Math.PI; });
  ball.owner = null;
  ball.x = 700;
  ball.y = 400;
  ball.z = 6;
  ball.vx = 380; // mid-pass, travelling toward the Foxes' forward
  ball.vy = -120;
  ball.vz = 0;
  ball.moving = true;
  match.controlled = foxes[4];
  match.clock = 74; // 01:14 on the clock
  match.scoreHome = 1;
  match.scoreAway = 0;
}

/** Stage one named scene on the match. Returns the screen to paint. */
export function stageShot(name, match) {
  if (name === 'start') {
    match.screen = 'title';
    match.scoreHome = 0;
    match.scoreAway = 0;
    match.clock = 0;
    return { screen: 'title' };
  }
  if (name === 'play') {
    scatterForPlay(match);
    match.screen = 'play';
    return { screen: 'play' };
  }
  if (name === 'goal') {
    scatterForPlay(match);
    // The ball is in the right-hand net, the crowd is roaring, the banner is up.
    match.ball.owner = null;
    match.ball.x = 1180;
    match.ball.y = pitchCenterY() - 20;
    match.ball.z = 12;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.vz = 0;
    match.ball.moving = false;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.clock = 118;
    match.goalBanner = 'GOAL! Ember Foxes score!';
    match.goalFlash = 1;
    match.screen = 'goal';
    return { screen: 'goal' };
  }
  if (name === 'end') {
    scatterForPlay(match);
    match.ball.owner = null;
    match.ball.x = pitchCenterX();
    match.ball.y = pitchCenterY();
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.z = 0;
    match.ball.moving = false;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.clock = 150;
    match.goalBanner = 'Full time — Ember Foxes win!';
    match.goalFlash = 0;
    match.screen = 'fulltime';
    return { screen: 'fulltime' };
  }
  return { screen: match.screen };
}

export { HOME, AWAY };
