import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createLobedLeafGeometry, lobedPrimaryTips, LOBED_PALM_Y } from "../../src/presentation/lobedLeafGeometry.ts";
import { naturalizeLeaf } from "../../src/presentation/organNaturalism.ts";
import { cupPalmateLobes, seatedPalmateVeins } from "../../src/presentation/palmateLobeRelief.ts";

test("all five digits turn down beyond a raised mid-length without widening the outline or moving the foot", () => {
  for (const seed of [0, 8278, 9255, 10232]) {
    const blade = createLobedLeafGeometry(seed);
    naturalizeLeaf([blade], seed, "lobed");
    const before = blade.getAttribute("position").clone();
    cupPalmateLobes(blade, seed, 1);
    const after = blade.getAttribute("position");
    for (let i = 0; i < before.count; i++) {
      assert.equal(after.getX(i), before.getX(i));
      assert.equal(after.getY(i), before.getY(i));
      if (before.getX(i) === 0 && before.getY(i) === 0) assert.equal(after.getZ(i), before.getZ(i));
    }
    const heightChange = (x: number, y: number) => {
      for (let i = 0; i < before.count; i++) {
        if (Math.hypot(before.getX(i) - x, before.getY(i) - y) < 1e-6) return after.getZ(i) - before.getZ(i);
      }
      throw new Error("Missing primary vein station");
    };
    for (const tip of lobedPrimaryTips(seed)) {
      const middle = heightChange(tip.x / 2, (tip.y + LOBED_PALM_Y) / 2);
      const edge = heightChange(tip.x, tip.y);
      assert.ok(middle > .015 && edge < -.065 && edge > -.2, "rooted arch and bounded downturn");
    }
    blade.dispose();
  }
});

test("both palmate vein networks follow every crossed facet without emerging through the opposite face", () => {
  const seed = 8278, lamina = createLobedLeafGeometry(seed);
  naturalizeLeaf([lamina], seed, "lobed"); cupPalmateLobes(lamina, seed, 1);
  const { front, reverse } = seatedPalmateVeins(lamina, seed);
  const mesh = new THREE.Mesh(lamina, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld();
  for (const [net, expected] of [[front, .0018], [reverse, -.0024]] as const) {
    const position = net.getAttribute("position"), normal = net.getAttribute("normal"), index = net.index!;
    assert.equal(normal.count, position.count, "every rendered vein vertex has a shading normal");
    assert.ok(index.count / 3 < 950, "fine veins remain bounded at bowl scale");
    const ray = new THREE.Raycaster(undefined, new THREE.Vector3(0, 0, -1));
    for (let i = 0; i < index.count; i += 3) {
      const at = new THREE.Vector3();
      for (let j = 0; j < 3; j++) {
        const v = index.getX(i + j);
        assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(normal, v).length() - 1) < 1e-5);
        at.add(new THREE.Vector3().fromBufferAttribute(position, v));
      }
      at.divideScalar(3);
      ray.ray.origin.set(at.x, at.y, 2);
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit, "ribbon lies inside the blade outline");
      assert.ok(Math.abs(at.z - hit.point.z - expected) < 1e-5, "ribbon follows the faceted surface between vertices");
    }
  }
  front.dispose(); reverse.dispose(); lamina.dispose(); mesh.material.dispose();
});
