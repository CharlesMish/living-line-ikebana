import assert from "node:assert/strict";
import test from "node:test";
import { createWorkbenchFixture } from "../../src/app/workbench.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { DEFAULT_SCENE, validateScene, withPhotoAdjustments, withPhotoLighting } from "../../src/app/scene.ts";
import { PHOTO_LIGHTING, PHOTO_LIGHT_DIRECTIONS } from "../../src/presentation/photoLighting.ts";
import { PHOTO_BACKDROPS, PHOTO_PERCHES } from "../../src/presentation/photoStage.ts";
import { VESSEL_COLORS, VESSEL_FINISHES } from "../../src/study/vesselAppearance.ts";
import { SceneCommittedStore, SceneGardenStore, parseSceneStudio, parseSceneGarden, sceneStorageKeys } from "../../src/app/scenePersistence.ts";
import { parseGarden } from "../../src/app/garden.ts";
import { applyPrune, fromCanonicalPlantGraph, previewPrune, toCanonicalPlantGraph } from "../../src/core/index.ts";
const snapshot = createWorkbenchFixture("bare-branch", 8278, 1);
const graph = fromCanonicalPlantGraph(snapshot.plants[0]);
const branch = graph.branches.get("plant-1:answering")!;
const pruned = toCanonicalPlantGraph(applyPrune(graph, previewPrune(graph, branch.id, .08)));
const plants = [pruned];
const scene = { ...DEFAULT_SCENE, layoutId: "vessel-pair", colorId: "celadon", finishId: "stoneware", backdropId: "sage" as const, perchId: "stone" as const, photoFormat: "portrait" as const, stemFibers: true };
const camera = canonicalCameraPose("three-quarter");
const legacyStudio = JSON.stringify({ storageVersion: 1, savedAt: "2026-09-01T12:00:00Z", nextSuccessfulOrdinal: 2, plants });
const entry = { id: "synthetic-pruned", title: "History", keptAt: "2026-09-01T12:00:00Z", thumbnail: null, arrangement: { ...snapshot, plants } };
const legacyGarden = JSON.stringify({ gardenVersion: 1, entries: [entry] });
function memory() {
 const items = new Map<string, string>([["old-studio", legacyStudio], ["old-garden", legacyGarden], ["personal-sentinel", "do-not-touch"]]);
 const writes: string[] = [];
 return { items, writes, getItem(key: string) { return items.get(key) ?? null; }, setItem(key: string, value: string) { writes.push(key); items.set(key, value); } };
}
test("legacy studio reads without write and defaults scene without losing pruned history", () => {
 const storage = memory(), store = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene, camera }), storage);
 assert.deepEqual(store.load()?.plants, plants); assert.deepEqual(store.loaded?.scene, DEFAULT_SCENE);
 assert.equal(store.loaded?.plants[0].branches.length, pruned.branches.length);
 assert.deepEqual(storage.writes, []); assert.equal(storage.items.get("old-studio"), legacyStudio);
 assert.equal(store.save(2, plants), true);
 const restored = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene: DEFAULT_SCENE, camera }), storage).load()!;
 assert.deepEqual(restored.plants, plants); assert.deepEqual(restored.scene, scene); assert.deepEqual(restored.camera, camera);
 assert.equal(storage.items.get("old-studio"), legacyStudio); assert.equal(storage.items.get("personal-sentinel"), "do-not-touch");
});
test("Garden v1 reads unchanged and v2 export/import preserves layout, appearance, stage, camera and inactive records", () => {
 const storage = memory(), store = new SceneGardenStore("new-garden", "old-garden", storage);
 assert.deepEqual(store.load().entries[0].arrangement.scene, DEFAULT_SCENE); assert.deepEqual(storage.writes, []);
 assert.equal(store.exportRaw(), legacyGarden);
 store.keep({ ...entry, id: "new-moment", arrangement: { ...entry.arrangement, camera, scene } });
 const backup = store.exportRaw(), parsed = parseSceneGarden(backup);
 assert.equal(parsed.gardenVersion, 2); assert.deepEqual(parsed.entries[0].arrangement, { ...entry.arrangement, camera, scene });
 assert.deepEqual(parsed.entries[1].arrangement.plants, plants); assert.equal(storage.items.get("old-garden"), legacyGarden);
 assert.throws(() => parseGarden(backup), /version/); // Old reader fails closed; no silent scene loss.
 const target = new SceneGardenStore("destination", undefined, storage); target.load(); assert.equal(target.importBackup(backup), 2);
 assert.deepEqual(parseSceneGarden(target.exportRaw()), parsed);
});
test("invalid and future studio versions preserve both keys and block subsequent saves", () => {
 for (const payload of [{ storageVersion: 3 }, { ...JSON.parse(legacyStudio), nextSuccessfulOrdinal: "2" }, { ...JSON.parse(legacyStudio), plants: [{}] }]) {
  const storage = memory(); const invalid = JSON.stringify(payload); storage.items.set("new-studio", invalid);
  const store = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene, camera }), storage);
  assert.equal(store.load(), null); assert.equal(store.error, true); assert.equal(store.save(2, plants), false);
  assert.equal(storage.items.get("new-studio"), invalid); assert.equal(storage.items.get("old-studio"), legacyStudio);
 }
});
test("Garden rejects unknown layout/scene versions, malformed entries and future versions atomically", () => {
 for (const payload of [{ gardenVersion: 99 }, { gardenVersion: 2, entries: [{ ...entry, arrangement: { ...entry.arrangement, scene: { ...scene, layoutId: "future" } } }] }, { gardenVersion: 2, entries: [{ ...entry, arrangement: { ...entry.arrangement, scene: { ...scene, sceneVersion: 99 } } }] }]) {
  const storage = memory(), store = new SceneGardenStore("new-garden", "old-garden", storage); store.load();
  assert.throws(() => store.importBackup(JSON.stringify(payload))); assert.deepEqual(storage.writes, []);
  storage.items.set("new-garden", JSON.stringify(payload)); assert.throws(() => store.load());
  assert.throws(() => store.keep({ ...entry, arrangement: { ...entry.arrangement, scene } }));
  assert.equal(storage.items.get("old-garden"), legacyGarden);
 }
});
test("failed quota writes preserve disk and cached documents, then retry succeeds", () => {
 const storage = memory(); let fail = true;
 const adapter = { getItem: (k: string) => storage.getItem(k), setItem: (k: string, v: string) => { if (fail) throw new Error("synthetic quota"); storage.setItem(k, v); } };
 const studio = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene, camera }), adapter); studio.load();
 assert.equal(studio.save(2, plants), false); assert.equal(storage.getItem("new-studio"), null);
 const garden = new SceneGardenStore("new-garden", "old-garden", adapter); garden.load();
 assert.throws(() => garden.keep({ ...entry, id: "new-moment", arrangement: { ...entry.arrangement, scene } }), /Previous entries/);
 assert.equal(garden.exportRaw(), legacyGarden); fail = false; assert.equal(studio.save(2, plants), true);
 garden.keep({ ...entry, id: "new-moment", arrangement: { ...entry.arrangement, scene } }); assert.equal(parseSceneGarden(garden.exportRaw()).entries.length, 2);
});
test("old and new tab changes both block stale writes, and conflicting imports write nothing", () => {
 for (const key of ["old-garden", "new-garden"]) {
  const storage = memory(), garden = new SceneGardenStore("new-garden", "old-garden", storage); garden.load();
  storage.items.set(key, JSON.stringify({ gardenVersion: 1, entries: [] }));
  assert.throws(() => garden.keep({ ...entry, id: "new-moment", arrangement: { ...entry.arrangement, scene } }), /another tab/);
  assert.deepEqual(storage.writes, []);
 }
 const storage = memory(), garden = new SceneGardenStore("new-garden", "old-garden", storage); garden.load();
 assert.throws(() => garden.importBackup(JSON.stringify({ gardenVersion: 1, entries: [{ ...entry, title: "Conflict" }] })), /differs/);
 assert.deepEqual(storage.writes, []);
});
test("routing keeps preview, workbench, vessel study and ordinary legacy keys separated", () => {
 const ordinary = sceneStorageKeys(new URL("https://example.test"), false);
 assert.equal(ordinary.legacyStudio, "ikebana-web-alpha:studio-v1"); assert.equal(ordinary.studio, "ikebana-web-alpha:studio-v2");
 const preview = sceneStorageKeys(new URL("https://example.test?combinedPreview=1"), false, "vessel-pair");
 assert.equal(preview.legacyStudio, undefined); assert.ok(preview.studio.startsWith("ikebana-integration-preview:"));
 assert.notEqual(sceneStorageKeys(new URL("https://example.test"), true).studio, ordinary.studio);
 assert.ok(sceneStorageKeys(new URL("https://example.test"), false, "long-bed").studio.includes("long-bed"));
});
test("strict scene validation rejects fallback substitutions and invalid canonical identity", () => {
 for (const patch of [{photoWallShadow:true},{photoWallShadow:false,sceneVersion:2},{photoWallShadow:"true",sceneVersion:2},{photoWallShadow:true,sceneVersion:2,backdropId:"garden"}, { photoLightDirection: "right" }, { photoLightDirection: "future", sceneVersion: 2 }, { photoLighting: "future", sceneVersion: 2 }, { photoLighting: "window" }, { colorId: "future" }, { finishId: "future" }, { backdropId: "future" }, { perchId: "future" }, { photoFormat: "future" }, { stemFibers: 1 }]) assert.throws(() => validateScene({ ...scene, ...patch }));
 assert.throws(() => parseSceneStudio(JSON.stringify({ ...JSON.parse(legacyStudio), nextSuccessfulOrdinal: 1 })), /identity/);
});
test("every registered color, surface, backdrop and perch survives working save and Garden backup without botanical changes", () => {
 const settings = [
  ...VESSEL_COLORS.map(color => ({ ...DEFAULT_SCENE, colorId: color.id })),
  ...VESSEL_FINISHES.map(finish => ({ ...DEFAULT_SCENE, finishId: finish.id })),
  ...PHOTO_BACKDROPS.map(backdrop => ({ ...DEFAULT_SCENE, backdropId: backdrop.id })),
  ...PHOTO_PERCHES.map(perch => ({ ...DEFAULT_SCENE, perchId: perch.id })),
  { ...DEFAULT_SCENE, sceneVersion:2 as const, backdropId:"sage" as const, photoWallShadow:true as const, photoLightDirection:"front" as const },
  ...PHOTO_LIGHTING.flatMap(light => PHOTO_LIGHT_DIRECTIONS.map(dir => withPhotoLighting(DEFAULT_SCENE, light.id, dir.id))),
  { ...DEFAULT_SCENE, colorId: "iron", finishId: "speckled", backdropId: "mist" as const, perchId: "plinth" as const },
 ];
 for (const choice of settings) {
  assert.deepEqual(validateScene(choice), choice);
  const storage = memory(), store = new SceneCommittedStore("working", undefined, () => ({ scene: choice, camera }), storage);
  store.load(); assert.equal(store.save(2, plants), true);
  const restored = new SceneCommittedStore("working", undefined, () => ({ scene: DEFAULT_SCENE, camera }), storage).load()!;
  assert.deepEqual(restored.scene, choice); assert.deepEqual(restored.plants, plants);
  const garden = new SceneGardenStore("garden", undefined, storage); garden.load();
  garden.keep({ ...entry, arrangement: { ...entry.arrangement, camera, scene: choice } });
  const imported = new SceneGardenStore("imported", undefined, storage); imported.load();
  assert.equal(imported.importBackup(garden.exportRaw()), 1);
  const kept = parseSceneGarden(imported.exportRaw()).entries[0].arrangement;
  assert.deepEqual(kept.scene, choice); assert.deepEqual(kept.plants, plants); assert.deepEqual(kept.camera, camera);
  assert.equal(storage.items.get("old-studio"), legacyStudio); assert.equal(storage.items.get("old-garden"), legacyGarden);
 }
});
test("legacy working saves retain the previous count/size allowance instead of inheriting Garden limits", () => {
 const fixture = createWorkbenchFixture("reed", 8278, 1);
 const many = Array.from({length:65}, (_, index) => {
   const plant = structuredClone(fixture.plants[0]); const previous = plant.id, id = `plant-${index+1}`;
   // Canonical record identities are plant-prefixed, so clone with a consistent namespace.
   return JSON.parse(JSON.stringify(plant).replaceAll(previous, id));
 });
 const raw = JSON.stringify({storageVersion:1,savedAt:'2026-09-01T12:00:00Z',nextSuccessfulOrdinal:66,plants:many});
 assert.equal(parseSceneStudio(raw).plants.length,65);
 assert.deepEqual(parseSceneStudio(raw).plants,many);
 const storage = memory();storage.items.set('old-studio',raw);
 const store = new SceneCommittedStore('new-studio','old-studio',()=>({scene,camera}),storage);assert.equal(store.load()?.plants.length,65);
 assert.equal(store.save(66,many),true);assert.equal(parseSceneStudio(storage.getItem('new-studio')!).plants.length,65);
});


