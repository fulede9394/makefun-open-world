# Embervale — The Lantern Road

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/fulede9394/makefun-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/fulede9394/makefun-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world adventure that runs entirely in a desktop browser
from static files: no build step, no network, no assets — every tree,
roof, wave and note of music is drawn or synthesised in code.

You are Wren of Emberwick. The Lantern Point light has gone dark, and the
only way to relight it is the old lantern road: gather moonpetals in
Whisperpine Forest, carry them to Keeper Wren on Windmill Hill, claim the
sunkey from the Sunken Court, and light the lighthouse over the
Shimmering Sea.

## Play it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server and open
`game/index.html`.

## The world

One hand-placed vale, 3400 × 2500 paces, crossed on foot or by roadster
cart along a packed-earth road network:

- **Emberwick Village** — inn, bakery, smithy, market stalls, a well,
  lantern posts and eight named villagers who wander, work and talk.
- **Whisperpine Forest & the Moonpetal Shrine** — dense pines, deer,
  and the glowing petals of the first quest step.
- **Windmill Hill** — a turning lattice-sailed windmill and its keeper.
- **Mirror Lake** — animated water, lilies, reeds, a fishing dock and a
  roadster waiting to be borrowed.
- **The Sunken Court** — a broken ring of pillars around the sun altar.
- **Barleyhollow Farm** — striped fields, a barn and grazing sheep.
- **Lantern Point** — the striped lighthouse on Gullcry Shore, its beam
  sweeping the sea once you relight it.

## Features

- A five-step quest chain with a quest tracker, distance readout, gold
  objective beacon, and a dashed route line on both maps.
- A circular minimap (terrain, roads, landmarks, objective, player
  arrow) and a full parchment **Map of Embervale** with labelled
  landmarks, star-shard marks and click-to-set waypoints.
- Three drivable roadster carts: enter and leave with E, accelerate,
  brake, reverse and steer; faster on the road, slower cross-country,
  with dust, headlights, a speedometer and a puttering engine.
- On foot: walk and sprint with a stamina bar, talk to villagers,
  gather quest items, and hunt 12 hidden star shards.
- Living details: wandering NPCs with name plates, sheep, shy deer,
  birds, chimney smoke, swaying trees, sparkling water, location
  banners, pickup sparkles and a firework celebration.
- Synthesised WebAudio music (plucked melody over warm pads) and sound
  effects; title screen, pause, restart and a quest-complete screen
  with journey time, distance and shard count.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk (or drive: W/S throttle, A/D steer) |
| Shift | Sprint (stamina) |
| E | Talk, gather, enter / leave a roadster, use quest objects |
| M | Open / close the map of Embervale |
| Mouse click | Set a waypoint (in world or on the map) |
| Mouse wheel | Zoom the camera |
| Space | Brake while driving |
| P / Esc | Pause |
| R | Restart the journey |
| Enter | Begin / keep exploring after the quest |

## Layout

- `game/index.html` — the page; loads the four scripts below.
- `game/world.js` — the vale: places, roads, generated trees, rocks,
  flowers, villagers, animals, carts and pickups.
- `game/render.js` — all canvas art: world, characters, carts, HUD,
  minimap, full map, title / pause / win screens.
- `game/main.js` — state, input, movement and driving physics, the
  quest chain, and deterministic `?shot=` scenes for screenshots.
- `game/audio.js` — WebAudio music and effects, no audio files.
- `main.ts` — copies `game/` and `screenshots/` to the output directory
  and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play.
- `screenshots/` — four real renders of the game (cover, on foot in the
  village, driving the lakeside road, and the full map mid-quest).
