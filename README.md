[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/musefireflyy/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/musefireflyy/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Pocket Derby Soccer

A 5-a-side soccer game for the [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty on make.fun. The **Ember Foxes** (orange) take on the **Azure Waves** (blue) in a 2-minute-30-second derby under the lights. Everything is original — own team names, own players, art drawn in code on canvas, sounds and crowd noise synthesised live with WebAudio.

## How to play

Serve the `game/` folder with any static server, then open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — every file the game loads lives under `game/`.

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move your player (the Fox with the yellow marker) |
| Space | Pass to the teammate most in your direction |
| Shift | Sprint — drains stamina, which refills when you ease off |
| Click the pitch | Shoot toward that spot (the shot rises off the grass) |
| Enter | Kick off / play again |
| P | Pause |
| R | Restart the match |

## What is in the game

- A full pitch: mown stripes, halfway line, centre circle, penalty boxes and spots, corner arcs, and two goals with nets.
- Two teams of five (keeper, two defenders, two forwards) with readable kits, shirt numbers and names.
- A ball that rolls, bounces and rises on shots, with its shadow staying on the grass so height reads.
- Passing that travels and leads its receiver, pressing defenders that cut lanes and tackle, forwards that make runs, and a keeper who dives at shots and plays the ball out from the back.
- Stamina that rewards shaping a move instead of chasing the ball: sprint to press or break away, then recover.
- A scoreboard (teams, score, clock) and a stamina bar for your player.
- A crowd in the stands that murmurs all match, jumps and roars on a goal, with confetti, a GOAL! banner, a goal horn and the referee's whistle.
- A match that ends: full time at 02:30, with the result and a restart.

## Layout

```
game/
  index.html          the page (canvas 1280x720)
  src/
    config.js         teams, timings and tuning numbers
    pitch.js          pitch geometry, goals, kickoff spots
    ball.js           ball physics, passes and shots
    players.js        movement, stamina, tackles, AI
    match.js          screens, clock, score, kickoffs
    render.js         pitch, crowd, players, ball, scoreboard, screens
    input.js          keyboard + mouse
    audio.js          WebAudio: kicks, whistle, horn, crowd
    shots.js          staged scenes for the screenshots
    main.js           boot and the game loop
screenshots/          4 real renders: title, live play, goal, full time
main.ts               the make.fun entry program (writes /output/dossier.json)
vendor/makefun-game.ts  the kit's dossier library, unchanged
```

## Entry

Built for the make.fun bounty **Make the best soccer game** (`best-soccer-game-20261207-1600`). `main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see [LICENSE](LICENSE).
