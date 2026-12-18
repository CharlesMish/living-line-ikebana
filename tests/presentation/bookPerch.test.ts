import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createPhotoPerch } from "../../src/presentation/photoStage.ts";
import { disposePhotoPerch } from "../../src/presentation/perchSurfaces.ts";
import { VESSEL_PROFILES } from "../../src/study/vesselProfiles.ts";
import { DEFAULT_VESSEL_APPEARANCE, resolveVesselPresentation } from "../../src/study/vesselAppearance.ts";

test("the closed books carry the actual ceramic footprints, including both bowls, on a level cover", () => {
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  for (const profile of VESSEL_PROFILES) {
    const supports = resolveVesselPresentation(profile, DEFAULT_VESSEL_APPEARANCE).vessels;
    const { group, floorY } = createPhotoPerch("books",supports);
    group.updateMatrixWorld(true);
    const top = group.getObjectByName("upper-top-cover")!;
    for (const {footprintXZ:b,contactY} of supports) {
      const x=(b.minX+b.maxX)/2, z=(b.minZ+b.maxZ)/2;
      for(let i=0; i<=24; i++) {
        const t=i*Math.PI/12;
        ray.set(new THREE.Vector3(x+Math.cos(t)*(b.maxX-b.minX)/2,contactY+1,z+Math.sin(t)*(b.maxZ-b.minZ)/2),down);
        const hit = ray.intersectObject(top)[0];
        assert.ok(hit && Math.abs(hit.point.y-contactY)<1e-6, profile.id+" remains on the board");
      }
    }
    const lower = new THREE.Box3().setFromObject(group.getObjectByName("book-lower")!, true);
    const upper = new THREE.Box3().setFromObject(group.getObjectByName("book-upper")!, true);
    assert.ok(Math.abs(floorY-lower.min.y)<1e-6 && Math.abs(lower.max.y-upper.min.y)<1e-6);
    disposePhotoPerch(group);
  }
});
