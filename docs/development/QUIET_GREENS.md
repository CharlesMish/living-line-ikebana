# Quiet greens

This studio extends the integrated craft edition and the [Berry twig study](BERRY_TWIG.md). The nine growth habits share the existing seat, editing, photograph and Garden rules. The studio is the public entry on cmish.dev and GitHub Pages.

## In the studio

Open the standalone studio below or use `?greens=1` during development. Choose a material and form, then drag it to the pins or tap to place. **Forms** reopens the selection. **Turn drawings** shows a second projection of the same offer. Closing the chooser without committing leaves the selected cutting and bowl alone.

| Material | Form | First seed | Anatomy |
| --- | --- | --- | --- |
| Leafy shoot | Sun Reach | 10500 | Seven leaves, older at the base |
| | Green Bower | 10501 | Ten leaves across two arms and a leader |
| | First Flush | 10502 | Four leaves with a folded pair at the tip |
| Fern frond | Plume | 11700 | Seventeen staggered feathers |
| | Waterfall | 11701 | Sixteen feathers curving over the rim |
| | Fiddlehead | 11702 | Eleven feathers and an editable spiral |
| Silver seed spray | Moonrise | 12900 | Nine discs |
| | Crosswind | 12901 | Six discs on a leaning stem |
| | Last Light | 12902 | Two discs and five spent stalks |

The original shoot, fern and spray remain available below each set of drawings. Materials still offers Bare branch and Berry twig with their respective forms. Botanical tones apply across a family. The new edition has its own working bowl and Garden. Each public entry reads its previous local bowl and Garden until you save new work there. The earlier keys remain untouched. Transfer work between sites or from a standalone using a Garden backup. Earlier builds may reject backups containing the new generator versions.

## What is preserved

- Each habit has its own sequence. The offered graph is reserved before placement, then receives the successful seat ID. The seed and internal part IDs stay with the specimen. An invalid drag or cancellation leaves the offer intact.
- The saved graph includes the original lengths, attachment distances, scale and spin, including inactive history. The renderer uses those records and material frames to rebuild surfaces. No generator call is needed to recover the taper. The skin of a green stem uses distance along its stock and local angle, including during a cut preview.
- The selectable surface of a feather includes its divided blade and veins. Negative space between pinnules stays open. The coil is actual stem material. Each Lunaria-inspired disc has a fine, raised rim and a fibrous centre. Its light response suggests translucent paper using opaque geometry, so selection, cut previews and transparent backgrounds retain their usual meaning.
- The sketches in the chooser simplify outlines around actual stalk positions. They do not change the cutting. The separate close-up study uses the studio's Three.js meshes and pruning operation, with temporary history for each form. Tap an organ or use the arrows to inspect it. Drag to turn. On phones, switch between Bowl and Detail. Restore returns the current form to its starting state.

## Reproduce the study

```sh
LIVING_LINE_CRAFT=1 LIVING_LINE_GREENS=1 npm run verify
node tools/quiet-greens/build.mjs
```

The outputs are `dist/Living-Line-Quiet-Greens.html` and `dist/Living-Line-Green-Study.html`. Build the close-up study last, since Vite cleans the distribution directory. The standalone files include the renderer and assets.

Unit coverage includes all nine sequences, partial history rejection, pruned and bent reloads, surface reproducibility, picking and isolated storage keys. Run `checkQuietGreens({browser,baseURL})` from `tests/browser/quiet-greens.mjs` with Playwright Chromium and the standalone studio URL for all nine forms, individual cuts, undo, removal, a mixed bowl, Garden transfer, copy and reload. Its fixed pointer coordinates assume the default 1150 × 850 front view and a fresh bowl for each first seed. Physical device checks follow the [phone card](../../tests/browser/PHONE_WEB_TEST_CARD.md).
