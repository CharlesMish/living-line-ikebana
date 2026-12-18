import { createShortReed, createTallReed } from "../../src/core/reed.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { createReed, createArchingTrailer, createNoddingFlowerV2, bendBranch, sampleBranch, previewPrune, applyPrune, validatePlantGraph } from "../../src/core/index.ts";
import { pairedRings, acquireRing } from "../../src/core/pairedBend.ts";
import { add, angleBetween, distance, subtract, vec3 } from "../../src/core/math.ts";
import { StemPrevention } from "../../src/app/stemPrevention.ts";

const base = vec3(0, .55, 0);
for (const create of [createReed, createShortReed, createTallReed, createArchingTrailer]) {
  test(create.name + ": two independent broad regions, including after trimming", () => {
    const graph = create("plant-1", 8278, base);
    const root = graph.branches.get(graph.rootBranchId)!;
    for (const plant of [graph, applyPrune(graph, previewPrune(graph, root.id, root.activeLength * .84))]) {
      const b = plant.branches.get(root.id)!;
      const [inner, outer] = pairedRings(plant, b);
      for (const station of [inner, outer]) {
        const ring = acquireRing(plant, b, station.distance, vec3(0, 0, 1))!;
        const start = sampleBranch(b, station.distance).position;
        const target = add(start, create !== createArchingTrailer ? vec3(.65, .1, 0) : vec3(.05, .65, 0));
        const request = { branchId: b.id, stationDistance: station.distance, ring, target };
        assert.deepEqual(bendBranch(plant, { ...request, target: start }), plant);
        const moved = bendBranch(plant, request);
        assert.deepEqual(validatePlantGraph(moved), []);
        const after = moved.branches.get(b.id)!;
        assert.ok(distance(sampleBranch(after, station.distance).position, target) < distance(start, target) - .005);
        for (let i = 0; i < ring.weights.length && ring.weights[i] === 0; i++) assert.deepEqual(after.points[i + 1], b.points[i + 1]);
        assert.deepEqual(after.restLengths, b.restLengths);
        const prevention = new StemPrevention(() => true, () => [plant]);
        const guarded = prevention.bend(plant, { plantId: plant.id, branchId: b.id, variant: "bead", stationDistance: station.distance, context: { ring } }, target);
        assert.ok(distance(sampleBranch(guarded.branches.get(b.id)!, station.distance).position, sampleBranch(after, station.distance).position) < 1e-8);
      }
    }
    const stub = applyPrune(graph, previewPrune(graph, root.id, .67));
    assert.equal(pairedRings(stub, stub.branches.get(root.id)!).length, 0);
  });
}
test("flower stalk and neck retain their original bend", () => {
  const g = createNoddingFlowerV2("plant-2", 9255, base);
  for (const branch of g.branches.values()) assert.equal(pairedRings(g, branch).length, 0);
});

test("a renewed outer grab cannot keep tightening the broad trailer into a kink or push it under its seat", () => {
  let g = createArchingTrailer("tail", 9255, base);
  const stock = g.branches.get(g.rootBranchId)!;
  const initial = pairedRings(g, stock)[1];
  const limits = acquireRing(g, stock, initial.distance, vec3(0, 0, 1))!.jointLimits;
  for (let i = 0; i < 10; i++) {
    const root = g.branches.get(g.rootBranchId)!;
    const ring = acquireRing(g, root, initial.distance, vec3(0, 0, 1))!;
    const grip = sampleBranch(root, initial.distance);
    g = bendBranch(g, { branchId: root.id, stationDistance: initial.distance, target: add(grip.position, vec3(0, -5, 0)), ring });
    const next = g.branches.get(root.id)!;
    assert.ok(next.points.every(p => p.y >= base.y - 2e-8));
    for (let j = 1; j < next.restLengths.length; j++) {
      const a = next.points[j - 1], b = next.points[j], c = next.points[j + 1];
      assert.ok(angleBetween(subtract(b, a), subtract(c, b)) <= limits[j] + 2e-7);
    }
  }
});
