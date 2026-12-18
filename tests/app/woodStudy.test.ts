import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TransactionCoordinator } from "../../src/input/index.ts";
import { createDomainAdapters } from "../../src/app/domainAdapters.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { parseSceneGarden, sceneStorageKeys, SceneGardenStore, SceneCommittedStore } from "../../src/app/scenePersistence.ts";
import { DEFAULT_SCENE } from "../../src/app/scene.ts";
import { KENZAN_BASE } from "../../src/app/materialInsertion.ts";
import { WoodStock } from "../../src/core/woodStock.ts";
import { toCanonicalPlantGraph, serializePlantGraph, fromCanonicalPlantGraph } from "../../src/core/index.ts";
import { pairedRings } from "../../src/core/pairedBend.ts";

const camera = canonicalCameraPose("front");
test("the pre-study mixed craft fixture opens unchanged, including both paired roots and the ordinary neck", () => {
  const raw = readFileSync("fixtures/craft-000a4a6-garden.json","utf8").trim();
  const garden = parseSceneGarden(raw);
  assert.equal(JSON.stringify(garden),raw);
  const plants = garden.entries[0].arrangement.plants.map(fromCanonicalPlantGraph);
  assert.deepEqual(plants.map(g => pairedRings(g, g.branches.get(g.rootBranchId)!).length), [0,0,2,2,0,0]);
  assert.ok([...plants[0].branches.values()].some(b=>!b.active));
  assert.equal(plants[0].organs.get("plant-1:organ-leaf-1")!.spin, .25 + Math.PI/6);
});

test("cancelling, invalid drops, Undo and backup import preserve the chosen object and existing Garden", () => {
  const keys = sceneStorageKeys(new URL("https://example.org/?wood=1"),false);
  assert.notEqual(keys.garden, sceneStorageKeys(new URL("https://example.org/?study=white-pine"),false).garden);
  const stock = new WoodStock(KENZAN_BASE);
  const r = stock.reserve("elbow", 1);
  const before = serializePlantGraph(r.graph);
  const map = new Map<string,string>();
  const storage = {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)};
  const settings = () => ({camera,scene:DEFAULT_SCENE});
  const store = new SceneCommittedStore(keys.studio, undefined, settings, storage);
  store.load();
  let writes=0;
  const c = new TransactionCoordinator(createDomainAdapters(), {plants:new Map(),camera,successfulPlantOrdinal:0,
    selectedPlantId:null}, {onAutosave(){writes++}});
  for (const owner of [1,2,3]) {
    assert.ok(c.beginInsert(owner,r,{},{base:KENZAN_BASE,valid:owner!==2}).ok);
    if (owner===1) c.pointerCancel(owner); else c.release(owner);
    assert.equal(c.getDocumentSnapshot().successfulPlantOrdinal,owner===3?1:0);
  }
  assert.equal(writes,1);
  const leader = r.graph.branches.get(r.graph.rootBranchId)!;
  const distance = leader.activeLength * .6;
  c.commandTool("prune");
  c.beginPrune(4,{plantId:r.plantId,branchId:leader.id,acquiredMaterialDistance:distance,context:{}},{distance});
  c.release(4);
  const current=()=>c.getDocumentSnapshot().plants.get(r.plantId)!;
  assert.notEqual(serializePlantGraph(current()),before);
  const graph=toCanonicalPlantGraph(current());
  assert.ok(store.save(2,[graph]));
  assert.deepEqual(new SceneCommittedStore(keys.studio,undefined,settings,storage).load()!.plants,[graph]);
  c.commandUndo();
  assert.equal(serializePlantGraph(current()),before);
  const garden=new SceneGardenStore(keys.garden,undefined,storage,"white-pine");
  garden.load();
  garden.keep({id:"elbow",title:"Window",keptAt:"2026-12-16T22:00:00Z",thumbnail:null,
    arrangement:{...settings(),plants:[graph],successfulPlantOrdinal:1}});
  const copy=new SceneGardenStore("copy",undefined,storage,"white-pine");
  copy.load();
  const raw=garden.exportRaw();
  assert.equal(copy.importBackup(raw),1);
  assert.equal(copy.exportRaw(),raw);
  assert.throws(()=>copy.importBackup(raw.replace('"habit":"elbow"', '"habit":"shelf"')));
  assert.equal(copy.exportRaw(),raw);
});
