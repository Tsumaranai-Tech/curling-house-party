# curling-house-party

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Tsumaranai-Tech/curling-house-party/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Tsumaranai-Tech/curling-house-party/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Tidewater Curling — Granite on Glass.** A complete curling match on a harbour
sheet, seen from above: six ends, six stones each, hammer and last-stone
advantage, guards, draws, freezes and take-outs. Stones curl late as they
slow, sweeping melts the line farther and straighter, and granite collisions
roll the way physics says. Play the Marigold skip AI (three levels) or a
friend in 2-player hotseat. Generated rink audio — clacks, rumble, brooms,
crowd — with no files and no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Or open `game/index.html` directly. Everything the game loads lives under
`game/`; it makes no network requests.

## How to play

- **Aim** with the mouse (←/→ for fine adjustment); the dotted line previews
  the stone's curl.
- **Handle**: Q for in-turn, E for out-turn.
- **Weight**: hold mouse or SPACE to charge through the guard / draw /
  hit-and-roll / take-out zones, release to deliver.
- **Sweep**: hold mouse or S while your stone runs — it travels farther and
  holds its line, until the brooms tire.
- **Scoring**: the team with the stone closest to the button scores one per
  stone inside the opponent's best. Score and the hammer passes; blank the
  end and you keep it. Over a side or back line is out; short of the far hog
  line is hogged.
- Keys: 1 solo · 2 hotseat · 3 AI level · H help · P pause · M mute · R restart.

## Layout

- `game/` — the playable game: `index.html` plus small ES modules in
  `game/src/` (`config`, `physics`, `ai`, `render`, `audio`, `main`), each
  with one job.
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to
  the output and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `screenshots/` — real renders of the game (cover first).
- `shots.json` — the staged scenes the screenshots were taken from.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
