# Floe Rush art board

## Look identity (approved with the brief, 2026-12-17)
- Mood: crisp polar morning, cartoon-cute and splashy.
- Palette: background #CFEFFF (pale ice sky) fading to sea #2F6FED / #1D4FB8, panel #FFFFFF, ink #12324F (deep sea navy), primary #FF7A2F (beak orange), accent #2F6FED (sea blue). Ice slab #F4FCFF with edge #9FDDF5; seal #8FA6B8.
- Type: Lilita One (titles, score, canvas labels) / Nunito (body), Google Fonts. Share images use Arial Black (system font) via Pillow.
- UI shape: snow-cap buttons (white top border, navy outline, solid navy drop shadow); white titles with a thick navy stroke.
- Scene: the floe is a white-cyan slab with a navy outline floating on animated waves; penguins, seals (#8FA6B8), walruses (#B07A55, tusks), polar bears (#FFF6E6, pink ears) and whales (#3D5A99, spout) drawn in canvas, each with a big orange direction arrow.

## First seconds
- Music: cold A minor loop (Am, Fmaj7, Cadd9, Esus4), glass-bell arpeggio and lead, ice-crackle hats, 100 BPM (changed from the 116 BPM marimba on Ignacio's request, 2026-12-17).
- Sounds: ice swish + splash on a dive (pitch climbs with clean dives in a row), cartoon bonk + squeak on a crash, 3-note marimba + big splash on a cleared floe.
- Focus: one free penguin hops with a glowing arrow and a hand hint until the first tap; every crash pops a red "-3 s" near the timer.

## Captures
- `art/2026-12-17-first-build.jpg`: first playable build (tutorial on the first 5x5 floe, mobile 375x812).

- `art/2026-12-17-big-animals.jpg`: fifth floe (7x7) with bears, whales, walruses and seals.

## Legibility pass (2026-12-18, Ignacio: "Más legible todo quiza", no extra assets)
- Menus and result on a solid ice gradient; the game HUD is hidden behind them.
- Ranking as real rows (rank, name, score in Lilita One; your row in orange) instead of monospace dotted text.
- Result stats as three chips (floes, in the sea, crashes in red); rank line split from best score.
- Body text 16-17 px bold; hint in sentence case with the crash rule in red; links 15 px.
- Floe 10% bigger (660 field px); penguins 42% of a cell with a belly arrow 56% of their radius, outline scales with size; big-animal arrows 38% of a cell.
- Captures: `art/2026-12-18-legibility-menu.jpg`, `-play.jpg`, `-result.jpg`.

## Share images
- `src/client/pages/share-card.jpg` (640x360) and `share-story.jpg` (1080x1920), drawn by `tools/share-images.py`.
