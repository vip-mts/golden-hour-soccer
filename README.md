[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/vip-mts/golden-hour-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/vip-mts/golden-hour-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Golden Hour Soccer

An original 5-a-side soccer game for the make.fun "Make the best soccer game" bounty. Amber Foxes vs Teal Sharks, two real minutes under the floodlights — ninety minutes on the clock, kickoff to full time.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests: `game/index.html` and its ES modules are the whole game.

## How it plays

- **Move** with WASD or the arrow keys. The player nearest the ball is yours; a white ring and arrow mark them.
- **Sprint** with Shift. Sprinting drains stamina (shown bottom left); tired players run slower and stamina comes back when you ease off.
- **Shoot** by holding Space to charge the power meter, then releasing. A hard shot rises off the grass and bends for the far corner, away from the keeper.
- **Pass** with X, or click anywhere: the ball goes to the best-placed team-mate — click near the goal and it becomes a shot instead.
- **P** pauses, **M** mutes. **R** starts a new match from the full-time screen.

## What's in the game

- A full match flow: title screen, kickoff countdown, live play, goal celebrations with confetti and a roaring crowd, and a full-time screen with scorers, shots, on-target counts and possession.
- Two teams of five (keeper + four outfielders) with their own shape: the nearest defender presses the ball, the second covers, team-mates push into space when their side has it, and the striker makes runs behind the defence.
- Goalkeepers who hold their line, shade toward the ball and dive at shots on target.
- Tackling with a short shield after a trap, so a tackle has to be earned; throw-ins and goal kicks keep the ball moving.
- A stadium that reacts: the crowd jumps on a goal, the net glows gold, and every whistle, kick and cheer is synthesised live with WebAudio — no audio files ship with the game.
- `?shot=start|play|goal|end` renders the title, a live midfield battle, a goal celebration and the full-time screen, for screenshots.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the loop and wiring
- `game/src/config.js` — every tuning number and the two teams
- `game/src/world.js` — the match: phases, clock, possession, tackles, passes, shots
- `game/src/physics.js` — ball and player movement, walls, goals
- `game/src/ai.js` — pressing, marking, supporting runs, goalkeepers
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sounds (whistle, kick, cheer, horn)
- `game/src/render.js` — the stadium, the pitch, the players, the screens
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code, taken in headless Chrome

## Entry

- Bounty: [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) — $100, 50 paid ranks, deadline 23:00 +07 on 2026-12-08.
- Wallet: `5hw13SJKTWmEpGPYwLmUEpHwo6gUfWTmyoLf8JxWUzsQ` (see `.makefun/owner.json`).
- License: MIT.
