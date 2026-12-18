import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createJapaneseWhitePine } from "../../src/core/japaneseWhitePine.ts";
import { ThreeStudio } from "../../src/presentation/ThreeStudio.ts";
import { createWhitePineTuftGeometry } from "../../src/presentation/whitePineTuftGeometry.ts";

// Sample the actual triangles in orthographic projection. A crossed pair of
// textured planes, flat fan, or sparse spray would lose its body from at least
// one of these directions. Leave breathing room at its irregular outer edge.
function coverage(geometry: THREE.BufferGeometry, direction: THREE.Vector3): [number, number] {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const normal = direction.clone().normalize();
  const u = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9
    ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u);
  const center = new THREE.Vector3(0, 0.33, 0);
  const ray = new THREE.Raycaster();
  let core = 0, edge = 0, inner = 0, outer = 0;
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) {
    const offset = Math.hypot(x * 0.083, y * 0.083);
    if (offset > 0.385) continue;
    ray.set(center.clone().addScaledVector(u, x * 0.083).addScaledVector(v, y * 0.083).addScaledVector(normal, -2), normal);
    const hit = ray.intersectObject(mesh).length > 0 ? 1 : 0;
    if (offset <= 0.14) { core += hit; inner++; }
    if (offset >= 0.24) { edge += hit; outer++; }
  }
  mesh.material.dispose();
  return [core / inner, edge / outer];
}

test("white pine keeps a substantial centre and a broken edge from face, side and tip", () => {
  for (const seed of [0, 8278, 0xffffffff]) {
    const g = createWhitePineTuftGeometry(seed);
    for (const direction of [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)]) {
      const [core, outer] = coverage(g, direction);
      assert.ok(core >= 2 / 3, `seed ${seed}, view ${direction.toArray()}: central coverage ${core}`);
      assert.ok(outer > 0 && outer < 0.85, `seed ${seed}, view ${direction.toArray()}: outer coverage ${outer}`);
    }
    g.dispose();
  }
});

test("each pad is one visible mesh and its own exact pick surface, repeatable in pending and seated views", () => {
  const studio = Object.assign(Object.create(ThreeStudio.prototype), { options: { debugHitTargets: false } });
  const graph = createJapaneseWhitePine("pine", 9255, { x: 0, y: 0.55, z: 0 });
  const shapes = new Set<string>();
  for (const organ of graph.organs.values()) {
    const solid = studio.createOrganVisual(graph, organ, false), ghost = studio.createOrganVisual(graph, organ, true);
    assert.equal(solid.group.children.length, 2, "one foliage mesh and one hidden pick surface");
    const mesh = solid.group.children[0] as THREE.Mesh;
    assert.ok(mesh.geometry.index!.count / 3 < 3200, "a pad uses bounded geometry, regardless of scene or zoom");
    assert.equal(solid.hit.userData.branchId, organ.branchId);
    assert.equal(solid.hit.userData.organId, organ.id);
    assert.equal(mesh.castShadow, true);
    assert.equal(ghost.group.children[0].castShadow, false);
    assert.equal(solid.bodyMaterials.length, 1);
    for (const key of ["position", "normal", "color"]) {
      const geometry = mesh.geometry.getAttribute(key);
      assert.deepEqual(geometry.array, ghost.group.children[0].geometry.getAttribute(key).array);
      assert.ok(geometry.array.every(Number.isFinite));
    }
    const position = mesh.geometry.getAttribute("position").array;
    shapes.add(JSON.stringify(position.slice(-9)));
    assert.notEqual(solid.hit.geometry, mesh.geometry);
    assert.deepEqual(solid.hit.geometry.getAttribute("position").array, position);
    assert.deepEqual(solid.hit.geometry.index.array, mesh.geometry.index!.array);
    for (const viz of [solid, ghost]) for (const obj of viz.group.children) {
      obj.geometry.dispose(); obj.material.dispose();
    }
  }
  assert.equal(shapes.size, 3, "three distinct deterministic brushes, not three copies of one brush");
});