test("photo recipes survive working/Garden round-trips while legacy scenes retain no new optional field", () => {
 const photoAdjustments={version:1 as const, exposure:.2,contrast:-.1,warmth:.3,saturation:.4,vignette:.2};
 const choice=withPhotoAdjustments(scene,photoAdjustments);
 assert.equal(choice.sceneVersion,2);assert.throws(()=>validateScene({...scene,photoAdjustments}));
 assert.deepEqual(validateScene(DEFAULT_SCENE),DEFAULT_SCENE);
 const storage=memory(), store=new SceneCommittedStore("working",undefined,()=>({scene:choice,camera}),storage);
 store.load();assert.equal(store.save(2,plants),true);
 assert.deepEqual(parseSceneStudio(storage.getItem("working")!).scene,choice);
 const garden=new SceneGardenStore("photos",undefined,storage);garden.load();
 garden.keep({...entry,arrangement:{...entry.arrangement,camera,scene:choice}});
 const restored=new SceneGardenStore("imported-photos",undefined,storage);restored.load();restored.importBackup(garden.exportRaw());
 assert.deepEqual(parseSceneGarden(restored.exportRaw()).entries[0].arrangement.scene,choice);
 assert.deepEqual(parseSceneGarden(restored.exportRaw()).entries[0].arrangement.plants,plants);
 for(const recipe of [{...photoAdjustments,version:2},{...photoAdjustments,hue:30},{...photoAdjustments,vignette:-1},null]) {
  const raw=JSON.stringify({gardenVersion:2,entries:[{...entry,arrangement:{...entry.arrangement,scene:{...choice,photoAdjustments:recipe}}}]});
  const before=[...storage.items];assert.throws(()=>restored.importBackup(raw));assert.deepEqual([...storage.items],before);
 }
});

