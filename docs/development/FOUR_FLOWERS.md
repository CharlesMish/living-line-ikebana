# Four Flowers

An optional Blossom spray study. Open the development server with `?flowers=1` or build the standalone.

```sh
npm ci
LIVING_LINE_PLACE=all LIVING_LINE_CRAFT=1 LIVING_LINE_GREENS=1 LIVING_LINE_FLOWERS=1 npm run verify
```

Open `dist/Living-Line-Four-Flowers.html`. The study has its own local working bowl, Garden and telemetry. It reads no earlier saves. Existing material choices and versions remain available. A public build without the v3 reader cannot import a Garden backup containing v3 sprays. Keep a separate backup of this study.

## Look across the bowl

Try closing the tray, seating a low Japanese white pine to the left of centre and choosing Materials → Blossom spray → Tray. Turn all three sprays together. Which opening would you leave above the water? Choose a spray and use the usual placement controls. Opening the tray never moves the camera. The original spray option returns to ordinary v2 stock.

| First tray | Saltwater 05 | Seed | Flowers from low to high |
| --- | --- | --- | --- |
| A | Saltwater-4 | 1842 | 2, 2 |
| B | Saltwater-5 | 1879 | 1, 2, 1 |
| C | Saltwater-16 | 2286 | 2, 1, 1 |

The original branch and bloom namespaces preserve fine surface variation. The zero-base records match the reference geometry. The table records the starting trio only. Further sprays use the same growth rule and four blooms per stem. The comparison shows the actual meshes with one shared scale under neutral light. Its reference view starts 15° off axis. Turns of 70° and 180° are relative to that view. The bowl keeps its own camera and lighting.

## Working rules

- The opt-in working document carries three complete, unseated canonical graphs and the next stock seed. Reading, cancelling, bending, pruning or changing a view never calls a generator on an existing offer. Taking C leaves A and B where they were and supplies D on the right.
- A valid seat assigns a local plant ID. The working save writes the bowl and replacement together. A failed autosave keeps the new pair in memory for Retry. A failed Undo keeps the prior committed state and its checkpoint intact.
- Undo of insertion restores the full previous tray and leaves the successful seat count advanced. Remove leaves the replacement. Undo history, the selected card and comparison angle are session controls.
- Garden owns the kept arrangement only. A new working copy starts with fresh offers, skipping identities already present. Fresh bowls start again at A, B, C. The public catalog still supplies v2 by default.

## Checks before expanding

Try C, inspect A, cancel, miss the pins, take A, Undo, reload, take B. Check part IDs, original lengths, flower positions and untouched tray slots. Cut one stalk and inspect its stub after saving, reopening and making a Garden copy. Check the two rings on Reed and Arching trailer, the ordinary Nodding flower control and both PNG outputs.

The browser checks exercise desktop and emulated touch. The [phone card](../../tests/browser/PHONE_WEB_TEST_CARD.md) still applies to physical touch and Pencil. In particular, compare the card size, turn controls and visibility of a tall seated spray at large system text sizes.
