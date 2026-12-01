# Clothbound books

In Photograph → Scene, select **Clothbound books** under Perch. Try a three-quarter view to see how the upper binding and the lower fore-edge meet; turn the light to catch the joint beside the spine. Transparent still omits both perch and floor.

Two closed, slightly offset volumes present a broad, level cover. The upper book shows a rounded, ruled spine and the lower book is reversed to show layered paper. The board overhang, inset page block, hinge and curved spine are separate three-dimensional surfaces. Their two small, repeatable texture maps belong to the perch; the arrangement, seed and camera do not contribute to them.

The cover fits the full ceramic footprint, including the gap between the two vessels in Separate small bowls. The top remains at the old bottom-of-vessel height and the ground meets the bottom cover. The single added perch ID is `books`. Scene validation, working copies, Garden and backups use the same catalog; older builds which do not recognize `books` refuse such a scene instead of replacing it with Ground. Existing entries retain their saved IDs and cover pixels.

**Checks:** `tests/presentation/bookPerch.test.ts` casts downward rays onto the actual upper cover around every ceramic perimeter in all ten layouts. The photo-stage and scene-persistence tests also include the new perch in contact height, disposal, working save and Garden backup round trips. Render inspection used the saved Under the Copper Beech arrangement on textured Sage and Garden shade with software WebGL in Chromium.
