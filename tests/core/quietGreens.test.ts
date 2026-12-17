import assert from "node:assert/strict";
import test from "node:test";
import { LEAFY_HABITS, FERN_HABITS, SILVER_HABITS } from "../../src/core/specimen.ts";
import { WoodStock } from "../../src/core/woodStock.ts";
import { deserializePlantGraph, toCanonicalPlantGraph, validSeatReservation, vec3 } from "../../src/core/index.ts";
import { sceneStorageKeys } from "../../src/app/scenePersistence.ts";
import { materialName } from "../../src/app/craftCues.ts";
import { stemShapes } from "../../src/presentation/stemShape.ts";

const base = vec3(0,.55,0);
const habits = [...LEAFY_HABITS, ...FERN_HABITS, ...SILVER_HABITS] as const;

test("nine offers survive browsing, cancellation, seating, undo and returning to a mixed bowl", () => {
  const stock = new WoodStock(base);
  const initial = habits.map(h => stock.offer(h));
  const bare = stock.offer("shelf"), berry = stock.offer("four");
  const bowl = habits.map((h,i) => {
    const r = stock.reserve(h,i+1);
    assert.ok(validSeatReservation(r));
    assert.deepEqual({...r.graph,id:"unseated"},initial[i]);
    assert.strictEqual(stock.offer(h),initial[i]);
    return r.graph;
  });
  stock.follow(bowl);
  const next = habits.map(h => stock.offer(h));
  stock.follow([]);
  habits.forEach((h,i) => assert.strictEqual(stock.offer(h),initial[i]));
  const fresh = new WoodStock(base);
  fresh.follow(bowl.map(g=>deserializePlantGraph(toCanonicalPlantGraph(g))));
  habits.forEach((h,i) => {
    assert.equal(next[i].seed,initial[i].seed+3);
    assert.deepEqual(fresh.offer(h),next[i]);
  });
  assert.strictEqual(stock.offer("shelf"),bare);
  assert.strictEqual(stock.offer("four"),berry);
});

test("incomplete history, swapped habits and detached blades are rejected",()=>{
  const stock = new WoodStock(base);
  for (const h of habits) {
    const g = toCanonicalPlantGraph(stock.reserve(h,1).graph);
    const first = g.organs[0];
    for (const broken of [
      {...g,specimen:undefined}, {...g,specimen:{...g.specimen,habit:"four"}},
      {...g,organs:g.organs.slice(1)}, {...g,branches:g.branches.slice(1)},
      {...g,organs:[{...first,distance:first.distance*.8},...g.organs.slice(1)]},
      {...g,organs:[{...first,branchId:g.rootBranchId},...g.organs.slice(1)]},
    ]) assert.throws(()=>deserializePlantGraph(broken));
  }
});

test("Last Light retains five spent stalks, separate from the two disc-bearing stems",()=>{
  const graph = new WoodStock(base).offer("remnant");
  const tips = stemShapes(graph);
  const stalks = [...graph.branches.values()].filter(b=>b.kind==="pedicel");
  const empty = stalks.filter(b=>materialName(b,graph)==="Spent stalk");
  assert.equal(empty.length,5);
  for(const stalk of stalks)
    assert.equal(tips.get(stalk.id)!.tip,empty.includes(stalk) ? "pointed" : "receptacle");
});

test("standalone study storage never overwrites earlier editions",()=>{
  const editions = ["greens","berry","wood","study=white-pine",""].map(q=>
    sceneStorageKeys(new URL("https://example.test/?"+(q.includes("=")?q:q+"=1")),false));
  for (const key of ["studio","garden","telemetry"] as const)
    assert.equal(new Set(editions.map(e=>e[key])).size, editions.length);
});
