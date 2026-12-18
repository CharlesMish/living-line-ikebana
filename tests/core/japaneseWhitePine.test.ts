import assert from "node:assert/strict";
import test from "node:test";
import { createJapaneseWhitePine, WHITE_PINE_VERSION } from "../../src/core/japaneseWhitePine.ts";
import { add, aimBranch, applyPrune, bendBranch, deserializePlantGraph, organPosition, previewPrune,
  serializePlantGraph } from "../../src/core/index.ts";
import { turnCutting } from "../../src/core/turnCutting.ts";
import { cutCue } from "../../src/app/craftCues.ts";
import { assertAttachmentCoincidence, assertRestLengthsPreserved } from "./helpers.ts";

test("three unequal terminal brushes travel with the stock and two survive removing the leader", () => {
  for (const seed of [8278, 9255, 10232]) {
    const base = { x: -.3, y: .55, z: .1 };
    const graph = createJapaneseWhitePine("plant-1", seed, base);
    const bytes = serializePlantGraph(graph), leader = graph.branches.get(graph.rootBranchId)!;
    assert.equal(graph.generatorVersion, WHITE_PINE_VERSION);
    assert.equal(bytes, serializePlantGraph(createJapaneseWhitePine("plant-1", seed, base)));
    const organs = [...graph.organs.values()];
    assert.equal(organs.length, 3);
    assert.equal(new Set(organs.map(o => o.branchId)).size, 3);
    for (const organ of organs) {
      assert.equal(organ.kind, "leaf");
      assert.equal(organ.distance, graph.branches.get(organ.branchId)!.activeLength);
    }
    const upper = organs.find(o => o.branchId === leader.id)!;
    const lower = organs.filter(o => o.branchId !== leader.id);
    assert.ok(lower.every(o => o.scale < upper.scale));
    const end = leader.points.at(-1)!;
    for (const edited of [
      turnCutting(graph, Math.PI / 2),
      aimBranch(graph, leader.id, end, add(end, { x: .3, y: .4, z: -.5 })),
      bendBranch(graph, { branchId: leader.id, stationDistance: leader.activeLength / 2, target: add(end, { x: -.3, y: .1, z: .55 }) }),
    ]) {
      assert.notDeepEqual(organPosition(graph, upper.id), organPosition(edited, upper.id));
      assertRestLengthsPreserved(graph, edited); assertAttachmentCoincidence(edited);
    }
    const cut = previewPrune(graph, leader.id, leader.activeLength * .73);
    assert.deepEqual(cut.removedOrganIds, [upper.id]);
    assert.match(cutCue(graph, cut, true).detail, /1 needle tuft/);
    const result = applyPrune(graph, cut);
    assert.equal(result.organs.get(upper.id)?.active, false);
    for (const organ of lower) {
      assert.deepEqual(result.organs.get(organ.id), organ);
      assert.deepEqual(organPosition(result, organ.id), organPosition(graph, organ.id));
    }
    assertAttachmentCoincidence(result);
    assert.equal(serializePlantGraph(deserializePlantGraph(serializePlantGraph(result))), serializePlantGraph(result));
    assert.equal(serializePlantGraph(graph), bytes);
  }
});