test("winter wood reads a prior forms study only in the matching scope and writes its own keys", () => {
  const keys = sceneStorageKeys(new URL("https://example.test?wood=1"),false);
  const storage = memory();
  const prior = "ikebana-wood-study-v1:original:";
  const bowl = JSON.stringify({storageVersion:2, savedAt:entry.keptAt, nextSuccessfulOrdinal:2, plants, scene, camera});
  const book = JSON.stringify({gardenVersion:2, entries:[{...entry,arrangement:{...entry.arrangement, scene, camera}}]});
  storage.items.set(prior+"studio-v2",bowl);
  storage.items.set(prior+"garden-v2",book);
  const studio = new SceneCommittedStore(keys.studio,keys.legacyStudio,()=>({scene,camera}),storage);
  const garden = new SceneGardenStore(keys.garden,keys.legacyGarden,storage);
  assert.deepEqual(studio.load()?.plants,plants);
  assert.equal(garden.load().entries[0].id,entry.id);
  assert.deepEqual(storage.writes,[]);
  studio.clear();
  garden.remove(entry.id);
  assert.deepEqual(studio.load()?.plants,[]);
  assert.deepEqual(garden.load().entries,[]);
  assert.equal(storage.getItem(prior+"studio-v2"),bowl);
  assert.equal(storage.getItem(prior+"garden-v2"),book);
  assert.notEqual(sceneStorageKeys(new URL("https://example.test?wood=1"),true).legacyStudio,keys.legacyStudio);
  assert.notEqual(sceneStorageKeys(new URL("https://example.test?wood=1"),false,"long-bed").legacyGarden,keys.legacyGarden);
});

