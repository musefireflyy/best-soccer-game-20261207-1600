// The renderer: everything the eye sees, drawn on one canvas.
// The pitch and its markings, the stands and their crowd, the players in their kits,
// the ball (with its shadow, so a rising shot reads), the scoreboard and the screens.

import { CANVAS_W, CANVAS_H, PITCH, GOAL_MOUTH_HALF, GOAL_DEPTH, PLAYER_RADIUS, BALL_RADIUS } from './config.js';
import { pitchCenterX, pitchCenterY } from './pitch.js';
import { HOME, AWAY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const CROWD_COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c', '#8ecae6', '#ffb703'];

// A fixed crowd: each fan keeps their seat and colour, and jumps when the crowd roars.
function buildCrowd() {
  const fans = [];
  let seed = 20261207;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let x = 30; x < CANVAS_W - 30; x += 17) {
    for (const y of [16, 34, 52, 668, 686, 704]) {
      fans.push({ x: x + rand() * 8, y, c: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)], ph: rand() * 6.28 });
    }
  }
  return fans;
}

function drawCrowd(ctx, fans, time, excitement) {
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(0, 0, CANVAS_W, 68);
  ctx.fillRect(0, 652, CANVAS_W, 68);
  ctx.fillStyle = '#457b9d';
  ctx.fillRect(0, 64, CANVAS_W, 4);
  ctx.fillRect(0, 652, CANVAS_W, 4);
  for (const fan of fans) {
    const jump = excitement > 0.05
      ? Math.abs(Math.sin(time * 9 + fan.ph)) * 14 * excitement
      : Math.sin(time * 1.4 + fan.ph) * 1.2;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripes = 10;
  const w = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#37b24d' : '#2f9e44';
    ctx.fillRect(PITCH.left + i * w, PITCH.top, w + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  const cx = pitchCenterX();
  const cy = pitchCenterY();
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.top);
  ctx.lineTo(cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and penalty spots, both ends.
  for (const side of [-1, 1]) {
    const x0 = side === -1 ? PITCH.left : PITCH.right;
    const dir = side === -1 ? 1 : -1;
    ctx.strokeRect(x0, cy - 150, 150 * dir, 300);
    ctx.strokeRect(x0, cy - 78, 62 * dir, 156);
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0, cy - 150, 3, 0, Math.PI * 2);
    ctx.arc(x0, cy + 150, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [x, y] of [
    [PITCH.left, PITCH.top], [PITCH.right, PITCH.top],
    [PITCH.left, PITCH.bottom], [PITCH.right, PITCH.bottom],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = pitchCenterY();
  for (const [x, dir] of [[PITCH.left, -1], [PITCH.right, 1]]) {
    // Net: a pale box behind the line, with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + (dir === -1 ? -GOAL_DEPTH : 0), cy - GOAL_MOUTH_HALF, GOAL_DEPTH, GOAL_MOUTH_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const gy = cy - GOAL_MOUTH_HALF + (i * GOAL_MOUTH_HALF * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(x + (dir === -1 ? -GOAL_DEPTH : 0), gy);
      ctx.lineTo(x + (dir === -1 ? 0 : GOAL_DEPTH), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 3, cy - GOAL_MOUTH_HALF - 4, 6, 8);
    ctx.fillRect(x - 3, cy + GOAL_MOUTH_HALF - 4, 6, 8);
    ctx.fillRect(x - 3, cy - GOAL_MOUTH_HALF - 4, 6, GOAL_MOUTH_HALF * 2 + 8);
  }
}

function drawPlayer(ctx, p, isControlled, time) {
  // Soft shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit circle with a trim ring; the controlled player gets a bright marker.
  ctx.fillStyle = p.team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (isControlled) {
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 14);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 24);
    ctx.closePath();
    ctx.fill();
  }
  // Number and name.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(p.name, p.x, p.y + PLAYER_RADIUS + 12);
}

function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball rises above it when a shot lifts it.
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 2, BALL_RADIUS + lift * 0.06, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // The classic pentagon patch, so the ball reads even at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx - 7, by - 5);
  ctx.lineTo(bx - 2, by - 8);
  ctx.lineTo(bx + 2, by - 8);
  ctx.lineTo(bx + 7, by - 5);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#222222';
  ctx.stroke();
}

function drawScoreboard(ctx, match) {
  const w = 460;
  const h = 44;
  const x = (CANVAS_W - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,20,14,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cy = y + h / 2;
  ctx.fillStyle = HOME.kit;
  ctx.fillText(HOME.short, x + 52, cy);
  ctx.fillStyle = AWAY.kit;
  ctx.fillText(AWAY.short, x + w - 52, cy);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${match.scoreHome} : ${match.scoreAway}`, x + w / 2 - 46, cy);
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  const total = Math.floor(match.clock);
  const clock = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  ctx.fillText(clock, x + w / 2 + 78, cy);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStaminaBar(ctx, match) {
  const p = match.controlled;
  if (!p || match.screen !== 'play') return;
  const w = 200;
  const h = 12;
  const x = 18;
  const y = CANVAS_H - 34;
  const hint = 'WASD move · Space pass · Shift sprint · Click to shoot · P pause';
  // One solid panel for the bar and its hint, so neither fights the crowd behind it.
  ctx.fillStyle = 'rgba(10,20,14,0.94)';
  roundRect(ctx, x - 6, y - 18, w + 372, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA — ${p.name} (${p.team.short})`, x, y - 10);
  ctx.fillStyle = '#333333';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = p.stamina > 30 ? '#51cf66' : '#ffa94d';
  roundRect(ctx, x, y, Math.max(6, (w * p.stamina) / 100), h, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(hint, x + w + 18, y + 6);
}

function drawConfetti(ctx, time, excitement) {
  if (excitement <= 0.05) return;
  let seed = 7;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#ffffff', '#ff9f1c'];
  for (let i = 0; i < 70; i++) {
    const x = rand() * CANVAS_W;
    const fall = (time * 160 + rand() * 500) % 760;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, fall - 40, 6, 9);
  }
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(10,20,14,0.82)';
  roundRect(ctx, CANVAS_W / 2 - 330, 250, 660, 150, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffe66d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 56px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, CANVAS_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(sub, CANVAS_W / 2, 352);
}

function drawTitleScreen(ctx, match) {
  ctx.fillStyle = 'rgba(8,18,12,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('POCKET DERBY SOCCER', CANVAS_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Ember Foxes  vs  Azure Waves', CANVAS_W / 2, 250);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#dff1ff';
  ctx.fillText('A 5-a-side derby under the lights — 2 minutes 30 seconds, most goals wins.', CANVAS_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('WASD / arrows — move      Space — pass      Shift — sprint (uses stamina)', CANVAS_W / 2, 380);
  ctx.fillText('Click the pitch — shoot toward that spot      P — pause      R — restart', CANVAS_W / 2, 412);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press Enter or click to kick off', CANVAS_W / 2, 490);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Pass to shape a move, press high, shoot when the keeper is off his line. The crowd is watching.', CANVAS_W / 2, 560);
}

function drawFullTimeScreen(ctx, match) {
  ctx.fillStyle = 'rgba(8,18,12,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const winner = match.scoreHome === match.scoreAway
    ? 'A hard-fought draw'
    : match.scoreHome > match.scoreAway ? 'Ember Foxes take the derby!' : 'Azure Waves take the derby!';
  drawBanner(ctx, 'FULL TIME', `${HOME.name} ${match.scoreHome} — ${match.scoreAway} ${AWAY.name}`);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(winner, CANVAS_W / 2, 440);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press Enter to play again', CANVAS_W / 2, 486);
}

/** Build the renderer for a canvas. Call draw(match, screen, time) every frame. */
export function createRenderer(canvas) {
  // The canvas bitmap is set in the HTML itself (width/height attributes); confirm it here
  // so a game that never sets them can never render blank.
  if (canvas.width !== CANVAS_W || canvas.height !== CANVAS_H) {
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
  }
  const ctx = canvas.getContext('2d');
  const fans = buildCrowd();

  function draw(match, screen, time) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const excitement = Math.max(match.goalFlash || 0, screen === 'goal' ? 1 : 0);
    drawCrowd(ctx, fans, time, excitement);
    drawPitch(ctx);
    drawGoals(ctx);
    // The ball under the players, so a carrier visibly dribbles it.
    drawBall(ctx, match.ball);
    for (const p of match.players) {
      drawPlayer(ctx, p, screen === 'play' && match.controlled === p, time);
    }
    drawScoreboard(ctx, match);
    drawStaminaBar(ctx, match);
    if (screen === 'goal') {
      drawConfetti(ctx, time, 1);
      drawBanner(ctx, 'GOAL!', match.goalBanner.replace(/^GOAL! /, ''));
    }
    if (screen === 'title') drawTitleScreen(ctx, match);
    if (screen === 'paused') {
      drawBanner(ctx, 'PAUSED', 'Press P or Enter to carry on');
    }
    if (screen === 'fulltime') {
      drawConfetti(ctx, time, match.scoreHome !== match.scoreAway ? 0.6 : 0);
      drawFullTimeScreen(ctx, match);
    }
  }

  return { draw, canvas };
}
