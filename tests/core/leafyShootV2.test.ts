import assert from "node:assert/strict";
import test from "node:test";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createLeafyShootV2 } from "../../src/core/leafyShootV2.ts";
import { LEAFY_HABITS } from "../../src/core/specimen.ts";
import { add, bendBranch, deserializePlantGraph, pruneBranch, sampleBranch, serializePlantGraph,
  validatePlantGraph, vec3 } from "../../src/core/index.ts";
import { botanicalSeed } from "../../src/presentation/botanicalGeometry.ts";
import { leafyBlade } from "../../src/presentation/leafyBlade.ts";

const base = vec3(0,.55,0);

test("Leafy shoot habits retain individual petioles and all pruning history", () => {
  const outlines = new Set<string>();
  for (let seed = 10500; seed < 10596; seed++) {
    const graph = createLeafyShootV2("plant-1", seed, base);
    const bytes = serializePlantGraph(graph);
    assert.equal(serializePlantGraph(createLeafyShootV2("plant-1", seed, base)), bytes);
    assert.equal(graph.specimen!.habit, LEAFY_HABITS[seed % 3]);
    assert.equal(graph.organs.size, [7,10,4][seed % 3]);
    assert.equal(new Set([...graph.organs.values()].map(o => o.branchId)).size, graph.organs.size);
    const stem = graph.branches.get(graph.rootBranchId)!;
    outlines.add(JSON.stringify(stem.points));
    const d = stem.activeLength * .55;
    const bent = bendBranch(graph, {branchId:stem.id, stationDistance:d,
      target:add(sampleBranch(stem,d).position, vec3(.51,.27,-.13))});
    assert.notDeepEqual(bent.branches.get(stem.id)!.points, stem.points);
    assert.deepEqual(bent.organs, graph.organs);
    const leaf = [...bent.organs.values()][1];
    const cut = pruneBranch(bent, leaf.branchId, .065);
    const back = deserializePlantGraph(serializePlantGraph(cut));
    assert.equal(serializePlantGraph(cut), serializePlantGraph(back));
    assert.deepEqual([...back.organs.values()].filter(o => !o.active).map(o => o.id), [leaf.id]);
    for (const b of bent.branches.values()) {
      if (b.id !== leaf.branchId) assert.deepEqual(back.branches.get(b.id), b);
    }
    const short = deserializePlantGraph(serializePlantGraph(pruneBranch(back, stem.id, .67)));
    assert.equal([...short.organs.values()].filter(o => o.active).length, 0);
    for (const step of [graph,bent,cut,back,short]) {
      assert.deepEqual(validatePlantGraph(step), []);
      assert.deepEqual(step.specimen, graph.specimen);
      assert.equal(step.organs.size, graph.organs.size);
    }
    assert.equal(serializePlantGraph(graph), bytes);
  }
  assert.equal(outlines.size, 96);
});

test("Leaf surfaces survive thinning and are pickable on both faces with clean air outside", () => {
  for (const seed of [10500,10501,10502]) {
    const g = createLeafyShootV2("plant-1",seed,base);
    const [first,...others] = [...g.organs.values()];
    const back = deserializePlantGraph(serializePlantGraph(pruneBranch(g,first.branchId,.06)));
    for (const o of others) {
      const after = back.organs.get(o.id)!;
      const a = leafyBlade(botanicalSeed(o.id,g.seed),o.scale);
      const b = leafyBlade(botanicalSeed(after.id,back.seed),after.scale);
      for (const part of ["body","detail"] as const) {
        for (const attr of ["position","color","normal"]) {
          const data = a[part].getAttribute(attr).array;
          assert.ok(data.every(Number.isFinite));
          assert.deepEqual(data,b[part].getAttribute(attr).array);
        }
      }
      const mesh = new Mesh(mergeGeometries([a.body,a.detail])!,new MeshBasicMaterial({side:DoubleSide}));
      const hit = (x: number, z: number) => new Raycaster(new Vector3(x,.47,z),
        new Vector3(0,0,-z)).intersectObject(mesh).length > 0;
      for (const z of [1,-1]) {
        assert.ok(hit(0,z));
        assert.ok(!hit(.5,z));
      }
      mesh.geometry.dispose(); mesh.material.dispose();
      for (const blade of [a,b]) { blade.body.dispose(); blade.detail.dispose(); }
    }
  }
});