test("public Quiet Greens reads each predecessor without overwriting it or reviving cleared work", () => {
  for (const [href, prefix, version] of [
    ["https://cmish.dev/play/living-line", "ikebana-white-pine-study-v1:original:", 2],
    ["https://charlesmish.github.io/living-line-ikebana/", "ikebana-web-alpha:", 2],
    ["https://charlesmish.github.io/living-line-ikebana/", "ikebana-web-alpha:", 1],
  ] as const) {
    const url = new URL(href + "?greens=1");
    const keys = sceneStorageKeys(url, false);
    const storage = memory();
    const bowl = version === 1 ? legacyStudio : JSON.stringify({storageVersion:2, savedAt:entry.keptAt, nextSuccessfulOrdinal:2, plants, scene, camera});
    const book = version === 1 ? legacyGarden : JSON.stringify({gardenVersion:2, entries:[{...entry,arrangement:{...entry.arrangement, scene, camera}}]});
    storage.items.set(prefix+"studio-v"+version,bowl);
    storage.items.set(prefix+"garden-v"+version,book);
    const studio = new SceneCommittedStore(keys.studio,keys.legacyStudio,()=>({scene,camera}),storage);
    const garden = new SceneGardenStore(keys.garden,keys.legacyGarden,storage);
    assert.deepEqual(studio.load()?.plants,plants);
    assert.equal(garden.load().entries[0].id,entry.id);
    assert.equal(garden.exportRaw(),book);
    assert.deepEqual(storage.writes,[]);
    studio.clear();
    garden.remove(entry.id);
    assert.deepEqual(studio.load()?.plants,[]);
    assert.deepEqual(garden.load().entries,[]);
    assert.equal(storage.getItem(prefix+"studio-v"+version),bowl);
    assert.equal(storage.getItem(prefix+"garden-v"+version),book);
    assert.equal(sceneStorageKeys(url,true).legacyStudio,undefined);
    assert.equal(sceneStorageKeys(url,false,"long-bed").legacyGarden,undefined);
  }
});

