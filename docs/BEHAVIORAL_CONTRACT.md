# Living Line behavioral contract

This is the implementation-backed authority for the web alpha. It protects the craft verb while rendering, tuning, content, and eventually the native adapter remain replaceable.

An intentional contract change is allowed, but it must be named as an experiment and land with matching tests, documentation, and any required schema, generator, fixture, or persistence migration. Do not create accidental new law inside a renderer or gesture callback.

## 1. Canonical identity and determinism

- Existing stock keeps `schemaVersion: 1`. The opt-in [Bare branch](development/PARTICULAR_CUTTING.md), [Berry twig](development/BERRY_TWIG.md) and [Quiet greens](development/QUIET_GREENS.md) studies create version 2 graphs. The frozen `one-branch-v1` and earlier generators stay registered for saved work. For the version offered on a new insertion, see the [material catalog](../src/core/materialCatalog.ts) on the target branch; a registered version need not be the tray default. Loaded graphs retain their exact stored version, structure and copied response. Material choice never changes the global successful-seat ordinal. Historical named workbench profiles pin their original versions as well as their ordered material IDs.
- Outside the Four Flowers study, Reed length is a source choice. Mixed cycles Short, Tall, Original from the last reed remaining in the committed bowl. Original is the untouched `reed-v1`; Short and Tall use `reed-short-v1` and `reed-tall-v1` for new stock only. These additional generators share one tray entry. Length changes interrupt pending placement without a save or ordinal change. The source profile, placement preview and committed shape derive from the same next seed. Existing or pruned cuttings never change when stock is chosen. See [Reed stock](development/REED_STOCK.md).
- Successful seat ordinal `N`, starting at 1, reserves `plant-N`. For schema 1 the seed is `(7301 + N * 977) >>> 0`. Thus `plant-1` is seed `8278` and `plant-2` is seed `9255`.
- Each of these studies reserves a bowl ID on acquisition while retaining the offered specimen’s seed and part IDs. A new specimen graph carries its own uncut lengths, growth habit and key. Its stem surface must never request the generator. The working bowl and Garden retain that data through every edit, including inactive parts. Render caches must distinguish different generators and specimens using the same bowl ID.
- Each `berry-twig-v2` fruit has one permanent pedicel. Each fruit keeps its original attachment distance, scale and spin even after pruning. Cutting the pedicel removes its fruit without moving its neighbours. Empty stems remain in place.
- Quiet greens adds versioned `leafy-shoot-v2`, `fern-frond-v3` and `silver-seed-v2` specimens. Each leaf, divided fern feather or seed disc has one supporting stalk and a single acquisition surface including its fine detail. A cut through a stalk removes its own organ. The five spent stalks of Last Light have no organ. Original cuttings remain available. Browsing families and turning drawings never spends stock or changes a working bowl.
- The opt-in [Four Flowers experiment](development/FOUR_FLOWERS.md) adds `blossom-spray-v3`. Its four individual blossoms retain their original group, stalk and bloom IDs. The working save holds three complete offered graphs, their tray letters and the supply cursor. Only a committed spray insertion replaces one offer. A new offer may be chosen for contrast with the surviving sprays. Previously offered graphs, letters and positions stay fixed. Earlier study documents recover their letters from stored seeds. Undo of that insertion returns it to the same position, while explicit removal leaves the replacement in place. Garden keeps only the arranged material. The ordinary Blossom spray remains v2.
- In the extended study, the tray also holds nine `reed-tray-v2` graphs in three rows of three. Each offer keeps its original length and sixteen reference angles for the two bend rings. A seat replaces only the chosen slot. Undo of that insertion restores it, and Remove leaves the replacement. Browsing and turning never change the chosen source. The first two Four Flowers saves gain these offers without changing any spray or arranged cutting. An incomplete versioned row blocks a write. Garden copies receive fresh stock that skips identities in the kept work.
- A cancelled or invalid insertion does not advance `N`.
- The pending ghost is the complete reserved graph, including branch continuations, petioles, pedicels, leaves, buds, and blooms. A valid release commits that graph at the exact valid previewed translation. It does not regenerate it.
- A pending graph may follow the pointer outside the usable pin field so invalidity remains legible. That preview cannot be committed. Base editing of an already seated plant follows its acquired planting component and legacy allowance (see Slide the base).
- Procedural detail is seeded and stable. Editing one record cannot reroll or relocate unrelated detail.
- Canonical serialization includes active and inactive records, sorts branches and organs lexicographically by ID, and preserves every domain field.
- `fixtures/plant-1-one-branch-v1.json` is the golden `plant-1` graph at base `(0, 0.55, 0)`: 15 branches, 10 organs, and 94 total branch points.
- Mulberry32 seed `8278` begins with raw UInt32 values `1455703032`, `1240698700`, `1956662399`, and `3370247770`.
- `one-branch-v1` and its fixture remain available when new materials are added. New topology or generation laws receive new explicit versions.

## 2. Graph and material invariants

Each branch persistently owns its ID, kind, parent attachment, points, rest lengths, active length, radius, stiffness, reference normal, and active state. Each organ persistently owns its ID, kind, supporting branch, material distance, spin, scale, and active state. Organ kinds are `leaf`, `bloom`, `bud`, `berry`, and `seedpod`. A berry is one fruit on one supporting branch. `berry` and `seedpod` are allowed kind values, not new fields, and do not change `schemaVersion`. `seedpod` represents a fruit or its retained dry partition, never a flower or leaf.

- `points.length === restLengths.length + 1`.
- Every rest length is finite, positive, and matches its shaped segment length within shared tolerance.
- `activeLength` equals the sum of `restLengths`.
- The topology is one acyclic rooted graph. IDs are unique and all references resolve, including inactive history.
- Every active child branch attaches within its active parent and its first point coincides with the sampled parent attachment.
- Every active organ attaches within active supporting material.
- Attachment and cut-boundary comparisons use the shared `1e-8` tolerance.
- `referenceNormal` is persistent, unit length, and perpendicular to the base tangent. Organ facing is derived from the transported material frame plus persistent `spin`, never from an incidental renderer orientation.
- Inactive records remain frozen identity/history. They are not silently deleted, reused, or reactivated by an unrelated edit.

## 3. Craft operations

### Insert

- Insertion begins only while idle in Arrange.
- Acquiring the tray reserves the exact next identity and creates the one full graph used for both ghost and possible seat.
- Each preview is a translation of the acquisition graph.
- A valid release commits, selects the plant, advances the ordinal once, and autosaves committed graph state.
- An invalid release or interruption discards the ghost, leaves the document and ordinal unchanged, and does not autosave.
- The insertion target is the selected layout’s explicit planting areas on the insertion plane (radius `1.22` for Original). A destination outline follows that exact boundary throughout a tray drag, including while the source is over the rail or above the plane horizon and its ghost is hidden. Colour/text show validity; neither an outline nor the wider visible water changes the hit test. There is no whole-basin snapping. The opt-in planting cue draws this same boundary; it does not move, snap, or enlarge the accepted area (see *Placement cue and tap-to-place*).

### Aim

- Aim rotates the acquired active continuation and its active descendants rigidly around the selected branch root.
- It preserves all rest lengths, attachments, stock length, identity, and inactive history.
- The seated trunk exit stays upward: its first-segment unit tangent has a minimum vertical component of `min(acquiredExit.y, clamp(0.08 / activeLength, 0, 1))`. If an Aim would cross that limit, its rigid rotation stops at the limit. The descending end of an arch is not itself clamped to insertion height; this is not a water/ceramic collision solver. Existing lower poses never jump on acquisition. Degenerate start or target directions produce no change.
- A visible organ surface supplies the frozen world-space grip for Aim; the supporting branch root remains the pivot. Graph attachment distance still determines pruning and identity. A near-miss proxy without a surface intersection retains attachment-based Aim. Surface grip is transient acquisition context, never saved botanical state.
- **Single-flower face tilt:** a direct hit on the visible `single-flower-v1` bloom intentionally uses a camera-axis tilt within the Aim transaction. Camera right/up and gain freeze at acquisition; horizontal/vertical displacement requests one degree per CSS pixel, with the combined rotation capped at 120 degrees per grab. The supporting pedicel and its active descendants rotate rigidly about the pedicel root. There is no new handle, independent petal edit, or axial-roll control. Stalk hits, proxy-only misses, other flowers, saved graphs and pruning stations retain their existing law. Return to the acquisition position is exact; cancellation, prevention, ordinary release and Undo keep their usual ownership.
- Direction degeneracy uses the shared numerical geometry tolerance (`1e-6`
  units), not a minimum stalk or drag length. The September 22 correction
  removes the former `sqrt(0.02)`-unit dead zone, which froze short stalk grabs
  and reset valid previews when the target crossed near their root. Aim is
  still a rigid rotation from the acquisition snapshot, with no separate axial-roll operation.

### Bend

