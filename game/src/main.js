// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play, paused,
// goal celebration and full time.
//
// ?shot=start|play|goal|end (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP, MATCH_SECONDS } from './config.js';
import { createMatch, startMatch, stepMatch, clockText, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_GOAL, SCREEN_FULLTIME, EVENT_GOAL, EVENT_WHISTLE, EVENT_KICK } from './match.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch();
const renderer = createRenderer(canvas);
const audio = createAudio();

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastPassAt = 0;

  function startGame() {
    audio.unlock();
    startMatch(match);
    screen = SCREEN_PLAY;
    announce(`Kick off. ${match.scoreHome} ${match.scoreAway}. ${clockText(match)}.`);
    audio.whistle(1);
  }

  function playEventSounds(events) {
    if (events & EVENT_GOAL) {
      audio.goalHorn();
      announce(match.goalBanner);
    }
    if (events & EVENT_WHISTLE) {
      audio.whistle(3);
      announce(match.goalBanner);
    }
    if (events & EVENT_KICK) audio.kick();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();

    if (screen === SCREEN_PLAY) {
      const dir = input.direction();
      const click = input.takeClick();
      // A mouse click on the pitch shoots toward that spot (only with the ball).
      const shoot = click && match.ball.owner && match.ball.owner.team.id === 'home';
      // Space passes; a fresh press (not a hold) sends it once.
      const passHeld = input.passPressed();
      const pass = passHeld && now - lastPassAt > 350;
      if (pass) lastPassAt = now;
      const drive = {
        dx: dir.dx,
        dy: dir.dy,
        sprint: input.sprinting(),
        pass,
        shoot: Boolean(shoot),
        shootX: click ? click.x : undefined,
        shootY: click ? click.y : undefined,
      };
      while (accumulator >= STEP) {
        const events = stepMatch(match, drive, STEP);
        playEventSounds(events);
        // One-shot inputs must not repeat across the catch-up steps of one frame.
        drive.pass = false;
        drive.shoot = false;
        accumulator -= STEP;
        if (match.screen === SCREEN_GOAL || match.screen === SCREEN_FULLTIME) {
          screen = match.screen;
          accumulator = 0;
          break;
        }
      }
    } else if (screen === SCREEN_TITLE) {
      // The title screen idles over the kickoff formation.
      accumulator = 0;
    } else {
      // Goal celebration and full time tick on their own clock.
      while (accumulator >= STEP) {
        const events = stepMatch(match, null, STEP);
        playEventSounds(events);
        accumulator -= STEP;
        if (match.screen === SCREEN_PLAY) {
          screen = SCREEN_PLAY;
          break;
        }
        if (match.screen === SCREEN_FULLTIME && screen !== SCREEN_FULLTIME) {
          screen = SCREEN_FULLTIME;
        }
      }
      if (match.screen === SCREEN_FULLTIME) screen = SCREEN_FULLTIME;
    }

    renderer.draw(match, screen, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Pocket Derby Soccer. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

export { MATCH_SECONDS };
