import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import {createPhotoShadowWall,shadowWallPlaneZ} from "../../src/presentation/photoShadowWall.ts";

test("the fixed wall sits behind the actual casters and support; hidden handles cannot push it away", () => {
  const root = new THREE.Group(), branch = new THREE.Mesh(new THREE.BoxGeometry(1,2,1));
  root.add(branch); root.position.z = -1; branch.position.z = -3; branch.castShadow = true;
  const proxy=branch.clone(); proxy.position.z=-60; proxy.visible=false; root.add(proxy);
  const before = branch.position.clone();
  const z = shadowWallPlaneZ(-2.6, root);
  assert.ok(z < -4.5 && z > -5); assert.deepEqual(branch.position, before);
  branch.castShadow=false; assert.equal(shadowWallPlaneZ(-2.6,root),-2.6-.13);
  const material = createPhotoShadowWall(0xcbd3c8);
  assert.equal(material.castShadow, false); assert.equal(material.receiveShadow, true);
  assert.equal(material.material.side, THREE.FrontSide);
  material.geometry.dispose(); material.material.dispose(); branch.geometry.dispose();
});