- Bending edits an actual branch curve. It is not a scale, point-index joint, free-chain IK solve, or cumulative drag.
- Eligible branches are active `trunk`, `lateral`, or `twig` records with at least four points, at least three rest segments, and a nondegenerate legal interior rest-arc interval. Petioles and pedicels are not bend-handle targets.
- The fixed experiment station is `0.54 * activeLength`, clamped between the first and last rest segments. The touch experiment samples an eligible middle span. In both cases, the chosen material distance freezes at acquisition.
- Opt-in `?experiment=bend-stations` offers Lower/Middle/Upper at 0.32/0.54/0.76 through the same legal clamp and solver. It displays one bead. A branch change resets Middle; a station change during acquisition cancels before moving the bead. The choice is transient and omitted from saves. Touch excludes this study, and active station-study acquisitions do not enter fixed-versus-touch telemetry. Ordinary play uses a single fixed station except for the two cuttings below.
- In ordinary Shape, the selected Reed and Arching trailer main stems have two simultaneous bend rings. On Reed the rings sit at 39% and 79% of the remaining length; on Arching trailer at 43% and 94%, through the legal interior clamp. The inner ring carries the end with it; the outer ring leaves the base and middle intact. Each grab fits one smooth turn in the acquired view plane. Reed spreads the turns across 3.5–36% and 50–77%; the trailer uses its broad 8–36% and 54–82% spans. Joint angles stay bounded relative to stock and a trailer grab cannot lower the cane below its base (an already lower point cannot go lower). Fewer than eight remaining segments falls back to the ordinary bead. The controls are derived from the saved curve, so no migration, generator change, or handle state is needed. The touch and bend-stations experiments retain their own controls.
- `nodding-flower-v2` has a two-section flowering stem: its arching upper section is an eligible `lateral` continuation with copied stiffness 0.62, attached at the lower stem's tip. Its terminal short `pedicel` stays rigid under Aim and cannot acquire Bend. This adds a shapeable authored stem section without changing the solver or the eligibility of old pedicels/petioles. V1 keeps its rigid curved pedicel and original appearance.
- Both variants call the same broad smootherstep, stiffness-capped solver. Extreme input saturates instead of folding into free pretzel geometry. The September 8 tuning intentionally extends the per-gesture input and rotation limits by 20%; small-drag gain and the broad influence profile are unchanged. This is an authored shaping range, not a fracture or elasticity simulation.
- The solver reconstructs from unchanged rest lengths and remaps active descendants coherently. It does not stretch stock.
- In the touch variant, material fractions `0.24` through `0.72` inclusive acquire bend; other material hits acquire aim.

### Slide the base

- Base movement keeps the root height and clamps the request to the planting component nearest the acquired base. Original has radius `1.22`. An existing base outside a newly selected layout receives a per-grab ellipse expanded just enough to contain that base; the secondary origin-centred guard must enclose that same ellipse. Acquisition and no-motion release retain the exact acquired coordinates, including remote bases from Separate small bowls. Deliberate movement can recover them onto the new field; layout selection never fits or moves them automatically.
- It translates every active point by one coherent vector and does not mutate inactive history.

### Prune

- Preview is non-mutating and names the exact distal branch and organ IDs that will leave.
- The minimum cut distance is `0.62` on the trunk and `0.045` on other branches. The distal margin is `0.025`.
- Release truncates the targeted branch at the previewed material distance and deactivates the previewed distal records. Records are retained; the plant is not regenerated or vertically scaled.
- An attachment at or within tolerance of the cut remains. A continuation or organ beyond `cut + 1e-8` leaves. Cutting a pedicel below its bloom deactivates that bloom.
- Unrelated geometry, seeded detail, material frames, and inactive history remain unchanged.

## 4. Transaction and gesture ownership

- Exactly one transaction may be active.
- Acquisition freezes the operation, owner/pointer, stable plant and branch IDs, material station, spatial constraint, and immutable snapshot.
- Every update recomputes from that snapshot, never from the preceding preview.
- Typed edit adapters reject non-finite or numerically unsafe spatial input before the coordinator calls the edit solver. Invalid acquisition creates no transaction or selection change. An invalid Aim/Bend/base/Prune update retains the last valid preview; cancellation still restores acquisition and ordinary release can commit only the visible valid preview. Invalid insertion updates additionally invalidate the pending seat until a valid update arrives, so a stale valid destination cannot be seated. Finite prune distances retain their existing clamping law.
- Crossing another plant, branch, handle, or empty space cannot transfer ownership or give the drag to the camera.
- Only the acquired owner's ordinary `pointerup` release commits a gesture. This remains true if capture delivers that release outside the canvas or over chrome; moving there is not itself a cancellation command. Repeated release or the normal capture loss after release is an idle no-op. Named Undo/Remove and Garden fresh/copy are separate explicit document commands, described below, not alternate ways to commit a preview.
- `pointercancel`, premature lost capture, hidden visibility, `pagehide`, relevant viewport or orientation changes, WebGL context loss, and explicit cancellation restore the snapshot and write no save.
- A tool, view, posture, selection, or bend-experiment command cancels first, then applies the command.
- Persistent chrome remains usable as an interrupt command during a scene grab. A second scene pointer during a plant transaction is ignored.
- Arrange permits botanical acquisition and keeps the camera unchanged. Empty-space drag in Arrange does nothing; its message explains the active craft tool and, for Shape, how Step Back moves the view.
- Step Back permits constrained orbit, screen-space Pan and pinch while the canonical graph remains unchanged. Orbit radius is constrained to `5.7...15.5` on reference stages, and up to the stage lens maximum on narrow stages (see *Narrow-stage lens*); polar angle to `0.002...1.52` radians. A limit never pulls an acquired radius inward: a gesture that starts beyond the current maximum can only move toward the limits.

## 5. Deterministic target arbitration

Candidates are ranked independently of Three.js intersection-array order:

1. visible base or bend handle on the selected plant;
2. branch or organ material on the selected plant;
3. branch or organ material on another plant;
4. no target.

Within a tier, choose smallest CSS-pixel distance to projected material, then smallest ray depth emitted by the forward-facing raycaster, then lexicographically smallest stable ID. Organ hits route to their supporting branch for the current Shape and Prune grammar.

For a direct hit on a visible stem, leaf or flower surface, projected-material
distance is zero and depth comes from that surface. Enlarged hit proxies still
admit nearby misses, ranked by their projected branch or organ attachment.
Ordinary stem surface ranking does not change the acquired graph station:
branches keep their projected arc distance, and organs keep their supporting-branch attachment.
The additive `broad-blade-v1` lamina is an explicit exception: a direct leaf-surface
hit uses its triangle-interpolated original-stock UV distance, including while
sliding a prune on the acquired blade. A surface grip carries the actual touched
point for Aim. Off the blade, ordinary projected-midline fallback still applies.
Branch projection converts the closest screen-segment fraction through the
camera's perspective before deriving world position and rest-arc distance. The
acquired station therefore projects back under that point of the visible line;
preview and committed pruning use the same corrected station. This does not
change acquisition envelopes or selected-target priority.

Base and bend handles may acquire only for the already selected plant. Shape acquisition of a branch or organ may select its plant. Temporary handles are subordinate and appear only where they resolve ambiguity.

The September 28 craft-usability revision adds bounded CSS-pixel near-miss
candidates only when acquisition found no true visible material-surface hit:
selected visible base/bend handles within `16` CSS pixels of their centre, and
active trunk/lateral/twig centreline material within `8` CSS pixels. Existing
world-space proxies and candidate ordering remain in use. This does not add
halos to petioles, pedicels or organs, and does not retarget an acquired gesture.
Candidates outside the canvas, behind the camera, or beyond clipping are excluded.
The visible bend bead has a minimum projected diameter of `12` CSS pixels;
only its decoration scales, not canonical geometry or the original hit proxy.
These are acquisition/readability bounds, not physical-phone acceptance.

### Lobed-leaf study — additive material and exact surface acquisition

`lobed-leaf-v1` adds one woody line, one subordinate fork, and four simple
five-lobed leaf organs on four petioles at two opposite attachment nodes. Each
blade is one connected surface. A petiole cut removes one whole leaf; a fork
cut removes its distal descendants. There are no per-lobe edits. Existing
Aim/Bend/prune ownership, rest lengths, identity, inactive history and storage
fields are unchanged. Previously frozen generators and profiles are unchanged.

This new form opts into exact lamina-plus-vein acquisition geometry instead of
a containing sphere: visible lobe notches remain empty for picking. Both faces
route a direct surface press to the existing supporting-petiole Aim and prune
law. This exception applies only to the new leaf; older organ near-miss proxies
and the structural-stem/handle fallback retain their existing behavior.

## 6. Persistence and recovery

The public Quiet Greens studio writes under `ikebana-greens-study-v1:original:`. The working bowl and Garden each fall back independently to the previous public keys on the same host. On cmish.dev these are the white pine craft v2 keys. On GitHub Pages these are the ordinary v2 then v1 keys. Earlier keys are read-only. An empty or invalid newer document never causes an older document to take its place.

Each document checks for changes to its own key and all its fallbacks until it has loaded or successfully written its own save. From then on it checks only its own key, including for deletion or replacement by another tab. A saved empty bowl or empty Garden counts as a save. A failed first write leaves the fallback checks in place.

The following ordinary keys still apply to the baseline build.

