import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { prepareMaterialInsertion } from "../../src/core/materialCatalog.ts";
import { createIndigoFloretGeometry, createVioletFloretGeometry } from "../../src/presentation/violetBloomGeometry.ts";
import { createBerryGeometry } from "../../src/presentation/botanicalGeometry.ts";
import { studioFixture } from "./studioFixture.ts";

const seeds = [8278, 9255, 10232];

test("violet petals keep a continuous mid-saucer without piercing one another; the rim opens", () => {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  try {
    for (const seed of seeds) {
      const geometry = createVioletFloretGeometry(seed);
      try {
        const mesh = new THREE.Mesh(geometry, material);
        const ray = new THREE.Raycaster();
        const coverage = (r: number) => {
          let hits = 0;
          for (let i = 0; i < 180; i++) {
            const a = (i + .27) * Math.PI * 2 / 180;
            ray.set(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 1), new THREE.Vector3(0, 0, -1));
            const layers = ray.intersectObject(mesh);
            assert.ok(layers.length <= 2, "ray crosses at most one petal's front and reverse");
            if (layers.length) hits++;
          }
          return hits / 180;
        };
        for (const r of [.08, .13, .157]) assert.equal(coverage(r), 1, "no air slots between petals inside the saucer");
        const rim = coverage(.25);
        assert.ok(rim > .52 && rim < .86, "near the rim, shoulders part and gaps are visible");
      } finally { geometry.dispose(); }
    }
  } finally { material.dispose(); }
});

test("the loose stamens on sprig and woody blossoms terminate on the real filaments", () => {
  for (const id of ["blossom-spray", "flowering-branch"]) {
    const prepared = prepareMaterialInsertion(id, 1, { x: 0, y: .55, z: 0 });
    assert.ok(prepared.ok);
    const graph = prepared.graph, { visual, dispose } = studioFixture(graph);
    try {
      const flower = [...graph.organs.values()].find(o => o.kind === "bloom")!;
      const group = visual.organs.get(flower.id)!.group as THREE.Group;
      const anthers = group.children.find(x => x instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
      const filaments = group.children.find(x => x instanceof THREE.Mesh && x.geometry.name === "living-line/blossom-filaments") as THREE.Mesh;
      const p = filaments.geometry.getAttribute("position");
      const tip = new THREE.Vector3(), sample = new THREE.Vector3(), matrix = new THREE.Matrix4();
      const heights = [];
      for (let i = 0; i < anthers.count; i++) {
        anthers.getMatrixAt(i, matrix); tip.setFromMatrixPosition(matrix); heights.push(tip.z);
        let nearest = Infinity;
        for (let j = 0; j < p.count; j++) nearest = Math.min(nearest, sample.fromBufferAttribute(p, j).distanceTo(tip));
        assert.ok(nearest < .0021, "a real filament ends inside the anther");
      }
      assert.ok(Math.max(...heights) - Math.min(...heights) > .012, "not a row of equal beads");
    } finally { dispose(); }
  }
});

test("squashed berry has no lighting discontinuity at its duplicate texture seam", () => {
  for (const seed of seeds) {
    const berry = createBerryGeometry(seed), normals = berry.getAttribute("normal");
    try {
      const rowLength = (berry as THREE.SphereGeometry).parameters.widthSegments + 1;
      for (let n = 0; n < normals.count; n += rowLength) {
        const a = new THREE.Vector3().fromBufferAttribute(normals, n);
        const b = new THREE.Vector3().fromBufferAttribute(normals, n + rowLength - 1);
        assert.ok(a.distanceTo(b) < 1e-6);
      }
    } finally { berry.dispose(); }
  }
});

test("the indigo mouth looks into its colored throat, ahead of the green collar", () => {
  const material = new THREE.MeshBasicMaterial({ side: THREE.FrontSide });
  const g = createIndigoFloretGeometry(8278);
  try {
    const corolla = new THREE.Mesh(g, material);
    for (const x of [0, .014, -.018]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 1, .004), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(corolla)[0];
      assert.ok(hit && hit.point.y > .063 && hit.point.y < .085, "tube ends at the folded throat, above the collar");
    }
  } finally { material.dispose(); g.dispose(); }
});
