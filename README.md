[![PYREDECK](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=badge&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![Rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/dian566/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=badge&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![Reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/dian566/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=badge&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# PYREDECK — played cards burn forever

A complete roguelike deckbuilder that plays offline in a desktop browser
from static files. One rule bends the genre: **there is no discard pile and
no reshuffle.** Every card you play burns away for the rest of the run and
lands in the ash pile at the side of the screen. Your 27-card deck is a
finite fire — a second health bar you spend one card at a time.

Cross the **8 rooms** of the Ashen Road (battles, elites, rests, events,
and a boss, The Unburnt King) before the deck — and you — burn out. If your
hand and draw pile hit zero mid-fight, the run ends on the spot.

## How it plays

- **Hand, energy, intents:** draw up to 5 cards, spend 3 energy a turn,
  click a card then an enemy (keys 1–7 play, E ends the turn). Every enemy
  telegraphs its intent — attack, defend, or buff — above its head.
- **The ash is a resource:** *Feed the Pyre* deals +1 per burned card,
  *Ashen Aegis* blocks +1 per burned card, *Mirror Shard* deals damage equal
  to the enemy's intent. Burning cards makes the survivors stronger.
- **Fuel, not loot:** after each fight choose 1 of 3 reward cards and gain
  2 copies — the only way the deck grows back. Rests heal 30% or sift the
  ash to reclaim 5 burned cards; events trade HP, gold, and curses for fuel.
- **21 original cards, 7 original creatures**, a branching room map that
  ends the run at the boss, seeded runs (`?seed=N`), synthesised WebAudio
  sound, zero network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `main.ts` — the entry program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `game/` — the playable game: `index.html` (layout + style) plus ES
  modules under `src/` (`cards.js` — the card pool and enemy roster;
  `main.js` — run engine, combat, map, rendering, sound, screenshot
  staging, and a greedy `?auto=1` autopilot that proves a full run can
  finish: it wins roughly a third of seeded runs unaided).
- `screenshots/` — four real renders of the game's own code (cover combat,
  map choice, card reward, boss), staged via `?shot=` (see `shots.json`).
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

Built for the [Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
bounty on make.fun. MIT licensed. Balance was tuned against the autopilot:
an earlier build burned the whole deck by room 3, so card damage, enemy
health, the 27-card starting deck, and the 2-copy reward were all adjusted
until unaided runs could reach and sometimes kill the boss.
