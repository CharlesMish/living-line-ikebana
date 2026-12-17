import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { ThreeStudio } from "../../src/presentation/ThreeStudio.ts";
import { WoodStock } from "../../src/core/woodStock.ts";
import { createJapaneseWhitePine } from "../../src/core/japaneseWhitePine.ts";
import { deserializePlantGraph, pruneBranch, serializePlantGraph, vec3, type PlantGraph } from "../../src/core/index.ts";
import type { Mesh, Object3D } from "three";

function fingerprint(group: Object3D) {
  const hashes: string[] = [];
  group.traverseVisible(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material) || !mesh.material.colorWrite) return;
    const hash = createHash("sha256");
    for (const name of ["position","normal","color"]) {
      const array = mesh.geometry.getAttribute(name)?.array;
      if (array) hash.update(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
    }
    hashes.push(hash.digest("hex"));
  });
  assert.ok(hashes.length);
  return hashes.sort();
}

test("reusing one prospective seat for other specimens never leaves the first mesh behind", () => {
  const base = vec3(0,.55,0);
  const stock = new WoodStock(base);
  const studio = new ThreeStudio(null);
  const pine = (seed: number) => createJapaneseWhitePine("plant-1", seed, base);
  const b = stock.reserve("fork",1).graph, c = stock.reserve("elbow",1).graph;
  const clean = (graph: PlantGraph) => {
    const other = new ThreeStudio(null);
    const result = fingerprint(other.upsertGraph(graph));
    other.dispose();
    return result;
  };
  for (const g of [pine(8278),pine(9255),b,c,b]) {
    assert.deepEqual(fingerprint(studio.upsertGraph(g)),clean(g));
    studio.setPendingGraph(g);
    const pending = (studio as any).pendingPlant;
    assert.deepEqual(fingerprint(pending.group),clean(g));
  }
  const cut = pruneBranch(c,c.rootBranchId,c.branches.get(c.rootBranchId)!.activeLength*.64);
  assert.deepEqual(fingerprint(studio.upsertGraph(cut)),clean(deserializePlantGraph(serializePlantGraph(cut))));
  assert.deepEqual(clean(stock.reserve("fork",5).graph),clean(b));
  studio.dispose();
});
