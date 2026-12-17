# Winter wood

This pass builds on the opt-in Bare branch forms. Run from the repository root
with the dependencies installed.

```sh
LIVING_LINE_CRAFT=1 LIVING_LINE_WOOD=1 npm run verify
node tools/winter-wood/build.mjs
```

Open `dist/Living-Line-Bare-Branch.html` for the playable edition. Use Studio →
Botanical tones → Bare branch. With an empty bowl, expand Other cuttings. The
study keeps the earlier Wild Cherry preview’s separate storage namespace.
For matching browser storage and vessel scope, an earlier forms study is a
read-only fallback until this edition has a save. Garden backups can move between files. Old builds cannot read new preset IDs.

Open `dist/Living-Line-Winter-Wood.html` to compare both finishes with the same
lighting and camera. Look at the Low shelf fork first. Old scar centres on a
prior wound. The first High fork and Returning elbow have no old scar. The
Fresh cut control uses a pruned copy. The comparison never saves to the studio.

## What belongs to a cutting

- A deterministic hash gives approximately 36% of the new leaders a single
  healed scar below their first side shoot. Its position, orientation and rim
  survive a change of bark. Its visible area ends at the current cut.
- The bark maps pack tone, height, pale marks and patina. Their surface
  coordinates follow the transported frame and fixed rest distances. The
  shader uses height derivatives for relief and changes roughness at the marks.
- A separate visible profile adds rings around junctions and old wounds.
  Hit tubes and graph points stay fixed. Even hidden attachment records keep
  their place in the profile. The distal preview transports its frame from
  the original base.
- Studio and Garden views share immutable texture data. Each branch's main
  material and cut preview share a tone uniform local to that view.

The study uses stylized, periodic bark and distinct intersecting surfaces at
forks. Check first-use texture preparation, close-up lighting and Pencil
gestures on hardware before promoting it. The focused checks are in
`tests/presentation/winterBark.test.ts` and `tests/browser/wood-study.mjs`.
