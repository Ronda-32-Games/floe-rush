# Brief: Floe Rush (penguin tap-out puzzle, next Ronda 32 game)

- Game: floe-rush (working name) | Date: 2026-12-17 | Engine: web (TypeScript + canvas, DEC-059), starting from the local Loopix code (newest template: score/pictures server, column-free tap input to adapt)
- Goal: mechanic — a competitive tap-out jam puzzle, re-themed as penguins leaving a crowded ice floe
- Reference: the "traffic / parking jam escape" mechanic (Bus Fever Party, 14.8M downloads in Nov 2026 per PocketGamer.biz). Mechanic only; original theme, art and levels. Trend report: reports/2026-12-17-insight-report.md
- Current state: no repo. Loopix (local only, no repo planned) proved the template; Ignacio found it "not competitive enough", so this brief puts skill expression first.

## Core loop
- An ice floe grid (6x6 growing to 8x8). Penguins (1 cell) and lazy seals (2 cells, later floes) each face one direction (arrow on the belly).
- Tap a piece: it slides in its direction. Clear path → it dives into the sea (+1 per penguin, +2 per seal). Blocked → it slides to the blocker, bonks and waddles back to its cell: **-3 s on the clock**.
- Empty the floe → the next, bigger floe slides in (+floe bonus).
- Round: 60 s. Score = animals in the water + floe bonuses. Fast AND accurate players win; guessing costs time.
- Daily: same seed for everyone (floe order and layouts), 3 free tries (DEC-052). Practice: random seed.

## Why it competes better than Loopix
- Every tap is either right or a visible -3 s mistake: skill shows in the score.
- A floe has a correct order; reading it fast is the skill, not tapping fast.

## Scope
- In: core loop; seeded generator that guarantees every floe can be emptied (built in reverse removal order); difficulty ramp (grid size, piece count, seals); server replay validation (tap = tick * 64 + cell index); Daily, world/friends/group boards, challenge link + share card + story image; Web Audio SFX + music toggle; ghost tutorial; privacy page; own Worker `floe-rush-api` + D1 `floe-rush`.
- Out: coins, revives, ads, Stars (v1.1), level map, power-ups, bot alerts. No publishing (GitHub repo, Pages, Worker, BotFather) without Ignacio's OK.

## Done when
- [ ] A 60 s round plays end-to-end on the Moto G15 with one thumb; crashes cost 3 s and show it.
- [ ] Unit test: 200 seeds × all floes in a round can be emptied; same seed = same floes on two devices.
- [ ] A careful bot scores clearly more than a random tapper (skill gap test).
- [ ] Server replay validates scores (existing token + duration checks).
- [ ] Build + tests pass (`npm test`, `npm run build`); browser `?selftest` PASS.
- [ ] Browser capture saved in docs/art/.
- [ ] No template theme variable left at its Loopix value.
- [ ] Phone check with sound on: the 3 First seconds events are heard, the focus element is found without text.
- [ ] Look identity at the top of docs/art-board.md; rules in README.

## Budget
- Money: 0 (free tools only)
- Generation route: none — penguins, seals, ice and water drawn in canvas code; SFX synthesised in Web Audio; share images drawn with Pillow.
- Time: about 1 working day of agent time to playable; 1 polish session after your playtest.

## Look identity
- Mood: "crisp polar morning, cartoon-cute and splashy".
- Palette: background #CFEFFF (pale ice sky), panel #FFFFFF, ink #12324F (deep sea navy), primary #FF7A2F (beak orange), accent #2F6FED (sea blue).
- Type: Lilita One (titles, score) / Nunito (body), Google Fonts.
- UI shape: snow-cap buttons — rounded, white top edge like fresh snow, navy 3 px outline; panels like ice slabs with a soft cyan inner glow.
- Scene: the floe is a white-cyan slab with cracked edges floating on animated blue water; navy outline on every animal; no library pack. Differs from Loopix (butter/pink), Slice Stack and Orbit Hop (dark navy background + lime).

## First seconds
- Sound events: main action = quick ice "swish" + splash when it dives; error = cartoon "bonk" + small squeak; reward (floe cleared) = rising 3-note marimba + big splash. Source: Web Audio synth.
- Focus in the first 2 s: one penguin that can leave hops in place with a glowing orange arrow, plus a hand hint until the first tap. The -3 s pops in red over the timer on every crash.
- Music loop: Web Audio sectioned music engine, new bouncy preset (marimba lead, 116 BPM). No audio file, so no loop gap.

## Assets
- Reused: Loopix/Slice Stack template code (client shell, Worker, migrations, share pipeline, tests); Google Fonts Lilita One + Nunito (OFL).
- To generate: none.

## Model
- Model: sonnet | Effort: medium — a mechanic on a proven template. Switch to opus only if the floe generator's difficulty ramp needs heavy tuning.
