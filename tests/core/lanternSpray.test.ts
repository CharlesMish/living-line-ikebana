import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import {
  add,
  aimBranch,
  applyPrune,
  bendBranch,
  createLanternSpray,
  createLanternSprayV2,
  deserializePlantGraph,
  organPosition,
  prepareMaterialInsertion,
  previewPrune,
  sampleBranch,
  serializePlantGraph,
  validatePlantGraph,
} from "../../src/core/index.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { cutCue, materialName } from "../../src/app/craftCues.ts";
import { DEFAULT_SCENE, withBotanicalTones } from "../../src/app/scene.ts";
import { SceneCommittedStore, SceneGardenStore } from "../../src/app/scenePersistence.ts";
import type { PlantGraph } from "../../src/core/types.ts";

const BASE = { x: 0, y: 0.55, z: 0 };
const SEEDS = [8278, 9255, 10232];
const activeLanterns = (graph: PlantGraph) =>
  [...graph.organs.values()].filter((organ) => organ.active && organ.kind === "bloom");

test("lantern-spray is deterministic across seeds, valid, additive, and suspends five lanterns on drooping pedicels", () => {
  for (const seed of SEEDS) {
    const graph = createLanternSpray("plant-1", seed, BASE);
    const serialized = serializePlantGraph(graph);
    assert.equal(serializePlantGraph(createLanternSpray("plant-1", seed, BASE)), serialized);
    assert.equal(serializePlantGraph(deserializePlantGraph(serialized)), serialized);
    assert.deepEqual(validatePlantGraph(graph), []);
    assert.equal(graph.generatorVersion, "lantern-spray-v1");
    assert.equal(graph.branches.size, 9);
    assert.equal(graph.organs.size, 7);

    const lanterns = activeLanterns(graph);
    assert.equal(lanterns.length, 5);
    for (const lantern of lanterns) {
      const stalk = graph.branches.get(lantern.branchId)!;
      assert.equal(stalk.kind, "pedicel");
      assert.ok(stalk.activeLength >= 0.34);
      assert.equal(lantern.distance, stalk.activeLength);
      assert.equal(materialName(stalk, graph), "Flower stem");
      const tipSample = sampleBranch(stalk, stalk.activeLength);
      assert.ok(tipSample.tangent.y < -0.7, "lantern pedicel droops downward so the bell hangs");
    }
  }

  const prepared = prepareMaterialInsertion("lantern-spray", 1, BASE);
  assert.equal(prepared.ok, true);
  if (prepared.ok) {
    assert.equal(prepared.graph.generatorVersion, "lantern-spray-v2");
    assert.deepEqual(validatePlantGraph(prepared.graph), []);
  }
});

test("legacy lantern stock stays byte-identical and new bends visibly shoulder into five hanging bells", () => {
  const legacy = ["1eb24126f19d063015962a2946162278d28926a23e8b9ed2717c8d37e33f89e3",
    "467a5269dbe1018d508a161978ca1853f106b7da807554bbc6fd5d6e78812844", "334640915f59bbd9e89ccc164b0fa143e075402ee39bf6b30e5cfc2cddc3e1de"];
  for (const [i, seed] of SEEDS.entries()) {
    const old = createLanternSpray("plant-1", seed, BASE), graph = createLanternSprayV2("plant-1", seed, BASE);
    assert.equal(createHash("sha256").update(serializePlantGraph(old)).digest("hex"), legacy[i]);
    assert.equal(serializePlantGraph(graph), serializePlantGraph(createLanternSprayV2("plant-1", seed, BASE)));
    assert.deepEqual(graph.branches.get(graph.rootBranchId), old.branches.get(old.rootBranchId));
    const arch = graph.branches.get("plant-1:arch")!;
    const crownAboveTip = Math.max(...arch.points.map(p => p.y)) - arch.points.at(-1)!.y;
    assert.ok(crownAboveTip > .18 && crownAboveTip < .34, "clear but shallow loaded arch");
    assert.equal(activeLanterns(graph).length, 5);
    for (const lantern of activeLanterns(graph)) {
      const stalk = graph.branches.get(lantern.branchId)!;
      assert.ok(sampleBranch(stalk, 0).tangent.y > -.72, "stalk takes off outward at the node");
      assert.ok(sampleBranch(stalk, stalk.activeLength).tangent.y < -.95, "upright bell hangs at the tip");
      assert.equal(lantern.spin, old.organs.get(lantern.id)!.spin);
      assert.equal(lantern.scale, old.organs.get(lantern.id)!.scale);
    }
  }
});

