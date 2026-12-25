import assert from "node:assert/strict";
import test from "node:test";
import type { Group, Mesh } from "three";
import { applyAimRotation } from "../../src/core/edit.ts";
import { createJapaneseWhitePine } from "../../src/core/japaneseWhitePine.ts";
import { quaternionFromAxisAngle, vec3 } from "../../src/core/math.ts";
import { previewPrune, pruneBranch } from "../../src/core/prune.ts";
import { deserializePlantGraph, serializePlantGraph } from "../../src/core/serialization.ts";
import { ThreeStudio } from "../../src/presentation/ThreeStudio.ts";

const pine = () => createJapaneseWhitePine("plant-1", 8278, vec3(0, .55, 0));
const wood = (group: Group, id: string) => group.children.find(o =>
  o.userData.branchId === id && (o as Mesh).geometry?.hasAttribute("barkFrame")) as Mesh;
const skin = (m: Mesh) => ["position","normal","color","barkFrame","pineJoin"].map(name =>
  Array.from(m.geometry.getAttribute(name)?.array ?? []));

test("both pine shoots blend locally into permanent wood without moving the leader or hit targets", () => {
  const g = pine(), stored = serializePlantGraph(g);
  const studio = new ThreeStudio(null);
  const group = studio.upsertGraph(g);
  const trunk = wood(group, g.rootBranchId);
  assert.equal(trunk.geometry.hasAttribute("pineJoin"), false);
  const leader = skin(trunk);
  for (const name of ["low","rear"]) {
    const id = g.id + ":" + name, branch = g.branches.get(id)!;
    const m = wood(group, id), a = m.geometry.getAttribute("pineJoin");
    const frame = m.geometry.getAttribute("barkFrame");
    const normal = m.geometry.getAttribute("normal");
    assert.ok(a.count > branch.points.length * 10);
    assert.equal(a.count, normal.count);
    let transitioned = false;
    for (let i=0; i<a.count; i++) {
      const w = a.getW(i);
      assert.ok(w >= 0 && w <= 1);
      if (frame.getZ(i) >= 5 * branch.radius || frame.getW(i) !== 0) assert.equal(w,0);
      if (w > .05 && w < .95) transitioned = true;
      assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-6);
    }
    assert.ok(transitioned);
    const hit = group.children.find(o => o.userData.branchId === id &&
      (o as Mesh).isMesh && !(o as Mesh).geometry.hasAttribute("barkFrame")) as Mesh;
    assert.equal(hit.geometry.getAttribute("position").count, branch.points.length*7);
  }
  const rear = skin(wood(group, g.id+":rear"));
  const low = g.id+":low";
  const turned = applyAimRotation(g,low,quaternionFromAxisAngle(vec3(0,0,1),.35));
  studio.upsertGraph(turned);
  assert.deepEqual(skin(trunk),leader);
  assert.deepEqual(skin(wood(group, g.id+":rear")),rear);
  assert.equal(serializePlantGraph(g),stored);
  studio.dispose();
});

test("a cut within the collar keeps the same grain in preview, at the cut and after reload", () => {
  const g = pine(), id = g.id+":low";
  const studio = new ThreeStudio(null);
  const group = studio.upsertGraph(g);
  const whole = skin(wood(group,id));
  for (const distance of [.071,.119,.31]) {
    studio.setCutPreview({plantId:g.id,plan:previewPrune(g,id,distance)});
    const kept = skin(wood(group,id));
    const discarded = group.children.find(o => o.visible && !o.userData.branchId &&
      (o as Mesh).geometry?.hasAttribute("pineJoin")) as Mesh;
    assert.equal(discarded.geometry.getAttribute("barkFrame").getZ(0),Math.fround(distance));
    studio.setCutPreview(null);
    assert.deepEqual(skin(wood(group,id)),whole);
    const trimmed = pruneBranch(g,id,distance);
    const loaded = deserializePlantGraph(serializePlantGraph(trimmed));
    const reopened = new ThreeStudio(null);
    assert.deepEqual(skin(wood(reopened.upsertGraph(loaded),id)),kept);
    reopened.dispose();
  }
  studio.dispose();
});
