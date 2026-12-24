import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sceneStorageKeys } from "../../src/app/scenePersistence.ts";
import { readExperimentConfig } from "../../src/app/config.ts";
import { flowerLabel, freshFlowers, readFlowers, reserveFlower, takeFlower } from "../../src/app/flowerTray.ts";
import { createBlossomSprayV2 } from "../../src/core/blossomSprayV2.ts";
import { createBlossomSprayV3 } from "../../src/core/blossomSprayV3.ts";
import { getMaterialDefinitions } from "../../src/core/materialCatalog.ts";
import { fromCanonicalPlantGraph as read, toCanonicalPlantGraph as write } from "../../src/core/serialization.ts";
import { assertValidPlantGraph, validSeatReservation } from "../../src/core/validation.ts";
import { pruneBranch } from "../../src/core/prune.ts";
import { bendBranch } from "../../src/core/edit.ts";
import { sampleBranch } from "../../src/core/arcLength.ts";
import { stemShapes } from "../../src/presentation/stemShape.ts";
import { WoodStock } from "../../src/core/woodStock.ts";

const base = { x:0, y:0, z:0 };
const json = <T>(x: T): T => JSON.parse(JSON.stringify(x));

test("Saltwater 05 keeps the three original part namespaces, shapes, and hanging detail", () => {
  // SHA-256 of canonical [branches, organs] from the three zero-base references.
  const references = [
    ["Saltwater-4", 1842, "1ae9b8d6a186398dcd82d64c2f4c72fefb3e6f0cc770b1e1d1991364ec041808"],
    ["Saltwater-5", 1879, "b994d94746a87264ba724f0f68e9d02b3d05d2ecd7b8f48e45c0881a86874a52"],
    ["Saltwater-16", 2286, "629d78cc277c2a62ecdfb76e57b5f82a63ad08e2321d987937d0780043c7f84e"],
  ] as const;
  const tray = freshFlowers();
  references.forEach(([key, seed, digest], i) => {
    const offer = tray.slots[i];
    assert.equal(offer.specimen!.key, key);
    assert.equal(offer.seed, seed);
    const original = write(createBlossomSprayV2(key, seed, base));
    assert.deepEqual(offer.branches, original.branches);
    assert.deepEqual(offer.organs, original.organs);
    assert.equal(createHash("sha256").update(JSON.stringify([offer.branches, offer.organs])).digest("hex"), digest);
    const first = reserveFlower(tray, i, 1), later = reserveFlower(tray, i, 18);
    assert.ok(validSeatReservation(first) && validSeatReservation(later));
    assert.deepEqual({ ...first.graph, id: later.plantId }, later.graph);
    assert.equal(offer.id, "unseated");
  });
  assert.equal(getMaterialDefinitions().find(m=>m.materialId==="blossom-spray")!.generator.generatorVersion,"blossom-spray-v2");
});

test("four blooms on individual stalks across seeds, bending and all one-flower cuts", () => {
  for (const seed of [1842,1879,2286,0,0xffffffff,...Array.from({length:60},(_,i)=>30000+i)]) {
    const g = createBlossomSprayV3("plant-4", seed, base);
    assertValidPlantGraph(g);
    assert.equal(g.organs.size, 4);
    const arm = [...g.branches.values()].find(b=>b.kind==="lateral")!;
    const d = arm.activeLength*.52, pt = sampleBranch(arm, d).position;
    const bent = bendBranch(g,{branchId:arm.id,stationDistance:d,target:{...pt,x:pt.x+.21,z:pt.z+.24}});
    assert.notDeepEqual(bent.branches.get(arm.id)!.points,arm.points);
    for (const b of g.branches.values()) if (b.id!==arm.id && b.parentId!==arm.id)
      assert.deepEqual(bent.branches.get(b.id), b);
    const reload = read(json(write(bent)));
    assert.deepEqual(json(write(reload)), json(write(bent)));
    for (const o of reload.organs.values()) {
      const cut = pruneBranch(reload, o.branchId, o.distance*.5);
      const restored = read(json(write(cut)));
      assertValidPlantGraph(restored);
      assert.deepEqual(restored.specimen, reload.specimen);
      assert.equal(stemShapes(restored).get(o.branchId)!.tip, "cut");
      for (const b of reload.branches.values()) if (b.id!==o.branchId)
        assert.deepEqual(restored.branches.get(b.id), b);
      for (const other of reload.organs.values())
        assert.deepEqual(restored.organs.get(other.id), other.id===o.id ? {...other, active:false} : other);
    }
  }
});

