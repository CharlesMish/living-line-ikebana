import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createSilverSeedV2 } from "../../src/core/silverSeedV2.ts";
import { add, addScaled, vec3 } from "../../src/core/math.ts";
import { sampleMaterialFrame } from "../../src/core/frames.ts";
import { twistOrgan } from "../../src/core/organTwist.ts";
import { bendBranch, deserializePlantGraph, previewPrune, pruneBranch, sampleBranch,
  serializePlantGraph, validatePlantGraph } from "../../src/core/index.ts";
import { silverPaper } from "../../src/presentation/silverPaper.ts";
import { botanicalSeed } from "../../src/presentation/botanicalGeometry.ts";

const base = vec3(0,.55,0);
test("dry sprays keep their crowns, bare stalks and bounds across 600 centred cuttings", () => {
  for (let seed=12900;seed<13500;seed++) {
    const graph = createSilverSeedV2("plant-1",seed,base);
    assert.deepEqual(validatePlantGraph(graph),[]);
    assert.equal(graph.organs.size,[9,6,2][seed%3]);
    assert.equal([...graph.branches.values()].filter(b=>b.kind==="pedicel").length,[9,6,7][seed%3]);
    for (const organ of graph.organs.values()) {
      assert.equal(organ.kind,"seedpod");
      const stem = graph.branches.get(organ.branchId)!;
      assert.equal(stem.kind,"pedicel");
      assert.equal(stem.activeLength,organ.distance);
      const f = sampleMaterialFrame(stem,organ.distance);
      const p = addScaled(f.position,f.tangent,.34*organ.scale);
      const radius = .424*organ.scale;
      assert.ok(p.y+radius<5.9 && Math.abs(p.x)+radius<3.4,"seed "+seed);
    }
  }
});

test("a twisted seed disc survives bending, snipping another stalk and a Garden round trip", () => {
  for (let seed=12900;seed<12936;seed++) {
    const graph = createSilverSeedV2("plant-2",seed,base);
    const bytes = serializePlantGraph(graph);
    assert.equal(serializePlantGraph(createSilverSeedV2("plant-2",seed,base)),bytes);
    const [first,second] = graph.organs.values();
    const twisted = twistOrgan(graph,second.id,Math.PI/12);
    assert.notEqual(twisted.organs.get(second.id)!.spin,second.spin);
    assert.deepEqual(twisted.branches,graph.branches);
    const main = graph.branches.get(graph.rootBranchId)!;
    const station = main.activeLength*.45;
    const bent = bendBranch(twisted,{branchId:main.id,stationDistance:station,
      target:add(sampleBranch(main,station).position,vec3(.35,.1,.22))});
    assert.notDeepEqual(bent.branches.get(main.id)!.points,main.points);
    const at = first.distance*.5;
    assert.deepEqual(previewPrune(bent,first.branchId,at).removedOrganIds,[first.id]);
    const cut = pruneBranch(bent,first.branchId,at);
    const restored = deserializePlantGraph(serializePlantGraph(cut));
    assert.deepEqual(validatePlantGraph(restored),[]);
    assert.equal(serializePlantGraph(restored),serializePlantGraph(cut));
    assert.deepEqual(restored.specimen,graph.specimen);
    assert.equal(restored.organs.size,graph.organs.size);
    assert.equal(restored.organs.get(first.id)!.active,false);
    assert.deepEqual(restored.organs.get(second.id),twisted.organs.get(second.id));
    for (const b of bent.branches.values()) {
      if (b.id!==first.branchId) assert.deepEqual(restored.branches.get(b.id),b);
    }
    assert.equal(serializePlantGraph(graph),bytes);
  }
});

test("silver paper stays joined to its stalk, repeats exactly and picks from both faces", () => {
  for (const seed of [12900,12901,12902]) {
    const g = createSilverSeedV2("plant-1",seed,base);
    for (const o of g.organs.values()) {
      const id = botanicalSeed(o.id,seed);
      const mesh = silverPaper(id), copy = silverPaper(id);
      for (const key of ["body","detail"] as const) {
        for (const attribute of ["position","color","normal","uv"]) {
          assert.deepEqual(mesh[key].getAttribute(attribute).array,copy[key].getAttribute(attribute).array);
        }
        copy[key].dispose();
      }
      const vertices = mesh.body.getAttribute("position");
      const positions = Array.from({length:vertices.count},(_,i)=>new T.Vector3().fromBufferAttribute(vertices,i));
      assert.ok(positions.some(v=>v.length()<1e-6));
      for(const v of positions) assert.ok(v.distanceTo(new T.Vector3(0,.34,0))<.424);
      const combined = mergeGeometries([mesh.body,mesh.detail])!;
      const material = new T.MeshStandardMaterial({side:T.DoubleSide});
      mesh.dress(material);
      assert.equal(material.transparent,false);
      const target = new T.Mesh(combined,material);
      for (const z of [1,-1]) {
        const hits = (x:number,y:number)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,0,-z))
          .intersectObject(target).length;
        assert.ok(hits(.013,.34)>0);
        assert.equal(hits(.25,.01),0);
      }
      mesh.body.dispose(); mesh.detail.dispose(); combined.dispose(); material.dispose();
    }
  }
});