for (const make of [createLanternSpray, createLanternSprayV2]) {
  test(`${make.name}: pruning individual lantern stalks or the distal arch retains proximal lanterns, and both stem and arch shape cleanly`, () => {
  for (const seed of SEEDS) {
    const graph = make("plant-1", seed, BASE);
    const before = serializePlantGraph(graph);
    const stem = graph.branches.get("plant-1:stem")!;
    const arch = graph.branches.get("plant-1:arch")!;

    // Cut the distal arch between lantern-4 (0.48) and lantern-5 (0.95)
    const archPlan = previewPrune(graph, arch.id, arch.activeLength * 0.72);
    const archCut = applyPrune(graph, archPlan);
    assert.equal(activeLanterns(archCut).length, 4);
    assert.match(cutCue(graph, archPlan, true).detail, /1 flower/);

    // Cut an individual hanging lantern stalk
    const secondStalk = graph.branches.get("plant-1:lantern-stalk-2")!;
    const stalkPlan = previewPrune(graph, secondStalk.id, secondStalk.activeLength * 0.45);
    const stalkCut = applyPrune(graph, stalkPlan);
    assert.equal(activeLanterns(stalkCut).length, 4);
    assert.equal(stalkCut.organs.get("plant-1:lantern-2")!.active, false);

    // Aim and bend both stem and arch while preserving stock rest lengths
    const stemMid = stem.activeLength * 0.54;
    const stemBent = bendBranch(graph, {
      branchId: stem.id,
      stationDistance: stemMid,
      target: add(sampleBranch(stem, stemMid).position, { x: -0.42, y: 0.12, z: 0.18 }),
    });
    const archAimPoint = sampleBranch(arch, arch.activeLength * 0.8).position;
    const archAimed = aimBranch(
      stemBent,
      arch.id,
      archAimPoint,
      add(archAimPoint, { x: -0.35, y: -0.15, z: 0.1 }),
    );

    for (const branch of graph.branches.values()) {
      assert.deepEqual(archAimed.branches.get(branch.id)!.restLengths, branch.restLengths);
    }
    for (const candidate of [archCut, stalkCut, stemBent, archAimed]) {
      assert.deepEqual(validatePlantGraph(candidate), []);
      const roundTrip = serializePlantGraph(deserializePlantGraph(serializePlantGraph(candidate)));
      assert.equal(roundTrip, serializePlantGraph(candidate));
    }
    assert.notDeepEqual(
      organPosition(archAimed, "plant-1:lantern-5"),
      organPosition(graph, "plant-1:lantern-5"),
    );
    assert.equal(serializePlantGraph(graph), before);
  }
});

test(`${make.name}: graphs and tones round-trip through working scene, Garden backup, and working copy`, () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
  const graph = make("plant-1", 8278, BASE);
  const stalk = graph.branches.get("plant-1:lantern-stalk-3")!;
  const pruned = applyPrune(graph, previewPrune(graph, stalk.id, stalk.activeLength * 0.4));
  const plants = [JSON.parse(serializePlantGraph(pruned))];
  const scene = withBotanicalTones(DEFAULT_SCENE, { "lantern-spray": "persimmon" });
  const camera = canonicalCameraPose("front");

  const working = new SceneCommittedStore("working", undefined, () => ({ scene, camera }), storage);
  working.load();
  assert.ok(working.save(2, plants));
  assert.deepEqual(working.load()?.plants, plants);

  const garden = new SceneGardenStore("garden", undefined, storage);
  garden.load();
  garden.keep({
    id: "lantern-moment",
    title: "Lanterns Across the Ford",
    thumbnail: null,
    keptAt: "2026-11-10T00:00:00Z",
    arrangement: { successfulPlantOrdinal: 1, plants, camera, scene },
  });

  const imported = new SceneGardenStore("imported", undefined, storage);
  imported.load();
  assert.equal(imported.importBackup(garden.exportRaw()), 1);
  const entry = imported.load().entries[0]!;
  assert.deepEqual(entry.arrangement.plants, plants);
  assert.deepEqual(entry.arrangement.scene, scene);
});
}
