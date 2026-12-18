Objective: build Floe Rush, a competitive penguin tap-out jam puzzle (next Ronda 32 game), TypeScript + canvas Telegram Mini App from the local Loopix code.
Branch: `feat/floe-rush` (new local repo `floe-rush`, no remote). Delivery: `ask-on-risk`. Test runner: `node --test` via `npm test`. Brief: docs/briefs/2026-12-17-floe-rush-new-game.md (approved 2026-12-17).

## Specs

- S1. "Pingüinos en hielo": a floe grid (6x6 growing to 8x8) of penguins (1 cell) and seals (2 cells) facing a direction; a tap slides the piece; clear path → it dives (+points); blocked → bonk and back, -3 s.
- S2. "60 s, choque = -3 s (Recommended)": 60 s round; next, bigger floe after each cleared one; score = animals in the water + floe bonuses.
- S3. Daily same seed for everyone, 3 tries (DEC-052); every generated floe can be emptied (reverse removal order); unit test over 200 seeds.
- S4. Skill gap: a careful bot scores clearly more than a random tapper.
- S5. Same features as the template: server replay validation, boards, challenge link + share card + story, Web Audio, ghost tutorial, privacy, stats, own Worker `floe-rush-api` + D1 `floe-rush`.
- S6. Look identity and First seconds as in the brief.
- S7. No publishing without Ignacio's OK.
- S8 (assumption). Tap encoded as `tick * 64 + y * 8 + x`.
- S9 (assumption). Points: penguin 10, seal 20, floe bonus 50; ranking score, then floes cleared.
- S10. "metamos más bichos grandes tipo oso polar, alguna ballena y así...  para que sean diferente sfoormas": walrus (2 across), polar bear (2x2), whale (3 long) besides penguin and seal; 10 points per cell.
- S11. "de musica ponele algo más frio diferente".

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S7 | inline | done | 149d6b5 template copy |
| T2 | S1-S4, S8, S9 | inline | done | rules commit; 12 tests incl. 200-seed solvable + skill gap |
| T3 | S5, S9 | inline | done | ad88d41; 46 server tests |
| T4 | S1, S5, S6 | inline | done | client commit; sound + tutorial tests |
| T5 | S5, S6 | inline | done | 72/72; browser play, crash -3 s, result, ?selftest PASS; docs/art/2026-12-17-first-build.jpg |
| T6 | S10 | inline | done | general shapes in rules, generator, renderer; 2 new tests; capture big-animals.jpg |
| T7 | S11 | inline | done | A minor glass-bell loop, 100 BPM |
| T8 | S7 | inline | done | github.com/Ronda-32-Games/floe-rush, Pages live; Worker skipped: no CLOUDFLARE_API_TOKEN secret visible to the repo |
| T9 | S7 | inline | done | BotFather /newapp on @ronda32games_bot, short name floerush, photo share-card.jpg, opens in Telegram Web |

## Log

- L1 (2026-12-17, Ignacio): "dale perfecto, hagamos el jam pero retematizalo con algo diferente... NOo voy a hacer repo del  Loopix por ahora, porque no creo que lo vaya a usar"
- L2: theme "Pingüinos en hielo (Recommended)"; round "60 s, choque = -3 s (Recommended)"; brief: "Approved, go ahead".
- L3: inline routes (one game, no parallel units).
- L4: generator fills every floe; ~45% of pieces free at start. Bots (delay 30): careful vs random tapper > 3x score; a random tapper in the browser crashed 18 times and ended at 8 s with 160 points.
- L5: phone playtest pending; tuning levers: crash seconds, floe table (size/pieces/seals), points.
- L6: Ignacio-only before publishing: GitHub repo Ronda-32-Games/floe-rush, BOT_TOKEN + STATS_TOKEN secrets, BotFather short name `floerush`.
- L7 (2026-12-17, Ignacio): "va my bien este, metamos más bichos grandes tipo oso polar, alguna ballena y así...  para que sean diferente sfoormas... de musica ponele algo más frio diferente Ya despues de esto se puede armar repo que este va a entrar"
- L8: rules fr-rules-2; generator rewritten without Sets (replay 1.9 ms); 74/74 tests.
- L9 (2026-12-18, Ignacio): "ka ,mientra sal juego fijate que ota vez juego  la primera como que se reseea y arranca". Cause: the first game is the ghost demo; any tap on the floe skipped it and loaded a different floe. Fix: taps on the demo do nothing, a Skip demo / Play! button leaves it, a big GO! marks the real start, no tap hint during the demo.
