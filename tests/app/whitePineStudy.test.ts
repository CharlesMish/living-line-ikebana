import assert from "node:assert/strict";
import test from "node:test";
import { getMaterialDefinitions, serializePlantGraph, toCanonicalPlantGraph } from "../../src/core/index.ts";
import { WHITE_PINE_ID } from "../../src/core/japaneseWhitePine.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { createDomainAdapters } from "../../src/app/domainAdapters.ts";
import { KENZAN_BASE, prepareMaterialInsertionForApp } from "../../src/app/materialInsertion.ts";
import { DEFAULT_SCENE } from "../../src/app/scene.ts";
import { SceneGardenStore, SceneCommittedStore, sceneStorageKeys } from "../../src/app/scenePersistence.ts";
import { readMaterialStudy } from "../../src/app/whitePineStudy.ts";
import { TransactionCoordinator } from "../../src/input/index.ts";

const normalUrl = new URL("https://example.test/"), studyUrl = new URL("?study=white-pine", normalUrl);
const camera = canonicalCameraPose("front"), settings = () => ({ camera, scene: DEFAULT_SCENE });

test("study access is explicit, even for a separately baked review build", () => {
  assert.equal(readMaterialStudy(normalUrl), undefined);
  assert.equal(readMaterialStudy(studyUrl), "white-pine");
  assert.equal(readMaterialStudy(normalUrl, true), "white-pine");
  assert.equal(readMaterialStudy(new URL("?study=off", normalUrl), true), undefined);
  assert.equal(getMaterialDefinitions().some(m => m.materialId === WHITE_PINE_ID), false);
  assert.equal(prepareMaterialInsertionForApp(WHITE_PINE_ID, 0).ok, false);
  assert.deepEqual(getMaterialDefinitions("white-pine").slice(0, -1), getMaterialDefinitions());
  for (const extra of ["", "&workbench=1", "&combinedPreview=1", "&vesselStudy=1"]) {
    const on = sceneStorageKeys(new URL(studyUrl + extra), extra.includes("workbench"), extra.includes("vessel") ? "small-bed" : undefined);
    const off = sceneStorageKeys(new URL("?" + extra.slice(1), normalUrl), extra.includes("workbench"), extra.includes("vessel") ? "small-bed" : undefined);
    for (const value of Object.values(on)) assert.equal(Object.values(off).includes(value), false);
    assert.equal(on.legacyGarden, undefined); assert.equal(on.legacyStudio, undefined);
  }
});

test("ordinary transactions can seat, cancel, prune, save and Undo study pine; its Garden backup stays isolated", () => {
  const study = readMaterialStudy(studyUrl);
  const prepared = prepareMaterialInsertionForApp(WHITE_PINE_ID, 0, study); assert.ok(prepared.ok);
  const { graph, ordinal, plantId, seed } = prepared, leader = graph.branches.get(graph.rootBranchId)!;
  const bytes = serializePlantGraph(graph);
  const storeValues = new Map<string, string>();
  const storage = { getItem: (key: string) => storeValues.get(key) ?? null, setItem: (key: string, raw: string) => { storeValues.set(key, raw); } };
  const on = sceneStorageKeys(studyUrl, false), off = sceneStorageKeys(normalUrl, false);
  const store = new SceneCommittedStore(on.studio, on.legacyStudio, settings, storage);
  store.load();
  let saves = 0;
  const coordinator = new TransactionCoordinator(createDomainAdapters(), { plants: new Map(), camera,
    selectedPlantId: null, successfulPlantOrdinal: 0 }, { onAutosave() { saves++; } });
  const seat = { base: KENZAN_BASE, valid: true }, reservation = { graph, ordinal, plantId, seed };
  coordinator.beginInsert(1, reservation, {}, seat); coordinator.pointerCancel(1);
  assert.equal(saves, 0); assert.equal(coordinator.getDocumentSnapshot().successfulPlantOrdinal, 0);
  coordinator.beginInsert(2, reservation, {}, seat); coordinator.release(2);
  assert.equal(saves, 1);
  coordinator.commandTool("prune");
  const distance = leader.activeLength * .73, spec = { plantId, branchId: leader.id, acquiredMaterialDistance: distance, context: {} };
  coordinator.beginPrune(3, spec, { distance }); coordinator.pointerCancel(3); assert.equal(saves, 1);
  coordinator.beginPrune(4, spec, { distance }); coordinator.release(4); assert.equal(saves, 2);
  const current = () => coordinator.getDocumentSnapshot().plants.get(plantId)!;
  const cut = toCanonicalPlantGraph(current()); assert.equal(cut.organs.filter(o => o.active).length, 2);
  assert.equal(store.save(2, [cut]), true);
  assert.equal(JSON.stringify(new SceneCommittedStore(on.studio, on.legacyStudio, settings, storage).load()?.plants), JSON.stringify([cut]));
  coordinator.commandUndo(); assert.equal(serializePlantGraph(current()), bytes);
  const garden = new SceneGardenStore(on.garden, on.legacyGarden, storage, study);
  garden.load(); garden.keep({ id: "pine-example", title: "The two lower tufts", keptAt: "2026-11-01T10:00:00Z", thumbnail: null,
    arrangement: { camera, plants: [cut], scene: DEFAULT_SCENE, successfulPlantOrdinal: 1 } });
  const backup = garden.exportRaw();
  const clean = new SceneGardenStore("study-copy", undefined, storage, study);
  clean.load(); assert.equal(clean.importBackup(backup), 1);
  assert.equal(JSON.stringify(clean.load().entries[0].arrangement.plants[0]), JSON.stringify(cut));
  const normal = new SceneGardenStore(off.garden, off.legacyGarden, storage);
  normal.load(); assert.throws(() => normal.importBackup(backup), /Japanese white pine study/);
  assert.equal(storeValues.has(off.garden), false); assert.equal(storeValues.has(off.studio), false);
});