- Local storage key: `ikebana-web-alpha:studio-v2`; studio-v1 is a preserved read-only fallback.
- Payload version: `storageVersion: 2` with `savedAt`, `nextSuccessfulOrdinal`, and canonical plants.
- Autosave v2 contains committed canonical graphs, the next successful ordinal, the committed camera, and a versioned presentation scene. It excludes renderer objects, live previews, pending graphs, pointer ownership, hit candidates, camera tweens, and gesture state.
- Graph commits save. Ordinary owner releases of camera gestures and explicit canonical-view commands save the committed camera to v2. Camera previews/cancellation never save. Legacy v1 keys are read-only fallbacks; merely opening a save does not rewrite it.
- Invalid/cancelled insertion and every cancelled edit write nothing.
- Corrupt or unsupported stored data fails closed to an empty session with a terse warning; it never partially hydrates a graph.
- Persisted plants are decoded and validated before storage or use; unrecognized plant fields are not copied back from raw input. Cutting order and every supported botanical value remain intact; branches/organs use canonical ID order. Seeds must already be UInt32 values rather than being coerced into range.
- Import complexity is bounded, including inactive history: at most 512 branches, 1,024 organs, 8,192 points and 128 ancestry levels per plant; 4,096 branches, 8,192 organs and 32,768 points per arrangement. Existing Garden entry/plant/backup-size limits remain. Unsupported complexity is rejected atomically, never trimmed, rescaled or regenerated; unreadable stored bytes stay exportable and are not overwritten.
- Imported geometric numbers and edit spatial components have a numerical safety envelope of ±1,000,000 world units; finite values beyond it are rejected rather than clamped. This protects arithmetic and GPU buffers from overflow and is far outside the scale of supported material and vessel geometry.
- WebGL presentation may be discarded and rebuilt from canonical state without botanical identity or detail changing.

Failed post-commit autosave leaves the committed working change in memory and
shows a persistent unsaved warning with **Retry save**, separately from ordinary
craft hints. Keep the page open until a complete working-document save succeeds.
Retry first cancels a readied cutting and every live preview, then writes only
the current committed plants, ordinal, camera and scene. It does not edit the
graph, consume Undo, advance an ordinal or change the save format. Kept Garden
viewing disables Retry; return to the working bowl first. Garden Keep, photo
export, hints and cancellation cannot clear the warning. Successful working
autosave, Retry, scene change or explicit bowl replacement clears it. A failed
save-first Undo/Remove/Turn/scene/replacement proposal leaves the existing bowl
and its previous unsaved state unchanged.

### Explicit botanical recovery — September 28 contract revision

**Turn selected cutting — October 13 addition.** In Arrange, `Edit → Turn
selected cutting` offers left/right 15-degree steps about the vertical axis
through that cutting's seated root. The whole active graph and its material
frames turn together; point heights, lean, stock lengths, attachments, organs,
identity and inactive history remain unchanged. No camera motion or generator
reroll occurs. The menu names the selected material and stays open for repeated
steps. This is an explicit document command, not an acquired drag: the app
cancels any live preview/readied insertion first. Each changed step saves once
before replacing memory and creates one Undo checkpoint; save failure and
no-motion turns retain the existing bowl/checkpoint. Step Back and kept Garden
views cannot turn a cutting. With Prevent overlaps on, every requested step is
checked over its entire rigid arc, including carried structural children. It
stops at certified contact/work limits using the same exclusions and pre-existing
pair exemptions as Aim. Repeated steps cannot jump across a new contact.

The working coordinator keeps one transient botanical checkpoint, not a history
stack. `Edit → Undo last edit` restores the state before the most recent changed
Insert/Aim/Bend/base/Prune, Turn or Remove operation, including canonical inactive cut
history. Undo consumes the checkpoint and provides no redo. No-op releases,
cancelled edits, failed/invalid insertions, camera moves and selection/tool/view
commands retain the preceding checkpoint. A no-op release still follows the
ordinary-release commit/save law; it does not become an undoable botanical change.

`Edit → Remove selected cutting` removes the entire selected plant from the
working bowl while idle in Arrange. It is not a cut through the trunk, and does
not affect other graphs. It creates the one undo checkpoint, so immediate Undo
can restore that cutting. Undo may also be invoked in Step Back. Kept Garden
views cannot invoke either command. Opening Edit or using its recovery command
cancels any live preview before recovery; it never stores that preview in history.

Undo, Turn and Remove persist their proposed committed plants **before** replacing
in-memory plants or consuming/replacing the checkpoint. The app's save callback
can veto the operation on failure; both working state and checkpoint then remain
available for retry. Successful recovery is saved once. Camera framing and the
successful insertion ordinal do not rewind: undoing an insertion or removing a
cutting does not recycle its plant ID or seed ordinal.

The checkpoint is not serialized. Reload and explicit fresh-bowl/working-copy
replacement clear it; Keep, opening/closing Garden, temporary View/Return and
Compare retain the working coordinator and its checkpoint. Undo does not remove
or rewrite Garden entries, and Garden-entry removal is a separate operation.

### Garden and explicit bowl commands

The Garden extension consumes committed snapshots; it does not change gesture
commit laws. Opening Garden cancels any live gesture before reading state and
preserves the working posture. Closing it returns to that posture; actual kept
entry viewing uses its own read-only Step Back coordinator. Keep
writes a separate versioned collection with canonical plants, retained cut history,
ordinal, camera and optional thumbnail. Viewing is Step Back only and writes no
working save. Make a working copy and Start a fresh bowl are explicit document
replacement commands: offer to preserve a nonempty working bowl, validate data,
write the new working save first, then replace in-memory state. A failed write
keeps the current working bowl intact. Originals are not mutated by copies.
Comparing two kept arrangements is optional and transient. It reads existing
entries and shows both under one shared camera pose, the studio vertical field
of view, and world scale 1. It does not frame each entry with its own stored
camera, and it does not fit either arrangement to its pane. Comparison writes
no Garden entry, no working save, and no change to either stored camera or the
current working arrangement. Leaving it discards the temporary view. The generic
comparison does not assign an unrelated study to those entries. The Garden keeps
its separately labelled optional study; that brief is for a person to interpret.
The app does not judge whether an arrangement satisfies it.
A comparison drag has one pointer owner. A second pointer does not replace
that owner or its start pose. The owner's release keeps the temporary shared
view. Pointer cancel, lost capture, blur, a hidden page, a mouse move with
the button up, and Escape during the drag restore that start pose and stay in
comparison. Escape with no drag, and Leave comparison, discard the temporary
view. A view command during a drag cancels the drag before it applies. Wheel
input during a drag is ignored. Neither path writes a Garden entry, a stored
camera, or the working bowl. Both panes use the same canvas width and height.
A longer or wrapping title does not resize one pane alone.

Player replacements preserve a safe insertion ordinal. Workbench fixture loading
explicitly resets developer fixture identities in an isolated storage namespace;
ordinary insertion laws stay unchanged. Garden import is bounded, validates every
graph, and fails atomically. Unknown/corrupt Garden data is preserved, not replaced
with an empty collection. See [Garden](GARDEN.md) and
[Workbench](development/WORKBENCH.md) for exact schemas, limits and evidence.

## 7. Evidence and change gates

### Visit your Garden — three kept moments in a shared space

Visit reads cloned Garden entries and derives three independent arrangement
groups in one disposable scene. It renders the saved graphs and vessel finishes
at their original relative scale. Display translations never enter botanical
state. The room uses one shared light rig; per-entry photo grading, backdrops and
camera poses remain in the saved photographs rather than applying separately to
the physical arrangements. Framed covers retain their stored pixels and aspect;
a missing or unreadable cover leaves a blank mount, not regenerated evidence.

Opening, approaching, orbiting, zooming, viewing a print and leaving Visit write
no working bowl, camera, Garden entry or photo draft. Pending work is cancelled
before entry. Make a working copy uses Garden's existing Keep/Replace/Cancel and
save-before-replace boundary. The original and working Undo remain intact during
inspection. Gesture interruption restores the visitor camera only. Modal panels
interrupt a camera drag and keep keyboard focus within the panel.

The initial display uses the three most recent kept entries without saving a
preference. Explicit choices write only a separate versioned three-ID reference
document at `<Garden key>:display-v1`; an already-displayed choice swaps slots.
Empty positions are retained. Removing an entry from the Garden leaves its
display position empty on the next visit; opening never repairs or overwrites
preferences. Failed or stale writes leave accepted choices intact. Unsupported
preferences remain untouched and Visit temporarily shows recent entries read-only.
Display preferences are local to this browser and are not part of the existing
Garden backup; imported artwork remains available to choose again. Each storage
namespace, including Workbench, owns separate display preferences.

### Working backdrop and visual backdrop choices

Studio → Backdrop changes the current working scene through the existing
cancel/save-before-apply command, in Arrange or Step Back. It preserves canonical
plants, camera, insertion ordinal and botanical Undo. A failed save retains the
previous visible setting. Kept Garden viewing cannot change the saved backdrop.
Working and Photograph pickers share labeled wall/floor and scenic samples from
the same authored colors. Transparent is offered only in Photograph.

A new Photograph setup inherits the current working backdrop. An existing
in-memory photo setup retains its own backdrop until deliberately changed or
Reset photo setup is used. Ordinary backdrop changes do not replace the photo
draft or rewrite old photographs. No new scene or botanical schema is added.

### Kept photographs and Print wall

Garden's Print wall reads the same kept entries and cover pixels as the ordinary
collection. Display style, print inspection and opening an original write no
working save or Garden data. It never regenerates an old cover. Moments without
covers remain accessible in Garden. Escape from one print returns to the wall;
closing the wall returns to Garden. New Photograph covers preserve frame aspect
ratio at up to 640 pixels on the long edge within the existing JPEG byte bound.
Failed encoding cannot create an entry. Existing covers, backups, full-resolution
PNG delivery and the saved arrangement schema remain unchanged.

