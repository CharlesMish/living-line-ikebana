import test from "node:test";
import assert from "node:assert/strict";
import { freshFlowers, readFlowers } from "../../src/app/flowerTray.ts";
import { freshReeds, readReeds, reserveReed, takeReed } from "../../src/app/reedTray.ts";
import { add, bendBranch, deserializePlantGraph, pruneBranch, sampleBranch, serializePlantGraph,
  toCanonicalPlantGraph, vec3 } from "../../src/core/index.ts";
import { acquireRing, pairedRings } from "../../src/core/pairedBend.ts";
import { nextMixedReed } from "../../src/core/reed.ts";
import { reedSize } from "../../src/core/trayReed.ts";
import { stemShapes } from "../../src/presentation/stemShape.ts";

test("nine reeds share a scale and keep their parts, taper and two bending regions in any seat", () => {
  const stock = freshReeds([]);
  assert.deepEqual(stock.map(g => reedSize(g.seed)),
    ["short","original","tall","short","short","short","tall","tall","tall"]);
  assert.equal(new Set(stock.map(g => g.specimen!.key)).size, 9);
  for (const [slot, offer] of stock.entries()) {
    const g = reserveReed(stock, slot, 1).graph;
    const other = reserveReed(stock, slot, 17).graph;
    const id = g.rootBranchId;
    const root = g.branches.get(id)!;
    assert.equal(other.id, "plant-17");
    assert.deepEqual({ ...other, id: g.id }, g);
    assert.deepEqual(g.specimen, offer.specimen);
    const profile = stemShapes(g).get(id)!;
    assert.equal(profile.radiusAt(.4, .7), stemShapes(other).get(id)!.radiusAt(.4, .7));
    const rings = pairedRings(g, root);
    assert.equal(rings.length, 2);
    for (const {distance} of rings) {
      const ring = acquireRing(g, root, distance, vec3(0,0,1))!;
      const target = add(sampleBranch(root, distance).position, vec3(.38,.1,0));
      const moved = bendBranch(g, { branchId: id, stationDistance: distance, ring, target });
      assert.notDeepEqual(moved.branches.get(id)!.points, root.points);
      const pruned = pruneBranch(moved, id, root.activeLength * .84);
      const saved = serializePlantGraph(pruned);
      const loaded = deserializePlantGraph(saved);
      assert.equal(serializePlantGraph(loaded), saved);
      assert.deepEqual(loaded.specimen, offer.specimen);
      assert.equal(stemShapes(loaded).get(id)!.stockLength, profile.stockLength);
      const stem = loaded.branches.get(id)!;
      assert.equal(pairedRings(loaded, stem).length, 2);
      for (const grip of pairedRings(loaded, stem)) {
        const grab = acquireRing(loaded, stem, grip.distance, vec3(0,0,1))!;
        assert.deepEqual(grab, acquireRing(pruned, pruned.branches.get(id)!, grip.distance, vec3(0,0,1)));
      }
    }
  }
  assert.deepEqual(stock, freshReeds([]));
});

test("a seat replaces just its reed, Garden skips held cuts and Mixed follows the bowl", () => {
  const original = freshReeds([]);
  const tall = reserveReed(original, 8, 1).graph;
  assert.equal(nextMixedReed([tall]), "original");
  const following = takeReed(original, tall, [tall]);
  assert.deepEqual(following.slice(0,8), original.slice(0,8));
  assert.equal(following[8].seed, 90017);
  assert.deepEqual(freshReeds([tall]), following);
  assert.deepEqual(readReeds(JSON.parse(JSON.stringify(following)), [tall]), following);
  const short = reserveReed(following, 3, 2).graph;
  assert.equal(nextMixedReed([tall, short]), "tall");
  const middle = reserveReed(original, 1, 3).graph;
  assert.equal(nextMixedReed([tall, short, middle]), "short");
  assert.throws(() => takeReed(following, tall, [tall]));
  assert.throws(() => readReeds(original, [tall]));
});

test("only pre-reed saves receive new stock. Damaged or reordered offers are rejected", () => {
  const tray = freshFlowers();
  const { reeds, reedTrayVersion, ...old } = tray;
  assert.deepEqual(readFlowers(old, []), tray);
  assert.throws(() => readFlowers(old, [toCanonicalPlantGraph(reserveReed(reeds, 1, 1).graph)]));
  assert.throws(() => readFlowers({ ...old, reedTrayVersion }, []));
  assert.throws(() => readFlowers({ ...tray, reedTrayVersion: 2 }, []));
  assert.throws(() => readReeds(reeds.slice(1), []));
  assert.throws(() => readReeds([...reeds].reverse(), []));
  for (const value of [undefined, .19, NaN, -.1]) {
    const bad = JSON.parse(JSON.stringify(tray));
    bad.reeds[2].specimen.jointAngles[3] = value;
    assert.throws(() => readFlowers(bad, []));
  }
});
