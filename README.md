# ASH TERRACE — Seed Courier of the Crater Terraces

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/rorkyendo/ash-terrace-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/rorkyendo/ash-terrace-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A complete offline flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200):
fly seed sorties over volcanic terraced paddies, an ash slope and a crater
cone, rendered as a projected triangle terrain mesh with three parallax
ridge layers, fog, moving cloud shadows and river reflection.

**Depth:** 12 sorties with different objectives (ring gates, seed drops,
clinic pod pickups, crater thermals, ashfall diversion, night lanterns,
rival race, bingo fuel, storm wall, graded landing final) • 2 airframes
with different stats • 18 refits • 12 achievements • 6 career ranks •
rival courier Bima on the minimap and in the debrief • per-part damage
(engine, wing L/R, tail, gear, hopper) • fuel bingo with a divert-or-push
decision • stall/buffet, crosswind gusts, ground effect • cockpit view
with 8 lit gauges plus chase view (C) • graded landing with a
flight-recorder debrief and altitude trace • procedural WebAudio.

## Play

Serve `game/` with any static server and open `index.html` — fully offline,
no network requests, keyboard + mouse.

- W/S throttle • arrow keys / mouse pitch & bank • SPACE drop seed
- C cockpit/chase • F flaps • G gear • B brake • Y/N push-on/divert
- P pause • R restart • H help • M mute

## Build / hand in

`node main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library.
Screenshots are real renders of the game (`?shot=1..4` deterministic scenes).

MIT licensed.
