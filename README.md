# Lantern Vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=open-world-01)
[![make.fun rank](https://make.fun/badge/best-open-world-game-20261224-0000/Laurent1031/open-world-01/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=open-world-01)
[![make.fun reward](https://make.fun/badge/best-open-world-game-20261224-0000/Laurent1031/open-world-01/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=open-world-01)

An open-world courier adventure: cross one whole valley on foot or by lantern cart, choose your roads, and light six landmarks before the festival at dusk.

## The world

Lantern Vale is a single valley, far larger than the screen: Emberwick Village and its plaza, the pine forest under Pinewatch Tower, the Windmill Crossroads where every road meets, the River Liss with its two wooden bridges, the Starfall Ruins, Beacon Point Lighthouse on the eastern shore, the five-roofed Lantern Pagoda on the rocky highland, and Sunfield Farm among the wheat fields. Mountains ring the vale and the sea closes it to the east, so the world's edge is a place, not a wall.

## The errand

The Festival of Lanterns begins at dusk, and every landmark's lantern is still unlit in a crate at Emberwick. You are the courier. The quest chain crosses the entire map — village, tower, crossroads, lighthouse, pagoda, farm, and home again — and each delivery lights that place up for the night: the lighthouse beam starts sweeping the sea, the pagoda's eaves glow, the crossroads shines for late travellers.

## How to travel

- **WASD / arrow keys** — walk (with weight: you gather speed and lean into it)
- **Shift** — sprint, while your stamina lasts
- **E** — talk, hang and light lanterns, ride or step down from the lantern cart
- **The cart** is much faster than walking, and far faster on roads than across fields — route choice is a real decision, and the coast road, the bridges and the forest cut all compete
- **M** — the full map of the vale, with the festival ledger and your golden road route
- **Click** — flag a waypoint (in the world, or on the big map); **wheel** — zoom; **P** — pause

A golden dotted route follows the road graph to your objective, a compass strip carries every landmark at its true bearing, the minimap and the big map are drawn from the same geography as the ground, and name plates label each landmark once you have discovered it. Eighteen glow-stars hide off the roads for couriers who wander. The nine villagers talk — stop with **E** and they will teach you the bridges, the shortcuts and where the stars hide. Weather moves over the vale: cloud shadows race the meadows, a shower cell wanders the valley and turns fields to soup for the cart, birds cross in a loose V and butterflies work the flowers. **N** toggles the procedural sound — birdsong by day, crickets after dark, wind, cart rumble and chimes, all synthesized, no audio files. The afternoon turns to dusk and then festival night while you travel — lantern posts light the roads home, and fireflies come out over the meadows.

## Running it

The game is static files under `game/` with no build step and no network: open `game/index.html` in a desktop browser, or serve the folder with any static server. Every pixel is procedural canvas art; there are no image, sound or font assets.

`main.ts` (Node 22, standard library only) is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots were staged with the game's own `?shot=1` … `?shot=4` scenes and rendered headlessly from the real game code.

## Source layout

- `game/src/world.js` — geography, landmarks, the road graph, routing, collision
- `game/src/quests.js` — the Festival of Lanterns quest chain
- `game/src/render.js` — procedural painting: pre-rendered ground, depth-sorted world, light
- `game/src/hud.js` — quest panel, compass, minimap, big map, title / pause / festival screens
- `game/src/input.js` — keyboard and mouse as intentions
- `game/src/dialogue.js` — what the nine villagers say: route knowledge, in their voices
- `game/src/weather.js` — cloud shadows, the wandering shower, bird flock, butterflies, rain
- `game/src/sound.js` — procedural WebAudio: birdsong, crickets, wind, cart rumble, chimes
- `game/src/main.js` — state, movement, cart, talk, discovery, day cycle, camera, staged shots

## License

MIT — see `LICENSE`.