### Step Back Pan extension

Orbit (the default) and Pan share the Step Back camera transaction. Pan
translates camera position and target together along camera right/screen-up,
preserving orientation and camera distance. At target depth the arrangement
follows pointer displacement in CSS pixels, scaled from the acquired projection
(the stage lens frame height and its vertical field of view). Above uses screen-up, not world vertical.

The acquired camera mode and viewport height freeze until release/cancel.
Pinch continues to zoom in either mode; with two fingers down, one-finger pan
or orbit pauses. Lifting the secondary finger establishes a fresh local drag
anchor at the current preview without replacing the transaction's original
rollback snapshot. An Orbit/Pan command cancels first, then changes mode.
Cancellation restores camera pose and whether a preset was selected.

View presets recenter the camera. The chosen Orbit/Pan mode is remembered
within the session and resets to Orbit on reload or test reset. Neither pan
nor zoom edits botanical graphs, advances insertion ordinals or writes plant
autosave. No solver, generator, fixture or persistence schema is changed.

### A Little Wind guest edition

The optional standalone opens the guest arrangement read-only on a first visit.
An existing working save takes precedence, including a deliberately emptied
bowl. The ordinary Four Flowers edition still opens the tray. Both editions
offer the original through Garden. Only an explicit copy makes it editable.
The guest uses the same pine and Reed versions as the tray and stores no
unseated stock. A working copy skips the two reeds already in the arrangement.

The dedicated guest standalone uses a minimum horizontal extent of 0.94 of
the reference height to show the square composition. While viewing a guest
it includes the title and actions in the top inset with 18 pixels of clearance.
A landscape side panel only needs the clearance below the main rail. Entry
and return schedule a measurement after the controls settle. Neither this
layout nor its lens changes the saved camera or the Photograph frame.

### Narrow-stage lens (experiment)

The main studio derives a projection from two numbers only: the canvas CSS size
and how far the persistent top controls reach into it. Plant geometry is never
read, so the camera does not follow edits, and no content fitting occurs.

- Reference: where the controls cover at most 16% of the canvas, projection is
  exactly the 44° studio field with the target at canvas centre, and the radius
  limit is `15.5`. Desktop framing is therefore unchanged.
- Beyond that share, the optical centre moves down by half the excess, and the
  field widens so the unobstructed stage shows at least the reference vertical
  extent. The horizontal extent is at least 0.6 of the reference vertical
  extent.
- The maximum radius rises until full zoom-out shows at least 0.9 of the
  reference vertical extent horizontally at the base limit. For example, about
  23.2 at 390×844.
- Beyond `15.5`, fog near/far move out with the camera distance; at or within
  `15.5` they are unchanged.
- The lens is recomputed only after a viewport change: resize, rotation,
  browser chrome, or font load. Posture, tool, view, selection and edits do not
  remeasure the controls.
- However a measurement was scheduled (startup, font settle, or a frame queued
  after a resize that runs after a new acquisition), if applying it would change
  the projection, it first cancels any live gesture. An unchanged measurement,
  or an inset change that stays within the reference share, leaves a gesture
  alone.
- As a second guard, a release commits only if the canvas size and the
  projection still match those recorded at acquisition; otherwise it rolls back
  and nothing is saved.
- Picking, drag planes, projection and Pan all use the same camera matrices.
  Pan and zoom limits are frozen at acquisition.
- Canonical poses, saved coordinates, botanical scale and persistence are
  unchanged.
- Garden comparison panes do not use the lens. Both panes keep the shared
  field of view and world scale 1.

### Top-controls layout

Posture, tools, the material tray and help share the top rail. Its background
and spacing own pointer hits, so a press between controls cannot acquire
material behind the rail. Scene acquisition still requires a canvas press;
moving from a normal control into the scene does not acquire or retarget.

Front, three-quarter and Above are available in a downward-opening Angles
disclosure. Opening it cancels any acquired gesture before showing choices,
without changing the camera. Choosing a view retains cancel-then-command;
selection, Escape, outside press and focus leaving the disclosure close it.

An owned mouse move without the primary button held rolls back through the
pointer-cancel path. A missed release cannot continue shaping on later hover
or synthesize a commit. Other pointers cannot cancel the acquired owner.
No botanical solver, fixture, camera pose or persistence schema is revised.

### Single-branch presentation experiment

The core graph, generator, fixture, pruning and transaction laws in sections
1–6 are preserved. New organ surfaces are derived only from stable organ ID and
graph seed; a surface rebuild cannot reroll them. Visible stems have outward
faces and end caps without re-tapering stock. Acquisition proxies keep their
existing envelopes and double-sided material.

Mouse/hover-pen cues are observational: no selection, acquisition, telemetry,
ordinal change or save. Prune hover calls the same pure preview as acquisition.
Once acquired, cues follow the frozen target and active plan, never a new hit.
Color is redundant with action icons, material names and the exact cut preview.
Escape invokes the existing explicit-cancel path; subsequent pointer release
cannot commit that cancelled gesture.

The Above canonical position is intentionally adjusted from `(0.02,15.4,0.02)`
to `(0,15.4,0.03)`, preserving target/up and staying above the polar minimum.
This aligns its screen-up with orbit and removes the approximately 45-degree
roll at acquisition. Front/three-quarter poses and orbit limits are unchanged.

Automated geometry/orientation tests do not establish aesthetic quality or
physical-phone feel; the field checks below remain separate.

Automated verification must cover fixture determinism, serialization, graph validation, stock-length preservation, descendant attachment, prune identity, deterministic arbitration, transaction rollback, insertion ordinal law, persistence, build output, and browser smoke behavior.

Physical-phone evidence is separate. The current field threshold is at least 8 of 10 deliberate first-try acquisitions after two minutes of familiarization, no camera/plant ownership crossover, no cancelled commit, at most one corrective repair among five intended broad bends, and completion of the craft path without spoken developer instruction.

If those interaction thresholds still fail after two focused gesture-tuning passes—or if two of three testers prefer sliders or generic gizmos because direct shaping cannot be trusted—reconsider this interaction foundation instead of burying it under polish.

## 8. Acquisition telemetry (provisional; additive to, and does not revise, sections 1–7)

This section is provisional: it documents diagnostic instrumentation, not a craft law, and any claim in it that a future implementation cannot substantiate should be retracted rather than defended. It is strictly observational — it never gates, delays, or alters any craft operation, transaction, or camera law above, is not consulted by any core geometry or transaction code, and `src/core/` remains untouched by it.