test("dealing C preserves A and B, skips occupied seeds in copied bowls and leaves Forms alone", () => {
  const t = freshFlowers(), c = reserveFlower(t,2,1).graph;
  const next = takeFlower(t,c,[c]);
  assert.deepEqual(next.slots.map(g=>flowerLabel(g.seed)), ["A","B","D"]);
  assert.strictEqual(next.slots[0], t.slots[0]);
  assert.strictEqual(next.slots[1], t.slots[1]);
  const d = reserveFlower(next,2,2).graph;
  const copy = freshFlowers([write(c),write(d)]);
  assert.deepEqual(copy.slots.map(g=>g.seed), [1842,1879,30001]);
  const wood = new WoodStock(base);
  const before = wood.offer("reach");
  wood.follow([c,d]);
  assert.strictEqual(wood.offer("reach"),before);
});

test("reject duplicate, malformed, incomplete, or already-cut stock without regenerating it", () => {
  const tray = freshFlowers();
  const [a,b,c] = tray.slots;
  const occupied = write(reserveFlower(tray,0,1).graph);
  assert.throws(()=>readFlowers(tray,[occupied]));
  const cut = write(pruneBranch(read(a),a.organs[0].branchId,.08));
  for (const slots of [[a,a,c],[a,b],[c,b,a],[cut,b,c],[{...a, id:"plant-1"},b,c]]) {
    assert.throws(()=>readFlowers({...tray,slots},[]));
  }
  for (const bad of [
    {...a,specimen:undefined}, {...a,specimen:{...a.specimen,key:"other"}},
    {...a,specimen:{...a.specimen,habit:"four"}},
    {...a,organs:a.organs.slice(1)}, {...a,branches:a.branches.slice(1)},
    {...a,organs:[{...a.organs[0],branchId:a.organs[1].branchId},...a.organs.slice(1)]},
    {...a,organs:[{...a.organs[0],distance:.07},...a.organs.slice(1)]},
  ]) assert.throws(()=>read(bad));
});

test("the flower study never adopts the public working save or Garden", () => {
  for (const root of ["https://cmish.dev/play/living-line", "https://charlesmish.github.io/living-line-ikebana/"]) {
    const study = new URL(root + "?flowers=1");
    const ordinary = sceneStorageKeys(new URL(root + "?greens=1"), false);
    const keys = sceneStorageKeys(study, false);
    assert.equal(readExperimentConfig(study).placeTap, true);
    assert.equal(readExperimentConfig(study).materialStudy, "white-pine");
    assert.notEqual(keys.studio, ordinary.studio);
    assert.notEqual(keys.garden, ordinary.garden);
    assert.equal(keys.legacyStudio, undefined);
    assert.equal(keys.legacyGarden, undefined);
    assert.notEqual(keys.studio, sceneStorageKeys(study, true).studio);
    assert.notEqual(keys.studio, sceneStorageKeys(study, false, "vessel-pair").studio);
  }
});

test("an imported bowl near the end of the seed range still has three distinct offers", () => {
  const tray = { ...freshFlowers(), nextSeed: 0xffffffff };
  const a = reserveFlower(tray, 0, 1).graph;
  const next = takeFlower(tray, a, [a]);
  assert.equal(next.slots[0].seed,0xffffffff);
  const b = reserveFlower(next, 1, 2).graph;
  const after = takeFlower(next, b, [a,b]);
  assert.deepEqual(readFlowers(json(after),[write(a),write(b)]).slots.map(g=>g.seed), [0xffffffff,30000,2286]);
});
