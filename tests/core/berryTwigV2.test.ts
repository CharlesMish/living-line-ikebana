import assert from "node:assert/strict";
import test from "node:test";
import { createBerryTwigV2, FRUIT_OFFSET, FRUIT_RADIUS } from "../../src/core/berryTwigV2.ts";
import { WoodStock } from "../../src/core/woodStock.ts";
import { BERRY_HABITS } from "../../src/core/specimen.ts";
import { add, scale, distance, vec3 } from "../../src/core/math.ts";
import { bendBranch, deserializePlantGraph, pruneBranch, sampleBranch, serializePlantGraph,
  toCanonicalPlantGraph, validatePlantGraph, validSeatReservation } from "../../src/core/index.ts";
import { stemShapes } from "../../src/presentation/stemShape.ts";
import { pairedRings } from "../../src/core/pairedBend.ts";
import { berryFruit } from "../../src/presentation/berryFruit.ts";
import { botanicalSeed } from "../../src/presentation/botanicalGeometry.ts";

const base = vec3(0,.55,0);
test("Berry twig offers are reserved once and advance independently of Bare branch and each other", () => {
  let calls = 0;
  const stock = new WoodStock(base, undefined, (...args) => { calls++; return createBerryTwigV2(...args); });
  const wood = stock.offer("fork");
  const [four, ladder, rain] = BERRY_HABITS.map(h => stock.offer(h));
  const reservation = stock.reserve("four",1);
  assert.ok(validSeatReservation(reservation));
  assert.deepEqual({...reservation.graph,id:"unseated"},four);
  assert.equal(calls,3);
  stock.follow([reservation.graph]);
  assert.equal(stock.offer("four").seed,9303);
  assert.strictEqual(stock.offer("ladder"),ladder);
  assert.strictEqual(stock.offer("rain"),rain);
  assert.strictEqual(stock.offer("fork"),wood);
  stock.follow([]);
  assert.strictEqual(stock.offer("four"),four);
  assert.equal(calls,4);
});

test("600 fresh fruiting twigs have complete, distinct, separated fruit on individual stalks", () => {
  for(let seed=9300;seed<9900;seed++) {
    const graph=createBerryTwigV2("plant-1",seed,base);
    assert.deepEqual(validatePlantGraph(graph),[]);
    const fruit=[...graph.organs.values()];
    assert.equal(new Set(fruit.map(o=>o.branchId)).size,fruit.length);
    if(seed%3===0) assert.equal(fruit.length,4);
    const berries=fruit.map(o=>{
      const stem=graph.branches.get(o.branchId)!;
      assert.equal(stem.kind,"pedicel");
      assert.equal(stem.activeLength,o.distance);
      const f=sampleBranch(stem,o.distance);
      return {center:add(f.position,scale(f.tangent,FRUIT_OFFSET*o.scale)),r:FRUIT_RADIUS*o.scale*1.05};
    });
    berries.forEach((a,i)=>{
      for(const b of berries.slice(i+1)) assert.ok(distance(a.center,b.center)>a.r+b.r,"seed "+seed);
    });
  }
});

test("bending, thinning to one and reloading preserve the other stalks and their fruit", () => {
  for(let seed=9300;seed<9336;seed++) {
    const graph=createBerryTwigV2("plant-2",seed,base);
    const bytes=serializePlantGraph(graph);
    assert.equal(serializePlantGraph(createBerryTwigV2("plant-2",seed,base)),bytes);
    const root=graph.branches.get(graph.rootBranchId)!;
    assert.deepEqual(pairedRings(graph,root),[]);
    const d=root.activeLength*.43;
    const bent=bendBranch(graph,{branchId:root.id,stationDistance:d,
      target:add(sampleBranch(root,d).position,vec3(.46,.38,-.12))});
    assert.notDeepEqual(bent.branches.get(root.id)!.points,root.points);
    assert.deepEqual(bent.organs,graph.organs);
    let cut=bent;
    const fruit=[...graph.organs.values()], last=fruit.pop()!;
    for(const o of fruit) cut=pruneBranch(cut,o.branchId,.05);
    const restored=deserializePlantGraph(serializePlantGraph(cut));
    assert.equal(serializePlantGraph(restored),serializePlantGraph(cut));
    assert.deepEqual(validatePlantGraph(restored),[]);
    assert.deepEqual(restored.specimen,graph.specimen);
    assert.equal(restored.organs.size,graph.organs.size);
    assert.deepEqual([...restored.organs.values()].filter(o=>o.active),[last]);
    const before=stemShapes(bent), after=stemShapes(restored);
    for(const b of bent.branches.values()){
      if(fruit.some(o=>o.branchId===b.id)) assert.equal(after.get(b.id)!.tip,"cut");
      else assert.deepEqual(restored.branches.get(b.id),b);
      const at=restored.branches.get(b.id)!.activeLength*.83;
      assert.equal(before.get(b.id)!.radiusAt(at,.7),after.get(b.id)!.radiusAt(at,.7));
    }
    const mesh=berryFruit(botanicalSeed(last.id,seed),FRUIT_RADIUS);
    const saved=berryFruit(botanicalSeed(restored.organs.get(last.id)!.id,restored.seed),FRUIT_RADIUS);
    for(const part of ["skin","tissue"] as const){
      for(const attribute of ["position","color","normal"])
        assert.deepEqual(mesh[part].getAttribute(attribute).array,saved[part].getAttribute(attribute).array);
      mesh[part].dispose();saved[part].dispose();
    }
    const bare=pruneBranch(cut,root.id,.66);
    const back=deserializePlantGraph(serializePlantGraph(bare));
    assert.equal([...back.organs.values()].filter(o=>o.active).length,0);
    assert.equal(back.organs.size,graph.organs.size);
    assert.equal(serializePlantGraph(graph),bytes);
  }
});

test("incomplete fruit records and foreign specimen data cannot be loaded", () => {
  const g=toCanonicalPlantGraph(createBerryTwigV2("plant-1",9300,base));
  for(const bad of [{...g,generatorVersion:"berry-twig-v1"},{...g,organs:g.organs.slice(1)},
    {...g,specimen:{...g.specimen,habit:"fork"}},{...g,organs:[g.organs[0],...g.organs.slice(0,3)]},
    {...g,organs:g.organs.map(o=>({...o,distance:o.distance*.9}))}])
    assert.throws(()=>deserializePlantGraph(bad));
});