- Local storage key: `ikebana-web-alpha:telemetry-v1`, distinct from the `ikebana-web-alpha:studio-v2` autosave key. Corrupt or unsupported stored data fails closed (malformed individual records are dropped; a fully corrupt payload, or one written by a different `instrumentVersion`, fails closed to an empty session rather than mixing schemas), mirroring autosave's recovery law; it never partially hydrates a record.
- Payload version `storageVersion: 1` plus an `instrumentVersion` **persisted with the dataset itself** (not only the export envelope), `savedAt`, and per-variant (`bead`, `touch`) acquisition arrays. Every hydrated and appended record is canonicalized — reconstructed field-by-field from an explicit allowlist — never a pass-through of parsed JSON, so undeclared/tampered fields are always dropped, never retained. Canonicalization enforces bucket/variant agreement (a record's own `bendVariant` must match the bucket it is stored under), the resolved-hit requirement (a `"hit"` is only ever valid with a final, non-null `outcome`), miss invariants (a `"miss"` never carries an `outcome` or a timing), and the semantic combination rules below. A hit's outcome resolves at most once (resolve-once); a later attempt to resolve it again is a no-op.
- **Semantic combination rules**, enforced at canonicalization (an invalid combination is dropped, never partially trusted): a hit always carries an `operation`; camera may resolve only `released` or `cancelled`; a graph edit (aim/bend/base/prune) may resolve only `committed` or `cancelled`; only insertion may resolve `declined` — this is the honest, enforceable rule at the storage layer, which has no way to independently verify "invalid": the production app alone is responsible for only ever producing `declined` on an invalid release (see `IkebanaApp.ts`), and this layer does not add a separate validity field to check that claim; `insert` always carries both `materialId` and `inputMethod` together, and no other operation carries either; `cancelReason` is only ever valid alongside `outcome === "cancelled"` (rejected on a miss or any other outcome), and a `cancelled` outcome always carries a nonempty one; every timing value (`at`, `wallClockMs`, `timeToAcquireMs`, `transactionDurationMs`) is finite and nonnegative.
- The complete persisted payload (both variants, every field) is bounded to 256 KiB. When appending would exceed that, the globally oldest record (by wall-clock time, across both buckets) is dropped repeatedly until it fits; a payload that cannot serialize under the cap is never left in storage.
- The craft-critical commit path never performs a synchronous whole-history parse/stringify/`localStorage` write. Recording an acquisition only mutates a small in-memory buffer and schedules a deferred flush on a later timer task; the expensive serialize-and-trim-to-256-KiB work happens after the current event stack has yielded, off the path that must not block a craft commit. This task boundary gives the browser an opportunity to paint but does not guarantee that a paint occurs before the timer runs. The buffer is always read-consistent with its own not-yet-flushed appends.
- The committed botanical graph is always saved before this diagnostic layer is written, and telemetry is strictly subordinate to it over time, not only within one release: if a graph autosave fails (for example, a shared per-origin storage quota that telemetry has been occupying), telemetry yields storage — it is evicted (cleared) — and the graph save is retried exactly once before ever reporting a failure to the tester. Telemetry is best-effort in the other direction too: a full storage quota or a disabled storage API can lose a telemetry record, but must never block, delay, or fail the graph autosave it accompanies, and must never surface as an app-visible error.
- Every acquisition record carries the bend variant active at the moment it happened, and — for an insertion — the `materialId` from the material registry and whether it was acquired by pointer or keyboard. Nothing here hardcodes a material id.
- Every acquisition record carries an attempt-scoped miss count and elapsed time (misses immediately preceding a hit belong to that hit's attempt). These are raw instrument counters, not a validated measure of difficulty: a miss has no known intended operation, so misses preceding a given hit may include mis-taps aimed at something else entirely. Switching the bend variant, posture, tool, or canonical view, or a test-block boundary (a full reset), all clear this in-progress state so a miss from one context can never attach to a hit in another.
- Once known, a transaction resolves to `committed` (an insert/aim/bend/base/prune graph commit), `cancelled` (rolled back, with a reason), `declined` (an ordinary release that chose not to commit — currently only an invalid insertion returned to the tray), or `released` (an ordinary camera release). Camera never edits the graph and is deliberately never `"committed"`. A record is written to storage only once its transaction is fully resolved (or immediately, for a miss, which never opens a transaction); nothing pending, live, or previewed is ever persisted, matching autosave's live-preview exclusion. A cancelled transaction can never be produced by the committed code path, so it can never be misread as a commit.
- **Comparative summaries are bend-scoped only**: they count only resolved bend hits — `operation === "bend"` and `outcome` is `committed` or `cancelled`, never `released`, never `declined`, and never a still-pending/unresolved hit — and explicitly exclude camera and both insertion paths (pointer-drag and keyboard activation) — those remain in the raw per-acquisition records for debugging, but are never treated as a craft-acquisition comparison. This instrumentation does **not** establish which bend variant is faster or easier to use, and must not be described that way anywhere (UI copy, exports, or docs): it has no notion of the tester's intended target, whether a touch matched that intent, or whether the resulting silhouette was correct. First-try acquisition, intended target, correction count, and silhouette completion remain observer-recorded per `tests/browser/PHONE_WEB_TEST_CARD.md` unless a future explicit trial lifecycle records intent directly — that would be a new, separately-tested capability, not an extension of this one.
- A fresh specimen (`?fresh=1`) never deletes study telemetry — that would silently destroy the comparison data a test block exists to produce. Deleting study telemetry is a separate, explicit, one-shot action (`?clearStudyData=1`): the app clears it once and immediately strips the flag from the current URL (`history.replaceState`) and from every URL-construction helper, so an ordinary reload of that same address, or a later variant switch, never re-clears it. The test bridge's `resetForTest` exposes `clearAutosave` and `clearTelemetry` as independent flags for the same reason.
- Export ("Export local study data") is a deliberate, user-triggered action, is treated as persistent chrome (it cancels any active transaction first, resolving that acquisition as cancelled, before proceeding), and is never an automatic upload. It tries the Web Share API with a file payload first; a tester dismissing that share sheet is a distinct, honestly-reported cancellation and never silently falls through to a download. Failing or unavailable Share falls back to an anchor/blob download, then to an on-screen read-only manual-copy view. See `README.md` for why. The export payload includes the same `instrumentVersion` persisted with the dataset (bumped when recording/storage semantics change, independent of `storageVersion`) and a precise disclosure: the export contains timestamps and a randomly generated session ID, and does not contain any direct identifier (name, email, account) or the arrangement's actual botanical content.


## 9. Normal play and optional looking study

- Player-facing camera language is Orbit / Pan. Plant placement language is
  Slide the base. The internal camera token `move` and existing automation hook
  `camera-move` are retained; the naming change does not alter camera/edit laws.
- Normal help presents the fixed-point bend grammar. `?debug=1` explicitly reveals
  Testing tools for comparing bend variants and exporting telemetry. Hidden tools
  are inert and cannot dispatch variant/export commands from their controls. Explicit `?bend=touch`
  links and the test bridge remain available; help describes the active grammar.
- The optional four-step studio tour opens from an empty bowl or the Guide. It does not seat a cutting or change a saved bowl. Its practice button opens the disposable reed lesson.
- Photograph → Save offers the staged photograph or a transparent Scrapbook cutout with the same camera, finish, size and format. The cutout contains the bowl, water and plants; preparing it leaves the stage intact.
- **Shape one reed** is an opt-in practice bowl opened from the Guide. It starts
  with one selected reed on the player's vessel and uses ordinary Aim, the two reed bend rings (or the explicitly selected study grammar), and Step Back/Orbit. Choose any prompt or leave at any time; there is no
  score, required angle or cut. Switching prompts or leaving cancels a live grab.
  Practice has its own in-memory coordinator and never saves an arrangement,
  Garden entry, seat ordinal, lesson progress or acquisition telemetry. Return
  restores the same working coordinator, Undo, camera, selection and controls.
  Reload opens the last saved working bowl by the normal startup path.
  With the bend-stations study active, the Bend prompt can move the pale point
  to Lower, Middle or Upper. Reset reed replaces only the practice specimen with
  the same straight stock and front camera. Neither action writes to the working
  document. The explicit study link `?experiment=bend-stations#practice-bend`
  enters that prompt once, consuming the fragment so a reload returns to work.
- The optional Line and water study is a native disclosure in the help panel.
  Opening/closing it changes no graph, camera, saved data, inventory or ordinal.
  Opening the containing guide cancels an active gesture through the existing
  interruption path. Escape closes the guide and returns focus to its opener.
-   The prompt imposes no count, school roles, target angles, completion detector or
  correctness score. Any number of copies of any registered material is allowed.
  Finishing is the player's decision. Open play is the default.

### Optional studies and stopping

The guide offers Line and water, Two voices, and Before one more cut as freely
available disclosures. They are original prompts, not a school curriculum.
Stop and look cancels any acquired transaction, resets acquisition-attempt
metrics, closes the guide/view menu and enters Step Back. It preserves the last
released camera pose and chosen Orbit/Pan mode. It does not finish a live edit,
write a save, advance an ordinal, certify a composition, or archive an arrangement.
The DOM returns focus to Arrange, which remains immediately available. No tools
or materials are gated, and no cut, view visit, angle or water threshold is required.

### Optional stem-overlap inspection — September 28 presentation study

`Angles → Stem overlaps` is on by default and session-only (owner-requested October 13 revision). It can be switched off; Prevent overlaps remains independently opt-in. It marks approximate
3D penetration between active structural stems (trunk/lateral/twig) of separate
cuttings using their current points and radii. Same-plant contact, organs/stalks,
vessel and floor are not checked. Capsule envelopes are approximate at end caps
and faceted bends; marks mean **possible overlap**, not a physical validity score.
Exact touching and very shallow numerical grazing are excluded. A depth-separated
screen crossing is not enough to mark an area.

Visible insertion, Aim/Bend/base, and remaining-material prune previews feed the
inspection; hover prune uses the same remaining graph. Cancel/Undo restores cues
from the restored material. Toggling cancels an active edit first but writes no
save and changes no camera, selection, ordinal or Undo checkpoint. Marks are
unpickable and never constrain shaping. They stay out of canonical graphs and
Garden thumbnails; Compare studios do not enable them. One kept entry may be
inspected read-only. Off-state hides all marks and avoids detection work.

The presentation uses four angular corners with an open centre, distinct from
the round bend bead. The two-tone mark denotes a possible stem overlap or a
contact stop; it is never an acquisition target. Phone chrome groups Arrange /
Step Back above Edit / Angles / Studio. Studio contains Vessel, Photograph, Garden and the cutting guide;
opening it cancels a live preview, and closing a secondary destination returns
focus to the visible Studio disclosure. This changes presentation only, not the
gesture, persistence, geometry, or independently optional study laws.

See [scope, evidence and phone checks](development/reports/stem-overlaps/README.md)
and the [separate prevention audit](development/reports/stem-overlaps/PREVENTION_AUDIT.md).

### Opt-in stem prevention study

**Angles → Prevent overlaps (study)** is default-off, session-only, and separate
from overlap inspection. Toggling cancels active work first. While on, Aim, Bend
and base translation limit motion against the capsule envelopes of separate active
trunk/lateral/twig branches. Petioles, pedicels, organs, same-cutting contact, floor
and bowl are excluded. Inspection's grazing allowance also applies here.

Every graph still reconstructs from immutable acquisition. Transient accepted
motion parameters define a continuous path from the preceding displayed pose;
this intentionally makes constrained progress gesture-history-dependent without
accumulating vertex deformation. Conservative advancement checks the whole path,
including carried descendants. Contact or work-budget exhaustion keeps a certified
preview and explains the stop. No post-solver nudging, shortening, auto-rerouting,
or unchecked jump at release is allowed. Release commits exactly the displayed
graph; existing cancellation and Undo laws remain authoritative.

Branch pairs already overlapping at acquisition are exempt for that whole gesture,
so old bowls remain editable. Their warnings remain visible, and they may worsen
as well as improve; this is an explicit legacy escape policy, not monotonic repair.
Other branch pairs remain constrained. Exemptions expire at the end of the grab.
Pruning is never blocked by this study.

A pending insertion follows its requested translation freely, but contact with
another cutting makes its seat invalid. Such a release saves nothing and does not
advance the successful-seat ordinal; keyboard insertion obeys the same validity.
Normal kenzan validity remains required. No new storage field or generator law.

The [implementation report](development/reports/stem-prevention/README.md) defines
motion bounds, approximation, bounded-work behavior and unrun phone gates. This
study does not establish exact mesh collision or accepted default phone feel.

### Vessel-footprint study and combined release (October 2)

Recognized `?vesselStudy=` profiles intentionally replace the ordinary circular
insertion/base boundary with explicit elliptical components in separate study
storage. All graph, stock-length, transaction, protection and recovery laws
remain unchanged. Base acquisition locks a component; imported out-of-field
roots retain a documented per-grab legacy allowance. No stored graph is scaled
or moved by selecting a layout. The default layout remains Original. The combined release exposes layouts through Studio → Vessel and persists their identity in the separate v2 envelope described below. See the [profile definitions, exact exceptions,
compatibility limits and evidence](development/reports/vessel-study/README.md).

## Combined presentation and save version 2

Vessel layout and appearance are presentation metadata alongside the canonical botanical document. Layout changes cancel owned previews first, retain every graph/history record, and never fit/scale/relocate existing plants. The same coordinator retains its Undo checkpoint. Footprint laws use the acquired connected planting area; existing protection and overlap markers remain authoritative.

Garden v2 and studio v2 retain stable layout/color/finish IDs, backdrop/perch, photo frame format and optional fibers. Plain scenes retain sceneVersion1; optional botanical tones, photo finishes and light recipes use sceneVersion2 so older readers refuse enhanced scenes rather than silently discard their appearance. Camera is a committed pose, independent of graph geometry. Garden View restores this metadata read-only; Return restores the exact working coordinator and scene. Compare restores each scene under the same temporary camera/world scale. Photograph uses a disposable renderer with independently owned materials, curated lighting and exact output pixels.

New writes use separate v2 keys. Read-only v1 fallbacks remain byte-for-byte intact; missing presentation defaults to Original/Sand/Glaze/Paper/Ground. v1 Garden backups import through validation; v2 backups fail closed in older clients. Invalid/future data blocks writes instead of being overwritten. Stale guards include both v2 and legacy keys. A still-open older client has a separate legacy document; reload the updated app before continuing. No automatic personal-data rewrite or external creation upload occurs.

The studio-craft presentation expansion adds stable Chalk/Iron color IDs, Satin/Speckled finish IDs, and Mist/Clay/Ink backdrop IDs to sceneVersion1. Existing IDs, default colors and Glaze/Stoneware properties stay unchanged. New procedural maps affect ceramic shading only, belong to each studio, and are disposed with that renderer. No vessel vertices, planting areas, camera rules, botanical graphs or active selection change. Old clients that do not recognize a new ID continue to refuse that scene rather than substitute a different appearance.

The same presentation pass adds a stable `plinth` perch ID and refines the existing stone and bench draws. Perches retain the exact vessel contact height and never move plants or planting targets. Previously kept stone/bench scenes receive the refined draw; their already-saved cover pixels are not rewritten. Each perch owns and disposes its procedural resources. Transparent photos omit the floor and all perches.

Clothbound books (`books`) is an additional saved perch. Its level top cover spans the footprints of all selected vessels, including both vessels of a pair. The books meet one another and the floor below the original ceramic contact height; choosing this perch never moves the camera, ceramic, planting beds or cuttings. Existing perch IDs and the default Ground are unchanged. Older readers that do not know the new ID refuse the scene rather than substituting a different perch.

Photograph now separates **Prepare PNG** from explicit Download, supported file Share, and Open image. Preparation retains a visible PNG and does not claim that a device saved it. A scene/framing change, close/reopen, or graphics loss invalidates pending encoding; an earlier prepared image remains available while the dialog stays open and is labelled when its frame is older. Share starts directly from its explicit button, and cancellation never initiates a download. Composition guides are UI only and never enter PNGs, Garden covers or saved scenes. Keep remains an explicit Garden write; preparation and delivery do not save the working bowl. Studio lighting remains the original default; optional photographic light presets are stored as presentation metadata.

The PNG defaults to a 1600-pixel long edge. Save also offers an explicit
3200-pixel export of the same frame and finish; it does not change the preview
camera, arrangement, or Garden cover. A device unable to allocate the chosen
size must report failure, retain the previous prepared image, and offer the
standard size rather than silently upscaling or substituting a smaller file.

Photograph remembers one setup for the current working bowl while the page stays open. Closing, Escape, and Return to arranging retain only the photo backdrop, perch, lighting, all six frame choices, base camera, finish, grid and title. Reopening first cancels any live edit, then rebuilds from the latest committed plants, vessel and botanical tones; it never reinstates older plant geometry. The working-bowl identity survives ordinary edits, Undo and temporary Garden inspection. Only successful fresh-bowl/working-copy replacement advances it; a failed replacement leaves the draft intact. Read-only Garden photographs neither load nor replace this working draft. Reset photo setup explicitly resets to the current bowl's saved setting and view. Page reload discards the draft. None of these actions writes the working bowl or keeps a Garden entry automatically. Graphics loss retains the setup but requires a new renderer on reopen; prepared PNGs and pending encodes remain scoped to their original modal session.

The Photograph Finish controls (Exposure, Contrast, Warmth, Saturation and Vignette) are presentation-only. Neutral bypasses all grading and retains the original draw. Active grading runs on the finished scene framebuffer and is shared by preview, PNG, Garden cover and restored scene; transparent alpha is preserved. It never changes lights, canonical plants, camera or UI pixels. Finish edits invalidate pending PNG encoding. Reset finish does not reset framing. Show original retains the sliders but saving while it is displayed intentionally saves the visible original. Non-neutral recipes use sceneVersion2 so older clients reject rather than discard them; plain legacy scenes remain version1. Unknown recipe fields/versions and invalid numeric ranges fail closed. See the [Photograph finish report](development/reports/botanical-darkroom/photograph.md) for evidence and unrun GPU/phone checks.

### Smaller pinbeds and base recovery (October 4)

Small bed, Single small bowl and Medium oval add three stable layout IDs to the existing seven; Original remains the default. No graph schema, storage envelope or legacy fallback changes. Angles groups presets and stem checks; Studio groups Vessel/Photograph and Garden/Guide. A contact or bounded-work stop names Prevent overlaps during the grab and after release, with the Angles escape route. Actual collision protection is unchanged. See [release evidence and owner checks](development/PINBED_RELEASE.md).

### Placement cue and tap-to-place (experiment)

This is a named experiment. With neither flag, ordinary play is unchanged: the support plate is the single dark cylinder, the destination outline appears only during a tray drag, and a press on the source card begins that drag immediately. Keyboard activation still seats at the deterministic planting point.

`?placeCue=1` draws the accepted planting ellipses in Arrange before any drag, using `profile.areas` / `inPlantingArea` / the same outline as validation. Sample points inside an ellipse are accepted and points outside are not; multi-area layouts keep a gap that is not a bed. The line is quiet while idle and stronger while a cutting is ready. It is hidden in Step Back, while Garden, Photograph, or Vessel covers Arrange, and during a drag, when the existing validity outline is the boundary. The Photograph canvas is built without the cue. The dark pin bed stops at the valid ellipse. The wider plate annulus is a stone rim, so the support plate does not promise its whole footprint. Acceptance is unchanged: no snapping and no relocation of a rejected point.

`?placeTap=1` implies the cue. A tap on the source card (not the Materials menu) readies one cutting: the card is pressed, the boundary strengthens, and the status reads “Tap inside the pins to place.” A later tap at a valid scene position seats that cutting once through the ordinary `beginInsert` / `release` path. An invalid tap leaves it ready and says where the pins are. Tapping the card again, the Cancel button, or Escape cancels. Success ends readiness. It does not repeat. While idle, the source card reads “Drag or tap to place” so the tap is discoverable; builds without `placeTap` keep “drag to the pins”. Cancel occupies a reserved top-rail slot beside the source rather than covering bottom feedback. Idle and ready instructions share a layout footprint, so changing readiness alone does not resize the rail or change the stage projection.

The card press captures its pointer immediately, before the 8px decision, and releases that capture if the press ends as a tap or a cancel. Travel is a drag only when it is strictly greater than 8 CSS pixels. That threshold sits in the 6–10px band: a slip of about 6px still readies or places, and an intentional drag is recognized before the cutting has moved far. The release that readies never also places. A scene drag past the threshold does not place on release. While a cutting is ready, a scene tap places instead of selecting; the status says so. Pointer and click do not both commit: placement listens to pointer release. Only in this tap build, a mouse, touch, or pen click does not activate the card, even when the touch click's detail is 0. Builds without tap-to-place keep the previous rule: a click activates only when its detail is 0. Keyboard activation remains that detail-0 click, and in the tap build it is also a click that is not a mouse, touch, or pen pointer.

Ready, cancel, an invalid tap, and interruption do not create a plant, consume the seat ordinal, add an undo checkpoint, or write a save. The next identity stays the one a later success or an ordinary drag would use. A successful tap writes one plant, one undo checkpoint, and one save, the same as a successful drag. Undo removes it and persists that restored document; the ordinal does not rewind. Reload restores whatever save is current: the seated cutting after a placement save, or the undone bowl after undo.

Readiness is cancelled, with no seat, before Garden, Photograph, or Vessel open; before a material change, a tool change, Undo, or Remove; before leaving Arrange (Step Back or Stop and look); and before Prevent overlaps is toggled, because that changes whether a seat is valid. Opening Angles or choosing Front, three-quarter, or Above does not cancel: those views do not change the planting areas. There is no redo. Blur, a hidden page, page hide, and resize or orientation change cancel readiness and an armed tap that has not become a drag; they do not seat. A pointer cancel during the arm does not ready and does not place. A pointer cancel during a scene tap leaves the cutting ready. An acquired drag still follows the existing interruption list; blur alone does not roll a drag back.

A standalone study build may set `globalThis.__LL_PLACE__` to `"1"` or `"2"` instead of a URL flag. Players do not see flag names. See the README for the three files.

An armed card or scene press has one pointer owner. A second pointer cannot
replace that owner or place its cutting. Commands and system interruptions
discard the held press before changing the camera or graphics; the later release
cannot seat, save, consume an ordinal, or add an undo checkpoint. This is distinct
from idle readiness: Angles can retain the ready cutting for a new tap. Premature
capture loss cancels the held press; implicit loss after a completed release is a
no-op. A projection-changing stage measurement clears the press before applying
the lens. Release also checks current canvas size/projection and pointer travel,
including when no intermediate move or resize event was delivered.

### Winter wood study

In the opt-in wood edition a new bowl starts with Wild Cherry. The Bare branch
card offers Wild Cherry and Silver Rain. Both are saved scene choices for all
bare wood in that bowl. Reset restores Wild Cherry here. A prior explicit legacy
tone remains readable and visible while selected. Existing v1 wood with no tone
retains its original appearance. Untoned v2 specimens use Wild Cherry.

The v2 winter wood study adds asymmetric flares, occasional healed scars
and denser visible rings. Collar placement includes inactive child records.
Bark, old wounds and taper use permanent stock distance, independent of edit
history and tone. Changing tones never replaces geometry. New pruning exposes
fresh wood and cannot spontaneously heal. These are presentation details with
no graph, picking or gesture changes. See [the study](development/WINTER_WOOD.md).

The natural surface pass gives Japanese white pine a plated leader and lighter
shoots. Flowering branch, Lobed-leaf branch and v1 Berry twig carry grain over
their selected wood tones. These surfaces use stock distance through the cut
preview, a committed cut and a reload. At the foot of each pine shoot, extra
surface rings form a flared collar. Normals and grain blend into the leader
in the material frame of the original attachment. The leader, branch paths,
stored stock, hit proxies, petioles, pedicels and Bare branch tones stay fixed.

### Botanical tones (October 13)

Studio offers named, material-specific tone choices. A setting applies to all
cuttings of that material family in one bowl, including new stock; it is not a
random reroll or a per-organ paint operation. Natural preserves the accepted
appearance. Color edits reuse material and geometry identities and leave graph,
seed, frame, hit proxy, prune opacity and acquisition behavior unchanged. The
nodding bell retains its green collar. Reed and trailer keep their natural greens.

The regular chooser shows three named looks with small unlit botanical samples and
part-color strips derived from the appearance resolver. Families in the committed
bowl appear first; remaining choices are folded under Other cuttings. Samples
represent colors and recognizable forms, not the exact seed or final lit pixels.
Choosing the already-selected look does not create another save.

The optional `botanicalTones` scene field is a validated map of fixed family and
preset IDs; absent means Natural. An explicit nonnatural color edit promotes the
presentation envelope to sceneVersion 2 so old readers refuse rather than discard
its settings. Legacy scenes stay version 1 until an enhanced presentation setting
is explicitly saved. Unknown future versions/fields/presets fail closed. Garden,
working copies, comparison and Photograph restore the same tones. Opening/changing
these controls cancels active editing first, and scene save failure leaves the
previous settings intact. Botanical schema and generator versions are unchanged.


## Botanical stock and palette refinement, October 13

The live catalog appends `compact-flower-v1`, `broad-blade-v1`, and `lobed-leaf-v1`.
All twelve established tray IDs, their old versions, and frozen workbench profiles
remain registered. Bare branch, Leafy shoot, and original Flower volume move under
More cuttings; they are neither deleted nor converted in saved bowls. Compact
flower has one small tufted organ on its own pedicel, not a scaled copy of the
five-organ volume head. It retains the existing stalk and tuft acquisition law.

Single flower's October 13 appearance revision replaces its shallow five-petal
dish with a connected open cup and rear receptacle. Only derived mesh appearance
changes: the `single-flower-v1` generator, fixture, frame, scale, 0.7 acquisition
envelope, supporting-pedicel station and direct-head tilt law remain unchanged.
Its Natural / Warm rose / Soft lilac recipes retain their IDs and colors.

Lobed leaf retains the XY silhouette, color variation and petiole seam of its
five-lobed blade. In the natural surface draw, those five primary veins rise
together and their distal lobes recurve by different amounts. Violet sprig’s
small divided leaves receive a shallower version; Starry pincushion keeps its
previous surface. The reverse stays quieter and paler. On recurved blades,
front and reverse vein ribbons follow each rendered facet; acquisition still
uses the final surface and leaves all notch gaps empty. Canonical leaf, seed,
attachment, botanical tones and the authored baseline draw are unchanged.

Broad leaf has one persistent petiole/midrib branch and a derived continuous
lamina. The lamina follows transported material frames through Aim and Bend.
Original stock width and texture stations come from its immutable version/seed;
a distal cut clips the blade without rescaling or retapering the remaining leaf.
Prune preview and committed cut share the same geometry, and Undo restores the
same stock. This adds no independent folding/twisting or leaf-area collision law:
stem overlaps and Prevent overlaps still cover structural stems only.

Botanical tone edits and Photograph finish edits preserve one another's optional
metadata. Resetting either removes only its own recipe; an already enhanced scene
stays version2. Invalid or future data refuses load/import without modifying bytes.
See [the combined report](development/reports/botanical-darkroom/README.md).

### Natural surface pass — November 16, presentation only

The accepted surface draw is `natural`; `?surface=baseline` restores the earlier
uniform stems and authored flat surfaces for comparison. No graph, generator,
schema, gesture, acquisition proxy or persistence law changes. See the
[polish report](development/reports/botanical-polish/README.md).

- Visible stems taper and vary by stock coordinates only (distance from the
  branch base along original rest lengths, uncut stock length and identity).
  Bend and aim never change a ring's radius, and a cut never re-tapers retained
  stock. Ring centres stay exactly on the graph's points.
- An uncut tip closes in its own colour. Only a real cut, and the base, show
  the pale cut face. Hit proxies keep their uniform radius.
- Leaf, parasol, seed-disc and broad-blade surfaces are bent by a seeded,
  deterministic field per organ. Sphere-acquired leaves stay inside their
  polygonal proxy, by uniform scaling of the field. Exact-surface organs
  acquire the bent surface itself.
- Repeated flowers vary in vertex colour only. Their geometry, head transforms
  and acquisition are unchanged.

### Quiet scenic photo backdrops

`hills` (Mist hills) and `garden` (Garden shade) are additive, static painted photo backdrops. Their centre crop preserves aspect instead of stretching, and the same rendering path is used in preview, PNG, Garden covers and restored scenes. They add no world geometry, move no botanical material and alter no lighting. The existing floor/perch receives real scene shadows; the backdrop itself is unlit. Each renderer owns its procedural texture and releases it on replacement or close. Transparent omits it. All older backdrop IDs and default paper appearance remain unchanged; older readers reject unknown new IDs. See the [backdrop report](development/reports/photo-workflow/backdrops.md) for automated evidence and unrun GPU/phone checks.

### Quiet material walls — November study

Sage, Clay and Dusk retain their saved IDs and base colours. Their wall surfaces now depict brushed limewash, floated plaster and woven linen respectively in Arrange, Photograph and restored scenes. They share the same aspect-correct, unlit backdrop path as the two scenic choices. Swatches sample those very surfaces. Warm paper, Mist and Ink remain seamless flat grounds; Transparent, Garden covers already kept, underlying lights and shadows are unchanged. No extra control, world geometry, stored option or migration is required.

### Photograph camera and lighting — October 13 owner revision

Photograph framing is evaluated from its chosen reference view on every change,
never accumulated from the last slider result. Closer and screen-relative Across /
Height have wider travel; optional Turn, Elevation and Tilt change only the photo
camera. Altered elevation remains 3–87 degrees above the target, while an untouched
reference (including Above) remains exact. Downward pan stops on its screen-space
ray before the camera crosses y=0.12. Closing in on an already low frame may lift
position and target equally to retain that clearance, without changing view
direction, roll or requested radius. An untouched inherited lower pose remains
exact; changed framing does not push it lower. Tilt is saved in the existing camera
`up` vector, with no new camera schema or second roll recipe. Explicit presets and
ordinary Step Back orbit retain their existing world-up behavior. Garden View
restores the saved pose; Compare continues to use one shared temporary camera.

Studio, Soft window and Evening reuse the existing hemisphere, key and fill
lights and one shadow map. Studio reproduces the accepted light values; the other
recipes intentionally change light direction and colour rather than post-process
tone alone. The light choice applies to the preview, PNG and retained Garden
scene. It changes no plant, vessel, frame, background alpha or working gesture law.
Optional `photoLighting` is sceneVersion2 metadata: older strict readers refuse an
unrecognized scene field rather than silently lose the choice. See the
[camera and light report](development/reports/photo-workflow/camera-light.md).

Photograph’s **Light from** choice leaves the three original presets exact unless
a placement is selected. Left, Right and Behind use a lower key relative to the
bowl's Front view; framing or orbiting never swings the lights. Colour, fill
and the single shadow map are still the preset's. A non-default placement is
optional sceneVersion2 `photoLightDirection` metadata. The photo draft, PNG,
kept view, comparison and working copy agree, with no changes to the botanical
graph or camera. Visit's shared room lighting is unchanged.

### Near wall in Photograph

**Near wall · cast shadows** moves the current studio surface just behind the
bowl, perch and visible cuttings, facing Front. Its colour/paint remains the
chosen backdrop. Only the existing key makes the shadow. **Low front** is an
independent Light from position that lets the cast reach the wall; side and rear
light can leave it blank. The wall never casts its own shadow. Painted scenery and
Transparent disable and clear the option. Off is the historical draw. A kept near
wall stores optional v2 `photoWallShadow: true`; old readers refuse it and
existing documents are unchanged. Preview, PNG and kept-scene viewing use the
same stage; Visit retains its own room. No cutting, seat or control point moves.

### Deliberate Photograph close-ups — October 14 owner revision

Photograph's Frame panel offers Close detail and Whole view. Close detail first
arms a single preview tap; it does not move the camera until that tap completes.
A stationary primary press released on the same, unchanged preview centres the
chosen point at the current camera target's depth and requests at least 3.5×
Closer. It is framing, not picking, autofocus or depth-of-field simulation. Across
and Height remain the precise correction controls. Pan bounds and floor clearance
can limit an edge request. Whole view resets all six framing offsets to the chosen
reference, preserving setting, light and Finish.

Closer now reaches 4.8×. Changed framing cannot bring the camera nearer than 1.5
world units to its target; an inherited closer camera remains exact and may back
away, but cannot move closer again. This prevents repeated Keep/reopen/Closer
from approaching the camera's near plane. Existing neutral frames remain exact.
No field-of-view or lens field is added: the same camera position/target/up carries
the close-up through preview, PNG, Garden, backups and session resume. Compare
still owns its shared temporary camera.

Movement beyond eight CSS pixels, another pointer, cancellation, leaving the
preview, changed preview bounds, blur, hiding the page, resize, graphics loss,
panel switches and closing discard an unfinished detail press. Escape while
choosing cancels that choice before closing the dialog. Selecting a detail does
not save the working bowl or Garden, consume an ordinal, or change a plant.
### Facing one attached part
In Arrange / Shape, an ordinary release on a flower, organ-backed leaf, or silver-seed disc makes that exact part available in Edit. Twist left/right turns only that organ by 15° around the local tangent of its supporting stalk at its attachment. It changes the saved organ spin, never its location, the angle to its own stalk, another organ, branch points, material frames, or seat ordinal. Whole-cutting Turn and the existing single-flower Aim remain separate. The selection is temporary, scoped to its document, and never inferred from an adjacent stalk, a hover, or an interrupted press. A saved twist is one reversible named edit using prewrite-before-commit. A failed write preserves the graph and previous Undo. There is no additional save field or change to structural overlap protection.

### Violet cuttings — October 14 candidate

`violet-sprig-v1` and `indigo-spire-v1` are additive durable generators. Their
flowers occupy multiple persistent stations, so ordinary distal pruning can
shorten the line while retaining lower flowers. Each bloom has an ordinary
pedicel; no petal-editing, reattachment, new growth, or stem-shortening verb is
introduced. Tone choices are presentation-only family recipes, validated and
saved through the existing enhanced-scene envelope. Older strict readers refuse
unknown materials/tones rather than discard them. Single flower moves into More
cuttings; its generator, frame, direct-head control and saved graphs stay intact.
Nodding v2's thinner, lobed bell is appearance only; v1's arrays and both versions'
canonical graph, acquisition envelope and shaping remain unchanged.

### Starry pincushion — additive stock study

`starry-pincushion-v1` adds three independently supported heads at different
heights and two small divided leaves. Each head is one existing bloom organ;
its tiny florets and pointed bracts are derived visual parts, not independently
editable graph records. Cutting above the middle arm retains both lower heads.
The stock uses existing Aim, Bend, Prune, insertion, Undo and persistence laws.
Its tone recipes do not change geometry or targeting. Existing generator
versions, canonical fixtures and historical profile meanings remain frozen.

### Fitted Compact and Blossom spray petals — October 14 candidate

Compact and both Blossom spray versions use authored, closed petal surfaces with
nonintersecting polar sectors. Compact's rendered flower is approximately 12%
wider and more cupped; spray has a lighter, six-petal opening. This intentionally
revises those derived appearances only. Canonical graph/seed/scale/spin/frame,
pedicel acquisition, hit envelopes, pruning and saved scenes are unchanged.
Historical flower-volume rendering remains exact. This does not add petal or
leaf collision protection between separate organs. See the [petal report](development/reports/authored-flower-petals/README.md).

### Silver seed spray — additive dried material

`silver-seed-v1` adds six dry, papery seed-pod partitions on individual pedicels,
carried by three sparse lateral arms. Its semantic organ kind is `seedpod`;
craft cues name **seed discs** and **seed-disc stems**. Cutting one stalk removes
one whole disc. An upper structural cut retains lower arms/discs and all inactive
history. There is no membrane-part editing or seed scattering. Existing stock,
frozen profiles, graph fields, Aim/Bend/prune and cancellation remain unchanged.

The two-sided membrane and fibrous rim use exact surface acquisition, including
both faces and the visible edge. Empty corners outside the oval are not a sphere
proxy. Hits retain the existing supporting-pedicel Aim and prune grammar.
Committed material uses opaque shading; prune and insertion use their existing
transient opacity. Tones change presentation only. Old builds refuse the new
generator rather than partially accepting its new organ kind.

The Argon follow-up refines only the dry partition's derived appearance: no
leaf-like midrib or pinnate vein ribbons, with restrained paper shading and the
existing closed perimeter rim. Membrane shape, stock, attachment, tone recipes,
editing and saved graph identity are preserved. Exact acquisition continues to
derive from the visible membrane and rim. See the [checked consultation](development/reports/argon-followup/README.md).

### Parasol leaf — additive leaf held over the water

`parasol-leaf-v1` adds one slender stalk with a short neck and one round open
blade, plus a shorter young stalk that carries a leaf still furled. The open
blade is one existing `leaf` organ at the neck's tip and the furled leaf is one
existing `bud` organ at the young stalk's tip. No organ kind, graph field,
schema version, solver, gesture or persistence rule changes, and this preserves
the contract above. Existing generators, fixtures and frozen profiles are
untouched; the catalog only gains a final entry.

- The stalk and the young stalk are ordinary Bend-eligible `trunk` and
  `lateral` records. The neck is a `petiole`: it aims and never bends. A press
  on the blade aims the neck by the existing surface-grip law, so it tilts the
  blade about the stalk tip. Edit → Twist can roll the whole blade about the neck;
  there is no leaf-surface bending, per-rib edit or new handle.
- The young stalk attaches below the trunk's `0.62` minimum cut. A cut on the
  main stalk therefore removes the neck and open blade and always retains the
  furled leaf. A cut on the young stalk removes only the furled leaf. A cut on
  the neck removes only the open blade. Inactive records are retained.
- Craft cues name the lateral **young leaf stem** and its organ a **furled
  leaf** for this generator only. Every other material keeps `bud` wording.
- The blade, its ribs and the furled leaf use exact surface acquisition. The
  open water beside a hovering blade is not a pick proxy.
- The material has no tone family; it resolves to Natural like reed and
  trailer, so saved scenes gain no key. A build without this generator refuses
  a backup that contains it, whole, by the existing import law.

### Hanging flower stock

New Lantern spray cuttings reserve `lantern-spray-v2`. The distal arm turns down past its crest; each of the same five independent pedicels leaves its node outward and ends near vertical. These lines are authored once by the deterministic generator. The pending graph, pick path, bends, cuts, reload, and working copy all use those same points. There is no real-time weight simulation. V1 remains registered for existing bowls, old work and backups; older builds cannot import new v2 material.

For `nodding-flower-v2`, two editing joints divide one continuous flowering axis. In its natural drawing, rings on either side meet at the original continuation's stock radius; removal of a distal piece does not change the profile on the piece kept. This is a surface correction only: supports, radii in the save, flowers, hit paths, and v1 stay unchanged.

New Nodding flower stock uses `nodding-flower-v3`: its original authored arc is sampled more closely around the crest. Tube rings, pick path and cuts still share canonical samples. Existing v2 arrangements and the historical Botanical refinements profile keep the older nine-segment neck; v1 is also retained. Older builds cannot open newly generated v3. The ordinary bend solver and default bead fraction are unchanged; the finer crest resolves touch nearer the neck’s root. Across six seeds and three displacements at the default bead, bloom movement differed by at most 0.007 world units from v2 (under 3%); touch bends at the steepest turn differed by up to 0.061, about 4% of neck length. This is automated comparison, not Pencil evidence.
