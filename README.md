# Emberfall Duels ⚔️🔥

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Devfina05/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Devfina05/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

An original card battler for the make.fun bounty **"Make the best card game"**.
You are **Wren, Ember Warden**; across the table sits **Malach, the Ashen
Herald**, an AI duelist who takes lethal, makes winning trades, pops your
wards and holds his Wildfire until it hurts. Reduce his ❤ life to zero first.

![Emberfall Duels — mid-duel](screenshots/2-play.jpg)

## How to play

- ◆ **Embers** grow by one each turn (up to 7) and refill. The orange gem on a
  card is its cost; the gold badge is **attack**, the red badge **health**.
- 🃏 Click a glowing card in your hand to play it (or press `1`–`8`). Cards
  that need a target — Spark creatures, burn spells — highlight every legal
  target; click one, or press `Esc` to cancel.
- ⚔️ Click a glowing creature, then an enemy creature or Malach himself, to
  attack. Defenders strike back, so trade wisely.
- 🛡️ **Guard** must be attacked first · **Rush** attacks the turn it arrives ·
  **Ward** negates the first blow · **Drain** heals your hero · **Spark**
  burns a chosen enemy on arrival · **Draw** refills your hand.
- 🏆 Three difficulties — **Story** (Malach ❤ 22), **Standard** (❤ 26) and
  **Ashen** (❤ 32, bigger hand). Empty decks cause escalating fatigue, so no
  duel stalls forever.
- ⌨️ `Enter`/`Space` end turn · `H` help · `M` sound. Synthesized sound
  effects, drifting-ember backdrop, floating combat numbers, battle log —
  all offline, no network requests, no libraries.

## Run it

Static files only — serve `game/` with any static server, or:

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot staging (real renders of the game's own code):
`?shot=title|play|win|loss&seed=1`.

## Layout

- `game/index.html` + `game/styles.css` — the table and card faces
- `game/src/cards.js` — the original 17-card pool, heroes, difficulties
- `game/src/engine.js` — pure rules engine (turns, combat, keywords, fatigue)
- `game/src/ai.js` — Malach's brain: lethal, trades, value plays
- `game/src/render.js` — DOM rendering of heroes, boards, hand, log
- `game/src/main.js` — input, animated foe turns, overlays, particles
- `game/src/audio.js` — WebAudio-synthesized sound, no audio files
- `game/src/shots.js` — deterministic screenshot positions
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
  (the kit's copy, unchanged)
- `screenshots/` — title, mid-duel, victory and defeat

## License

MIT — see [LICENSE](LICENSE).
