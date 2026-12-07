# A larger photograph for film or print

Photograph → Save → PNG size defaults to Standard (1600-pixel long edge). Large
renders at a 3200-pixel long edge with the same aspect, lighting, camera, alpha,
and selected original/finished view. The setting controls only the next PNG;
it has no place in a scene, Garden backup, or working arrangement. Garden still
captures at the standard size and stores its bounded JPEG cover (640-pixel long
edge, maximum 80,000 data-URL characters). The PNG is the portable handoff;
no special import or connection to a film tool is required.

The renderer checks texture, renderbuffer and viewport limits before resizing,
checks that the drawing buffer really allocated at the requested dimensions,
and restores the preview's size, pixel ratio and camera in a finally block.
Dimension and ratio change in one operation to avoid a transient print-sized
buffer multiplied again by device pixel ratio. A failed encode or allocation
cannot silently replace an earlier PNG with a reduced-size file.

## Rendered check

On a fresh synthetic bowl in Chromium/SwiftShader, device scale 2, downloaded
and decoded 1600×1200, 3200×2400, 2400×3200 and 3200×3200 PNGs. Resampling the
large landscape to standard differed from standard by less than 0.11 on
average per 8-bit RGB channel. The large finished shot visibly changed with
exposure; **Show original** exported decoded pixels identical to the neutral
shot of the same frame. With Large still selected, the saved Garden cover was
640×480, 14,579 data-URL characters. No page errors. These are desktop
software-rendered checks, not physical iPad, available-memory, or thermal tests.

For a device check: make a finished Large square PNG, return to the frame,
toggle Show original, prepare a second PNG and inspect both in Photos/Files.
Check that the preview is still sharp and the Garden thumbnail stays small.
If Large cannot be prepared, choose Standard and prepare again.
