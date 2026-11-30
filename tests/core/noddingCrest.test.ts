import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { add, bendBranch, bendStationAtFraction, clamp, createNoddingFlowerV2, createNoddingFlowerV3,
  deserializePlantGraph, distance, dot, normalize, organPosition, sampleBranch, serializePlantGraph,
  subtract, validatePlantGraph } from "../../src/core/index.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { createDomainAdapters } from "../../src/app/domainAdapters.ts";
import { TransactionCoordinator } from "../../src/input/index.ts";
import { botanicalTonePatch } from "../../src/presentation/botanicalTones.ts";
import { getMaterialAppearance } from "../../src/presentation/materialAppearance.ts";

const base = { x: 0, y: .55, z: 0 };
const seeds = [8278, 9255, 10232];
const v2Hashes = ["d3c88134c513b30ddd9668485f207722136a216c6117bfc225d1ea678b1d1ca4",
  "23632ffbb14a2aa8431e2cf3db73ce1db2eb3a6fc525c7f790e13ccde1dbc45f", "d6110d2f78aecd71880a1aaebacaa45737e88678d35ba09cc9335fbcd4f3c8b5"];

test("a finer nodding crest stays on the authored rest arc with the bell and existing v2 graphs intact", () => {
  for (const [i, seed] of seeds.entries()) {
    const v2 = createNoddingFlowerV2("p", seed, base), v3 = createNoddingFlowerV3("p", seed, base);
    const legacy = serializePlantGraph(createNoddingFlowerV2("plant-1", seed, base));
    assert.equal(createHash("sha256").update(legacy).digest("hex"), v2Hashes[i]);
    assert.equal(serializePlantGraph(deserializePlantGraph(legacy)), legacy);
    assert.deepEqual(validatePlantGraph(v3), []);
    const neck = v3.branches.get("p:neck")!, old = v2.branches.get("p:neck")!;
    for (const p of old.points) assert.ok(neck.points.some(v => distance(p, v) < 1e-10));
    assert.deepEqual(neck.points.slice(-5), old.points.slice(-5));
    const d = neck.points.slice(1).map((p, k) => normalize(subtract(p, neck.points[k])));
    const worst = Math.max(...d.slice(1).map((v, k) => Math.acos(clamp(dot(v, d[k]), -1, 1))));
    assert.ok(worst < .16, "no polygonal elbow above the bell");
    assert.deepEqual(v3.organs, v2.organs);
    assert.deepEqual(organPosition(v2, "p:bloom"), organPosition(v3, "p:bloom"));
    assert.equal(getMaterialAppearance(v3.generatorVersion), getMaterialAppearance(v2.generatorVersion));
    assert.deepEqual(botanicalTonePatch(v3.generatorVersion, { "nodding-flower": "violet" }), botanicalTonePatch(v2.generatorVersion, { "nodding-flower": "violet" }));
    for (const fraction of [.24, .54, .82]) {
      for (const move of [{x:.5,y:.2,z:.1}, {x:-.2,y:0,z:.45}, {x:-.65,y:-.12,z:-.2}]) {
        const displacement = [v2, v3].map(graph => {
          const b = graph.branches.get(neck.id)!, station = bendStationAtFraction(b, fraction)!;
          const bent = bendBranch(graph, {branchId:b.id, stationDistance:station, target:add(sampleBranch(b,station).position,move)});
          assert.deepEqual(validatePlantGraph(bent), []);
          assert.deepEqual(bent.branches.get(b.id)!.restLengths, b.restLengths);
          return subtract(organPosition(bent,"p:bloom")!, organPosition(graph,"p:bloom")!);
        });
        assert.ok(distance(displacement[0], displacement[1]) < (fraction === .54 ? .01 : .07));
      }
    }
  }
});

test("cutting at the newly resolved crest ends on the true path and Undo restores it exactly", () => {
  const g = createNoddingFlowerV3("p", 8278, base), neck = g.branches.get("p:neck")!;
  const c = new TransactionCoordinator(createDomainAdapters(), {
    plants: new Map([[g.id, g]]), camera:canonicalCameraPose("front"), selectedPlantId:g.id, successfulPlantOrdinal:1,
  });
  const at = .21 * neck.activeLength;
  c.commandTool("prune");
  assert.ok(c.beginPrune(1,{plantId:g.id,branchId:neck.id,acquiredMaterialDistance:at,context:{}},{distance:at}).ok);
  c.release(1);
  const cut = c.getDocumentSnapshot().plants.get("p")!;
  assert.ok(distance(cut.branches.get(neck.id)!.points.at(-1)!,sampleBranch(neck,at).position) < 1e-9);
  assert.equal(cut.organs.get("p:bloom")!.active,false);
  assert.equal(serializePlantGraph(deserializePlantGraph(serializePlantGraph(cut))), serializePlantGraph(cut));
  c.commandUndo(); assert.equal(serializePlantGraph(c.getDocumentSnapshot().plants.get("p")!),serializePlantGraph(g));
});
