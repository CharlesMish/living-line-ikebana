import assert from "node:assert/strict";
import test from "node:test";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { createDomainAdapters } from "../../src/app/domainAdapters.ts";
import { IkebanaApp } from "../../src/app/IkebanaApp.ts";
import { reedStockPath } from "../../src/app/reedStockCard.ts";
import { DEFAULT_SCENE } from "../../src/app/scene.ts";
import { SceneCommittedStore, SceneGardenStore } from "../../src/app/scenePersistence.ts";
import { getMaterialDefinitions, prepareMaterialInsertion, prepareReedStockInsertion, serializePlantGraph,
  successfulSeatIdentity, toCanonicalPlantGraph, validatePlantGraph, type ReedStock } from "../../src/core/index.ts";
import { TransactionCoordinator } from "../../src/input/index.ts";
import { getMaterialAppearance } from "../../src/presentation/materialAppearance.ts";

const base = { x: 0, y: 0.55, z: 0 };
const camera = canonicalCameraPose("front");

test("Reed remains one card; explicit stock has the same seat identity, its own full tip and a reproducible length band", () => {
  assert.deepEqual(getMaterialDefinitions().filter(m => m.materialId.includes("reed")).map(m => m.materialId), ["reed"]);
  const heights = { short: new Set<number>(), tall: new Set<number>() };
  for (let n = 1; n <= 32; n++) {
    const identity = successfulSeatIdentity(n);
    const normal = prepareMaterialInsertion("reed", n, base); assert.ok(normal.ok);
    const mixed = prepareReedStockInsertion("mixed", n, base); assert.ok(mixed.ok);
    assert.equal(serializePlantGraph(normal.graph), serializePlantGraph(mixed.graph));
    for (const stock of ["short","tall"] as const) {
      const p = prepareReedStockInsertion(stock, n, base); assert.ok(p.ok);
      assert.equal(p.plantId, identity.id); assert.equal(p.seed, identity.seed);
      assert.deepEqual(validatePlantGraph(p.graph), []);
      const b = p.graph.branches.get(p.graph.rootBranchId)!;
      const full = b.restLengths.reduce((a,v) => a+v, 0);
      assert.ok(Math.abs(full-b.activeLength)<1e-12);
      heights[stock].add(full);
      assert.ok(stock === "short" ? full >= 2.20 && full <= 3.10 : full >= 5.25 && full <= 6.25);
      assert.equal(getMaterialAppearance(p.graph.generatorVersion), getMaterialAppearance("reed-v1"));
      const path = reedStockPath(stock, n);
      const projected = [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)];
      assert.equal(projected.length, b.points.length);
      for (const [i,pt] of b.points.entries()) {
        assert.ok(Math.abs(Number(projected[i][1])-(15+pt.x*8)) <= .0051);
        assert.ok(Math.abs(Number(projected[i][2])-(59-(pt.y-base.y)*8.7)) <= .0051);
      }
    }
  }
  assert.equal(heights.short.size,32); assert.equal(heights.tall.size,32);
});

test("real app reservation, drag ghost, seated graph, save/reload, and Garden all keep the chosen reed", () => {
  let writes = 0;
  const c = new TransactionCoordinator(createDomainAdapters(), {
    plants: new Map(), camera, selectedPlantId: null, successfulPlantOrdinal: 0,
  }, { onAutosave: () => { writes++; } });
  let stock: ReedStock = "short";
  // All three input paths use the same real preparation method, just before acquisition.
  const prepare = () => IkebanaApp.prototype["prepareMaterialInsertion"].call({
    coordinator: c, ui: { state: { reedStock: stock } },
  } as unknown as IkebanaApp, "reed")!;
  const short = prepare();
  c.beginInsert(1, short, {}, { base, valid: false }); c.release(1);
  assert.equal(writes, 0); assert.equal(c.getDebugState().successfulPlantOrdinal, 0);
  assert.equal(serializePlantGraph(prepare().graph), serializePlantGraph(short.graph));
  c.beginInsert(2, short, {}, { base, valid: true });
  const ghost = c.getPresentationState().active; assert.equal(ghost?.kind, "insert");
  if (ghost?.kind !== "insert") throw new Error("missing ghost");
  const painted = serializePlantGraph(ghost.graph);
  c.release(2);
  const before = serializePlantGraph(c.getDocumentSnapshot().plants.get("plant-1")!);
  assert.equal(before, painted); assert.equal(writes, 1);
  stock = "tall";
  const tall = prepare(); assert.equal(tall.ordinal, 2); assert.equal(tall.plantId, "plant-2");
  assert.equal(serializePlantGraph(c.getDocumentSnapshot().plants.get("plant-1")!), before);
  c.beginInsert(3, tall, {}, { base, valid: true }); c.release(3);
  const plants = [...c.getDocumentSnapshot().plants.values()].map(toCanonicalPlantGraph);
  const mem = new Map<string,string>();
  const storage = {getItem: (k:string)=>mem.get(k)??null, setItem: (k:string,v:string)=>{mem.set(k,v);},removeItem: (k:string)=>{mem.delete(k);}};
  const make = () => new SceneCommittedStore("working",undefined,()=>({camera,scene:DEFAULT_SCENE}),storage);
  const store=make(); store.load(); assert.equal(store.save(3,plants),true); assert.deepEqual(make().load()?.plants,plants);
  const garden = new SceneGardenStore("garden",undefined,storage); garden.load();
  garden.keep({id:"two-lengths",title:"Two lines",keptAt:"2026-11-29T10:00:00Z",thumbnail:null,
    arrangement:{scene:DEFAULT_SCENE,camera,successfulPlantOrdinal:2,plants}});
  const copy = new SceneGardenStore("copy",undefined,storage); copy.load(); copy.importBackup(garden.exportRaw());
  assert.deepEqual(copy.load().entries[0].arrangement.plants,plants);
});
