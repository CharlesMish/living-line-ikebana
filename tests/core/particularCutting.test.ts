import assert from "node:assert/strict";
import test from "node:test";
import { createBareBranchV2 } from "../../src/core/bareBranchV2.ts";
import { WoodStock } from "../../src/core/woodStock.ts";
import { HABITS } from "../../src/core/specimen.ts";
import { add, bendBranch, createBareBranch, deserializePlantGraph, pruneBranch, sampleBranch, serializePlantGraph,
  toCanonicalPlantGraph, validatePlantGraph, validSeatReservation, vec3 } from "../../src/core/index.ts";
import { stemShapes } from "../../src/presentation/stemShape.ts";
import { pairedRings } from "../../src/core/pairedBend.ts";
import { turnCutting } from "../../src/core/turnCutting.ts";

const base = vec3(0, .55, 0);
test("three offers can take the first seat in any order without rekeying, rerolling or spending siblings", () => {
  let calls = 0;
  const stock = new WoodStock(base, (...args) => { calls++; return createBareBranchV2(...args); });
  const [a, b, c] = HABITS.map(h => stock.offer(h));
  for (const habit of ["fork", "elbow", "fork", "shelf", "elbow"] as const) {
    const r = stock.reserve(habit, 1);
    assert.ok(validSeatReservation(r));
    assert.equal(r.graph.id, "plant-1");
    assert.deepEqual({...r.graph, id: "unseated"}, stock.offer(habit));
    assert.notEqual(r.graph.branches, stock.offer(habit).branches);
    assert.equal(validSeatReservation({...r, ordinal: 2}), false);
    assert.equal(validSeatReservation({...r, seed: 3}), false);
  }
  const seat = stock.reserve("elbow", 1);
  stock.follow([seat.graph]);
  const second = stock.reserve("shelf", 2);
  assert.equal(second.graph.specimen?.key, a.specimen?.key);
  assert.strictEqual(stock.offer("fork"), b);
  assert.notEqual(stock.offer("elbow").seed, c.seed);
  stock.follow([]);
  assert.strictEqual(stock.offer("elbow"), c);
  assert.equal(calls, 4);
  assert.equal(validSeatReservation({...seat, graph: createBareBranch("plant-1", seat.seed, base)}), false);
});

test("96 cuts preserve unrelated branches, uncut taper, inactive history and attachment frames", () => {
  const outlines = new Set<string>();
  for (let seed = 8100; seed < 8196; seed++) {
    const g = createBareBranchV2("plant-3", seed, base);
    const bytes = serializePlantGraph(g);
    assert.equal(serializePlantGraph(createBareBranchV2("plant-3", seed, base)), bytes);
    const root = g.branches.get(g.rootBranchId)!;
    assert.deepEqual(pairedRings(g, root), []);
    outlines.add(JSON.stringify(root.points));
    const arm = [...g.branches.values()].find(b => b.parentId === root.id)!;
    const d = arm.activeLength * .54;
    const bent = bendBranch(g, {branchId: arm.id, stationDistance: d,
      target: add(sampleBranch(arm,d).position, vec3(.5,.2,.3))});
    assert.notDeepEqual(bent.branches.get(arm.id)!.points, arm.points);
    const cut = pruneBranch(bent, arm.id, arm.activeLength * .3);
    const restored = deserializePlantGraph(serializePlantGraph(cut));
    assert.equal(serializePlantGraph(restored), serializePlantGraph(cut));
    const shapes = stemShapes(restored), before = stemShapes(g);
    assert.equal(shapes.get(arm.id)!.tip, "cut");
    for (const b of restored.branches.values()) {
      if (b.id !== arm.id && b.active) assert.deepEqual(b, g.branches.get(b.id));
      for (const fraction of [.1, .5, .99]) {
        const at = b.activeLength * fraction;
        assert.equal(shapes.get(b.id)!.radiusAt(at, .37), before.get(b.id)!.radiusAt(at, .37));
        assert.deepEqual(shapes.get(b.id)!.toneAt(at), before.get(b.id)!.toneAt(at));
      }
    }
    const turned = turnCutting(restored, .75);
    const removed = [...restored.branches.values()].filter(b => !b.active);
    assert.ok(removed.length);
    for (const b of removed) assert.deepEqual(turned.branches.get(b.id), b);
    for (const step of [g,bent,cut,restored,turned]) {
      assert.deepEqual(validatePlantGraph(step), []);
      assert.deepEqual(step.specimen, g.specimen);
    }
    assert.equal(serializePlantGraph(g), bytes);
  }
  assert.equal(outlines.size,96);
});

test("specimen and legacy formats cannot be interchanged, stripped or partially read", () => {
  const g = toCanonicalPlantGraph(createBareBranchV2("plant-1", 8102, base));
  for (const corrupt of [{...g,schemaVersion:1},{...g,specimen:undefined},{...g,seed:1},
    {...g,specimen:{...g.specimen,lengths:{}}}, {...g,generatorVersion:"bare-branch-v1"},
    {...g,specimen:{...g.specimen,habit:"fork"}}, {...g,specimen:{...g.specimen,
      lengths:{...g.specimen!.lengths,[g.rootBranchId]:.2}}}]) assert.throws(()=>deserializePlantGraph(corrupt));
});
