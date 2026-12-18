# A particular cutting · Bare branch study

Based on craft commit `000a4a61d5dca5ce1038c6e8c441d600e3d4b7e0`. Run `npm ci`, then
`LIVING_LINE_CRAFT=1 LIVING_LINE_WOOD=1 npm run verify`. Serve
`dist/Living-Line-Bare-Branch.html`, or use `?wood=1&placeTap=1` in development.
The original craft build and catalog retain the original Bare branch.

## A first bowl

Choose Low shelf to reach across the water, High fork to leave space below the crown,
or Returning elbow to frame a small opening. Turn drawings changes only the projection.
The branch is still unseated. Drag it onto the pins, tap the card then the pins, or
focus the card and press Enter. Try pruning the short fork inside the elbow. Undo and
cut the leader just beyond the fork. Check the two different openings from above.

Forms reopens the sheet while Bare branch is selected. To return from another
material, open Materials → More cuttings → Bare branch. Original branch keeps the
schema 1 generator. The studio has its own storage prefix, `ikebana-wood-study-v1`,
and can import earlier craft Garden backups including pine. Export backups from
the study before moving browsers. Older builds cannot read the new wood.

## Boundaries

- The generator draws five real branches from growth-plane knots. Randomness is
  confined to construction. Seed modulo three picks the habit. Wood keys namespace
  stable branch IDs. Assigning a bowl ID never renames those parts. The next seed
  follows the largest remaining seed of that habit in the committed bowl, starting
  at 8100, 8101 or 8102. The working catalog memoizes the current and previous
  offers per habit. A fresh bowl repeats the series. The sheet is an experiment
  for one material. No permanent inventory of unplaced stems is saved.
- Schema 2 is specific to this leafless version. Immutable original lengths anchor
  taper and tip closure on the stock even after cuts. The graph stores all current
  points, frames, attachments, rest lengths and inactive history. Unrelated
  changes, reloading and display never regrow a seated specimen. Schema 1 still
  uses its historical stock references. A future flowering specimen will need
  its own original terminal and stalk rules before it can use this path.
- A shared reservation validator accepts independent specimen seeds only with
  valid new metadata. The coordinator still owns the next seat ordinal. Replacing
  a plant or ghost under a reused seat ID invalidates the old mesh when its seed,
  generator version or specimen key differs.

## Evidence

`fixtures/craft-000a4a6-garden.json` was created with the unmodified craft source.
Its first branch is pruned at 4.41 and the first leaf turned 30 degrees. Pine, Reed,
Arching trailer, Nodding flower and the earlier Bare branch share the bowl.

Run `npm test -- tests/core/particularCutting.test.ts tests/app/woodStudy.test.ts tests/presentation/woodIdentity.test.ts`.
The assisted Chromium check in `tests/browser/wood-study.mjs` exports
`checkWoodStudy({browser,baseURL})` for the baked wood file. It uses a fresh
context, pointer placement, a bend, pruning, Undo, Garden export and import into
a second context, then a working copy and reload. Also run the paired bend and
tour/cutout checks on the baked craft file. Repeat the physical phone test card
and check stylus handling before release.
