// Pocket Derby Soccer — shared constants: pitch size, teams, timings, tuning knobs.
// One job: every magic number lives here so the other files read like rules, not arithmetic.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits inside the crowd stands; everything is drawn in canvas pixels.
export const PITCH = {
  left: 90,
  top: 78,
  right: 1190,
  bottom: 642,
};
export const GOAL_MOUTH_HALF = 78; // half-height of the goal mouth, in pixels
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line
export const CROSSBAR_Z = 46; // a shot must be below this height to count as a goal

export const MATCH_SECONDS = 150; // 2:30 — a full match, then the whistle
export const GOAL_PAUSE_SECONDS = 3.0; // celebration time after a goal
export const KICKOFF_PAUSE_SECONDS = 1.2;

export const STEP = 1 / 60;

export const HOME = {
  id: 'home',
  name: 'Ember Foxes',
  short: 'FOX',
  kit: '#ff7a1a',
  trim: '#fff3e0',
  attackDir: 1, // attacks the right-hand goal
  squad: ['Finn', 'Milo', 'Ash', 'Rowan', 'Kai'],
};

export const AWAY = {
  id: 'away',
  name: 'Azure Waves',
  short: 'WAV',
  kit: '#1e6fff',
  trim: '#dff1ff',
  attackDir: -1, // attacks the left-hand goal
  squad: ['Nile', 'Reef', 'Coral', 'Tide', 'Marina'],
};

// Roles per side, in squad order: index 0 is the goalkeeper.
export const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];

export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 9;

// Movement tuning: pixels per second, stamina in points (0..100).
export const WALK_SPEED = 205;
export const SPRINT_SPEED = 305;
export const SPRINT_DRAIN = 26; // stamina per second while sprinting
export const STAMINA_REGEN = 15; // stamina per second while not sprinting
export const SPRINT_MIN = 12; // need this much stamina to start a sprint

export const PASS_SPEED = 520;
export const SHOT_SPEED = 640;
export const SHOT_RISE = 150; // upward velocity of a shot, so it visibly lifts off the grass
export const DRIBBLE_AHEAD = 20; // ball sits this far ahead of its carrier

export const TACKLE_RADIUS = 26;
export const TACKLE_COOLDOWN = 0.9;
export const POSSESSION_RADIUS = 24;
