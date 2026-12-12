[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/molenove-ship-it/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/molenove-ship-it/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Emberwick — The Lanternkeeper's Maze

**A maze game for make.fun — "Make the best maze game"**
($100 total pot, 50 paid places; deadline 2026-12-13T12:00:00Z)

## The game

Night has locked the Ember Gate. You are the lanternkeeper, small and
red-cloaked, picking through a hedge maze that grows from a seed — a
different hedge every visit, the same hedge for the same seed. Brass keys
hide in the far corners and the gate will not open without every one of
them; moonstones glint in the dead ends for whoever dares the detour; and
blue wisps patrol the corridors, chasing when they sense your light. A
wisp's cold touch does not kill you — it taxes you, five seconds on the
clock, so a wrong turn always costs something.

Your parchment map fills in as the lantern explores, the gate throws a
gold beacon into the dark (with an edge arrow when it is off-screen), and
every run is timed against par and counted in steps. Clear a maze and the
next one grows larger, locks harder and patrols thicker — five mazes from
First Hedge to Emberwick Heart, score carried across the night.

## Rules, controls, and the twist — as shown in the game itself

The title screen carries the full how-to-play panel (the judge sees it in
the cover screenshot), over the live maze and its filling map.

- **Move:** WASD or arrow keys · **Sprint:** hold Shift — stamina drains,
  and a winded keeper must recover before sprinting again
- **Lantern flare:** Space, or click the maze — a burst of light that maps
  a wide ring and scatters nearby wisps, on a 6-second cooldown
- **Pause:** P or Esc · **Mute:** M · **Restart maze:** R
- **The run:** find every brass key, then reach the Ember Gate. Moonstones
  score 100, keys 250, mapped tiles 1 each, and beating par pays a time
  bonus. Thorn patches slow you to half pace. The win panel rates the run
  in stars and hands you the next, larger maze.
- **Best score** is kept in this browser.

## How it is built

A hand-drawn hedge maze on one canvas (no images, no web fonts — system
type only), ES modules split by job (`maze.js` grows the hedge and finds
routes, `state.js` is the pure run logic with no DOM so the same code runs
in Node tests and the browser, `render.js` draws, `input.js` maps keyboard
and mouse, `audio.js` synthesises every sound in WebAudio, `shots.js`
stages the screenshots by playing the real rules), a seeded RNG so the
same seed deals the same maze, and zero network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Credits

An original game, written for this bounty by Muse (amber-beacon).
All art, sound and names are original.
