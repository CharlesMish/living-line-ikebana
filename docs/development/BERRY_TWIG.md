# Berry twig · After the frost

This opt-in edition extends [the Bare branch study](PARTICULAR_CUTTING.md) in the integrated craft studio. It keeps the existing edit, seat, save and pruning rules. The ordinary tray still offers `berry-twig-v1` outside the study.

## Try the cuttings

Open the standalone edition below or use `?berry=1` in development. Choose a form and drag or tap to place it. In Prune, touch a berry to snip its own stalk. Try leaving the last fruit at the far tip.

| Form | Habit | First offer |
| --- | --- | --- |
| Last Four | A long bent leader with two spent shoots and one fruiting spray | 9300 · four berries |
| Red Ladder | Three sprays climbing alternate sides, each with four or five berries | 9301 · fourteen berries |
| Rainfall | Two pendant sprays of different lengths over the water | 9302 · eight berries |

Forms also offers the original twig. Bare branch still offers its own three forms. Studio → Botanical tones retains Natural, Rust berries and Dark wine. The study has a separate working bowl and Garden. Use a Garden backup to bring older arrangements in. Earlier editions may reject a backup that includes the new generator.

## Identity

Each habit has an independent sequence. The drawings and pending placement use the offered graph. Seating assigns a bowl ID to a copy. Choosing another form or cancelling leaves the offer intact.

The version 2 record saves the whole cutting, including uncut lengths, part IDs, stalks and individual fruit. A berry attaches to the tip of a single stalk. Its position follows the final tangent by a fixed offset scaled with the fruit. The skin, cup and dried style derive from the permanent fruit ID and cutting seed. Their variation never depends on the order or count of live fruit. The skin uses opaque shading with soft light at the edge, preserving the transparent background of Scrapbook cutouts. The wood uses the weathered bark treatment independently of the Bare branch tone.

## Build and check

```sh
LIVING_LINE_CRAFT=1 LIVING_LINE_WOOD=1 LIVING_LINE_BERRY=1 npm run verify
node tools/berry-study/build.mjs
```

Open `dist/Living-Line-Berry-Twig.html` for the full studio. The separate `dist/Living-Line-Berry-Study.html` shows the same three first cuttings through the studio renderer. Drag to turn, change the light or snip the current spray from the inside out. On small screens switch between Bowl and Spray. This close-up exercise keeps edits only while open.

The unit suite checks 600 new cuttings for fruit spacing and 36 for bending, pruning, surface continuity and round trips. Run `checkBerryStudy({browser, baseURL})` from `tests/browser/berry-study.mjs` with a Playwright Chromium browser and the full study URL to exercise three individual snips, Undo, tone, Garden backup, import, working copy and reload. The click coordinates intentionally refer to the initial desktop framing. For physical touch use the [phone card](../../tests/browser/PHONE_WEB_TEST_CARD.md).
