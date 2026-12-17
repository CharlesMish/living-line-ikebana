import test from "node:test";
import assert from "node:assert/strict";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { add, bendBranch, deserializePlantGraph, pruneBranch, sampleBranch,
  serializePlantGraph, validatePlantGraph, vec3 } from "../../src/core/index.ts";
import { createFernFrondV3 } from "../../src/core/fernFrondV3.ts";
import { fernFeather } from "../../src/presentation/fernFeather.ts";

const base = vec3(0,.55,0);

test("fern plume, waterfall and fiddlehead retain distinct silhouettes and one prunable stalk per pinna",()=>{
  for (let seed=11700;seed<11820;seed++){
    const graph=createFernFrondV3("plant-2",seed,base);
    const root=graph.branches.get(graph.rootBranchId)!;
    const end=root.points.at(-1)!;
    assert.deepEqual(validatePlantGraph(graph),[]);
    assert.equal(graph.organs.size,[17,16,11][seed%3]);
    assert.equal(graph.branches.size,graph.organs.size+1);
    assert.equal(new Set([...graph.organs.values()].map(o=>o.branchId)).size,graph.organs.size);
    for (const o of graph.organs.values()){
      const stalk=graph.branches.get(o.branchId)!;
      assert.equal(stalk.kind,"petiole");
      assert.equal(stalk.parentId,root.id);
      assert.equal(o.distance,stalk.activeLength);
      assert.ok(stalk.activeLength>.07);
    }
    if (seed%3===0) assert.ok(end.y>4.5);
    else if (seed%3===1) {
      assert.ok(Math.abs(end.x)>2.45);
      assert.ok(end.y<2);
    } else {
      // More than one revolution completes the crown. The inward
      // turn survives loading, including the fine segments at the eye.
      const tip=root.points.slice(-64);
      let turns=0;
      for(let i=1;i<tip.length-1;i++) {
        const a=tip[i-1],b=tip[i],c=tip[i+1];
        const previous=Math.atan2(b.y-a.y,b.x-a.x);
        const next=Math.atan2(c.y-b.y,c.x-b.x);
        turns+=Math.atan2(Math.sin(next-previous),Math.cos(next-previous));
      }
      assert.ok(Math.abs(turns)>Math.PI*2);
    }
    const bytes=serializePlantGraph(graph);
    assert.equal(serializePlantGraph(createFernFrondV3("plant-2",seed,base)),bytes);
    assert.equal(serializePlantGraph(deserializePlantGraph(bytes)),bytes);
  }
});

test("a bent fern can lose one feather or the crown without reposing the surviving pinnae",()=>{
  for(let seed=11700;seed<11724;seed++){
    const graph=createFernFrondV3("plant-1",seed,base);
    const root=graph.branches.get(graph.rootBranchId)!;
    const stationDistance=root.activeLength*.38;
    const bent=bendBranch(graph,{branchId:root.id,stationDistance,
      target:add(sampleBranch(root,stationDistance).position,vec3(.64,.21,.15))});
    assert.notDeepEqual(bent.branches.get(root.id)!.points,root.points);
    const single=[...bent.organs.values()][1];
    const thinned=pruneBranch(bent,single.branchId,.048);
    assert.equal(thinned.organs.get(single.id)!.active,false);
    assert.equal([...thinned.organs.values()].filter(o=>!o.active).length,1);
    const cut=pruneBranch(thinned,root.id,root.activeLength*.44);
    assert.ok([...cut.organs.values()].some(o=>o.active));
    assert.ok([...cut.branches.values()].some(b=>!b.active));
    for(const edited of [thinned,cut]){
      const restored=deserializePlantGraph(serializePlantGraph(edited));
      assert.deepEqual(validatePlantGraph(restored),[]);
      assert.deepEqual(restored.specimen,graph.specimen);
      assert.equal(restored.organs.size,bent.organs.size);
      for(const o of restored.organs.values()){
        if(!o.active)continue;
        assert.deepEqual(o,bent.organs.get(o.id));
        assert.deepEqual(restored.branches.get(o.branchId),bent.branches.get(o.branchId));
      }
    }
  }
});

test("pinnules and veins can be picked as one deterministic divided surface",()=>{
  const a=fernFeather(18), b=fernFeather(18), c=fernFeather(24);
  const merged=mergeGeometries([a.body,a.detail]);
  assert.ok(merged);
  assert.equal(merged.index!.count,a.body.index!.count+a.detail.index!.count);
  for(const part of ["body","detail"] as const){
    for(const attribute of ["position","color","normal","uv"]){
      const values=a[part].getAttribute(attribute).array;
      assert.ok(values.every(Number.isFinite));
      assert.deepEqual(values,b[part].getAttribute(attribute).array);
    }
    assert.notDeepEqual(a[part].getAttribute("position").array,c[part].getAttribute("position").array);
    for(const pinna of [a,b,c])pinna[part].dispose();
  }
  merged.dispose();
});
