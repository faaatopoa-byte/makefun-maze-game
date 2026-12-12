[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/faaatopoa-byte/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/faaatopoa-byte/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Fogmap Labyrinth

A lantern maze game in five stages. You carry the only light in a fogged
labyrinth: the maze is drawn in full, but only where your lantern has been
does the map fill in — corridors, keys, traps and wardens stay dark until
you walk them. Every stage hides a brass key; the brass door before the
glowing exit only opens with it, and the wardens know the moment you pick
it up.

Wardens run a four-state mind — **patrol** a beat, **chase** what they see,
**search** your last trail when sight breaks, then **corner** the exit to
cut you off. Five kinds bend that mind: patrollers, intercepting hunters,
sentries that guard the key and door, wraiths that see far in darkness,
and the Keeper, the crowned boss of the fifth stage. Hide in fern alcoves,
sneak to shrink their sight, dash through gaps, or drop a decoy lantern and
let searchers chase the wrong light.

Nine hazards, each on its own clock: spike traps, flame vents, dart traps,
crumbling floors, timed gates, ice, mud that leaves a loud trail, darkness
that shrinks your lantern, and alarm bells — plus fake exits, rune
teleports, a silver key and a treasure chest in every stage. Clear a stage
and draft 1 of 3 perks from a pool of ten (Swift Boots, Aegis Charm, Exit
Sense, Coin Magnet, Long Dash, and more); they stack across the run.
Score, stage clock, steps, coins, hearts, keys and map percentage are
always on screen, and a near-miss escape builds a combo multiplier.

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and
open http://localhost:8080. The game runs offline from its own files and
loads nothing from the network.

Controls:

- Move: WASD, arrow keys, or click a corridor to walk there.
- Dash: Shift (or Space). Decoy lantern: Q. Hide / sneak: E or C.
- Pick a perk: click a card or press 1, 2, 3.
- Pause: P or Esc. Mute: M. Restart run: R.

`node playtest.mjs` drives the real simulation headlessly: stage
solvability, key-door-exit walks through all five stages, warden state
changes, hazards, hiding, decoys, map fill and dash.

## About this entry

Built for the make.fun Best Maze Game bounty:
https://make.fun/bounty/best-maze-game-20261212-1200

Plain canvas 2D, no libraries, no image or audio files: every wall, warden,
trap and sound is drawn or synthesized in code. Source is split one job per
file under `game/src/` (config, random, maze, enemies, hazards, perks,
world, render, hud, input, audio, shots, main). `main.ts` hands the game
in: it copies `game/` and `screenshots/` to the output folder and writes
the dossier with the vendored make.fun library.