test("a newer unreadable Pages bowl blocks fallback and concurrent upgrades fail closed", () => {
  const keys = sceneStorageKeys(new URL("https://charlesmish.github.io/living-line-ikebana/?greens=1"),false);
  const storage = memory();
  storage.items.set("ikebana-web-alpha:studio-v1",legacyStudio);
  const studio = new SceneCommittedStore(keys.studio,keys.legacyStudio,()=>({scene,camera}),storage);
  assert.deepEqual(studio.load()?.plants,plants);
  storage.items.set("ikebana-web-alpha:studio-v2","broken");
  assert.equal(studio.save(2,plants),false);
  assert.equal(studio.load(),null);
  assert.equal(studio.error,true);
  assert.equal(studio.save(2,plants),false);
  assert.deepEqual(storage.writes,[]);
});

test("Pages drag-only edits stop affecting a Quiet Greens bowl after its first save", () => {
  const keys = sceneStorageKeys(new URL("https://charlesmish.github.io/living-line-ikebana/?greens=1"), false);
  const drag = sceneStorageKeys(new URL("https://charlesmish.github.io/living-line-ikebana/drag.html"), false);
  const storage = memory();
  const studio = new SceneCommittedStore(keys.studio, keys.legacyStudio, () => ({ scene, camera }), storage);
  const earlier = new SceneCommittedStore(drag.studio, drag.legacyStudio, () => ({ scene, camera }), storage);
  assert.equal(studio.load(), null);
  assert.equal(earlier.load(), null);
  assert.equal(studio.save(2, plants), true);
  assert.equal(earlier.save(2, plants), true);
  const oldBytes = storage.getItem(drag.studio);
  assert.equal(studio.save(2, []), true);
  assert.equal(storage.getItem(drag.studio), oldBytes);
  assert.deepEqual(studio.load()?.plants, []);
  earlier.clear();
  assert.equal(studio.save(2, plants), true);
  assert.deepEqual(studio.load()?.plants, plants);
});

test("before first save, a newly created predecessor or primary blocks a stale tab", () => {
  for (const changed of ["old-studio", "new-studio"]) {
    const storage = memory();
    storage.items.delete("old-studio");
    const studio = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene, camera }), storage);
    assert.equal(studio.load(), null);
    storage.items.set(changed, legacyStudio);
    assert.equal(studio.save(1, []), false);
    assert.deepEqual(storage.writes, []);
    assert.equal(storage.getItem(changed), legacyStudio);
  }
});

test("current bowl replacement or deletion still blocks a stale write", () => {
  for (const change of ["replace", "delete"]) {
    const storage = memory();
    const studio = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene, camera }), storage);
    studio.load();
    assert.equal(studio.save(2, plants), true);
    if (change === "replace") storage.items.set("new-studio", legacyStudio);
    else storage.items.delete("new-studio");
    assert.equal(studio.save(2, []), false);
    assert.equal(storage.getItem("new-studio"), change === "replace" ? legacyStudio : null);
    assert.deepEqual(storage.writes, ["new-studio"]);
  }
});

test("Garden switches independently, even when emptied, and protects newer Garden edits", () => {
  const storage = memory();
  const garden = new SceneGardenStore("new-garden", "old-garden", storage);
  const studio = new SceneCommittedStore("new-studio", "old-studio", () => ({ scene, camera }), storage);
  studio.load();
  garden.load();
  garden.remove(entry.id);
  const empty = garden.exportRaw();
  const other = new SceneGardenStore("new-garden", "old-garden", storage);
  assert.deepEqual(other.load().entries, []);
  storage.items.set("old-garden", JSON.stringify({ gardenVersion: 1, entries: [] }));
  storage.items.delete("old-studio");
  assert.equal(studio.save(1, []), false);
  other.keep({ ...entry, id: "kept-after-clear" });
  const saved = other.exportRaw();
  assert.notEqual(saved, empty);
  assert.throws(() => garden.keep(entry), /another tab/);
  assert.equal(garden.exportRaw(), saved);
  assert.deepEqual(garden.load().entries.map(e => e.id), ["kept-after-clear"]);
});
