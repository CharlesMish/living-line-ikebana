# Four Flowers

An optional Blossom spray and Reed study. Open the development server with `?flowers=1` or build the standalone.

```sh
npm ci
LIVING_LINE_PLACE=all LIVING_LINE_CRAFT=1 LIVING_LINE_GREENS=1 LIVING_LINE_FLOWERS=1 npm run verify
```

Open `dist/Living-Line-Four-Flowers.html`. The study has its own local working bowl, Garden and telemetry. This build reads both earlier Four Flowers working saves and retains their exact sprays. Older public builds cannot import backups with v3 sprays or tray reeds. Keep a separate backup of this study.

## A Little Wind

The same build produces `dist/A-Little-Wind.html`. Start with the low pine,
a tall reed from Mixed and a short reed from Short. The short tip turns back
toward the pine and stops shy of its needles. Orbit to see the space between
the two reed bases. Use **Make a working copy** to change the arrangement.
The [Garden original](../../artifacts/guest-astra/astra-a-little-wind.json)
remains available under **Studio → Garden → Guest arrangements**.

The standalone uses the Four Flowers save area. An existing working document
opens first. The square framing adjustment is confined to the guest edition,
and Photograph uses the original composition in either build.

## Look across the bowl

Try closing the tray, seating a low Japanese white pine to the left of centre and choosing Materials → Blossom spray → Tray. Turn all three sprays together. Which opening would you leave above the water? Choose a spray and use the usual placement controls. Opening the tray never moves the camera. The original spray option returns to ordinary v2 stock.

| First tray | Saltwater 05 | Seed | Flowers from low to high |
| --- | --- | --- | --- |
| A | Saltwater-4 | 1842 | 2, 2 |
| B | Saltwater-5 | 1879 | 1, 2, 1 |
| C | Saltwater-16 | 2286 | 2, 1, 1 |

The original branch and bloom namespaces preserve fine surface variation. The zero-base records match the reference geometry. The table records the starting trio only. Further sprays use the same growth rule and four blooms per stem. The comparison shows the actual meshes with one shared scale under neutral light. Its reference view starts 15° off axis. Turns of 70° and 180° are relative to that view. The bowl keeps its own camera and lighting.

## After the first three

Try C, then A, then B. The tray should now read **E, F, D**. Look for a pair of low flowers on E, two arms of two on F, and a high pair on D. Turn the tray and look for a space you would leave open next to the pine. Taking the sprays in a different order may bring a different D. Letters identify offers in one working bowl. A specimen retains its own permanent key.

For each vacancy, the florist considers up to 32 unseen sprays in seed order. It compares the arrangement of blossoms along the arms and the horizontal reach of the four stalk tips from the front and after a 70° turn. It favors a clear front view of paired blooms, a spread of at least one world unit in both views and room between the different silhouettes. If none meets every preference, the closest fit stays. The winning graph goes straight into the tray. The comparison never inspects how the player arranged the bowl.

Existing study trays retain all three graphs and their old letters, even when two offers look very similar. Reloading an early study save derives its letters from the original sequence once. Saving stores them together with the graphs and cursor. Garden copies start a separate tray.

## Reed sets

Open the clay-colored **Tray** beside either Blossom spray or Reed. Switch to Reed. All nine profiles trace the actual offered points against one scale. Turn the cards together to compare depth. Close the tray to leave the source alone, or choose a profile and place it in the usual way.

| Set | Left | Middle | Right |
| --- | --- | --- | --- |
| Mixed | Short | Middle | Tall |
| Short | Leans left | Nearly upright | Leans right |
| Tall | Leans left | Nearly upright | Leans right |

Direction names describe the front view. The captions follow the comparison angle. A turn changes the view only. After a Mixed seat, the next card follows the familiar Short → Tall → Middle cycle. Short and Tall stay with the chosen slot. The ordinary Materials menu still lets you place a reed without comparing cards.

Each slot starts at seed 90000 plus its index and advances by nine, skipping any occupied seed. The saved tray carries nine complete offers and a reed tray version. Each seated reed keeps its original length, part ID and original bend angles. A new Garden copy skips all occupied offers. The three older reed generators stay readable.

## Working rules

- The opt-in working document carries three complete, unseated sprays, their letters and the next unexamined stock seed. Reading, cancelling, bending, pruning or changing a view never calls a generator on an existing offer. Taking C leaves A and B where they were and supplies D on the right.
- A valid seat assigns a local plant ID. The working save writes the bowl and replacement together. A failed autosave keeps the new pair in memory for Retry. A failed Undo keeps the prior committed state and its checkpoint intact.
- Undo of insertion restores the full previous tray and leaves the successful seat count advanced. Remove leaves the replacement. Undo history, the selected card and comparison angle are session controls.
- Garden owns the kept arrangement only. A new working copy starts with fresh offers, skipping identities already present. Fresh bowls start again at A, B, C. The public catalog still supplies v2 by default.

## Checks before expanding

Try C, inspect A, cancel, miss the pins, take A, Undo, reload, take B. Check part IDs, original lengths, flower positions and untouched tray slots. Cut one stalk and inspect its stub after saving, reopening and making a Garden copy. Check the two rings on Reed and Arching trailer, the ordinary Nodding flower control and both PNG outputs.

The [tray browser check](../../tests/browser/four-flowers.mjs) turns the sprays, changes orientation and text size, and verifies the studio lens and working document across Undo and reload. The browser checks exercise desktop and emulated touch. The [phone card](../../tests/browser/PHONE_WEB_TEST_CARD.md) still applies to physical touch and Pencil. In particular, compare the card size, turn controls and visibility of a tall seated spray at large system text sizes.
