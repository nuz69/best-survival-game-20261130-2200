# MARA — Last Light on Ember Isle

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/nuz69/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/nuz69/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A survival game for the [make.fun](https://make.fun) competition
**best-survival-game-20261130-2200** ($100 pot, 50 paid places).

Mara the cartographer washed up on Ember Isle with nothing but her compass.
By day she gathers wood, stone, berries and fiber. By night the wolves come.
Build a campfire to hold the dark back, raise a shelter, and live to see the
dawn of Day 4. Bold hunters take pelts with a torch — three make a warm cloak.
The cautious stay in the firelight and forage. Either way: survive.

## Play

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

Or open `game/index.html` straight from disk — the game is plain static files
(ES modules, no library, no network request) and works offline in a desktop
browser.

- **WASD / arrows** — move
- **E** — gather (hold near a tree, rock, berry bush or fiber grass)
- **1 / 2 / 3** — build campfire / shelter / torch
- **Space** — swing the torch
- **Q** — eat a berry
- **P** — pause

`?seed=N` fixes the island; `?shot=start|day|night|win&seed=N` stages one of
the four screenshot scenes instead of running the loop.

## Rules, as the game plays them

- **One cycle is 120 s: 75 s of day, 45 s of night.** The clock reads 06:00 at
  dawn and 18:00 at dusk.
- **Health + hunger:** hunger drains all day; at 0 you starve. Standing in
  campfire light at night warms you back up (+1 health/s).
- **Gathering:** channel 0.7 s per unit next to a node. Nodes carry 2–5 units
  and regrow a little each dawn.
- **Building:** campfire (5 wood + 3 stone, light radius 170), shelter
  (10 wood + 2 stone + 5 fiber — the win needs it standing), torch
  (2 wood + 1 fiber — the only way to fight).
- **Wolves:** 2 on night 1, one more each night, faster each night. Ordinary
  wolves circle the firelight and never step inside it. From night 2, an
  alpha charges straight through the light — 3 torch hits, and it flees.
- **Pelts:** every wolf driven off with the torch drops a pelt; 3 pelts craft
  a warm cloak (+25 max health).
- **Journal:** Mara writes one line each dawn she survives; the win needs the
  shelter standing at the dawn of Day 4 with all three entries.
- **Win / lose:** survive to the dawn of Day 4 with the shelter standing, or
  fall to wolves or starvation.

## What is in this repo

- `game/` — the game: `index.html` plus `src/` (config, random, world,
  render, input, sound, shots, main). No dependencies, no build step.
- `screenshots/` — 4 screenshots, staged by playing the real rules forward
  from a fixed seed (`shots.json` lists them).
- `main.ts` — the entry program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`, the
  summary the judge reads, with the vendored make.fun library.
- `serve.ts` — a static server for local play.
- `vendor/makefun-game.ts` — the make.fun library, unchanged.
- `transcripts.tar.gz` — the AI coding-agent transcripts behind this entry.

## License

MIT — see `LICENSE`.
