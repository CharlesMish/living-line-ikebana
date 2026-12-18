import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { IkebanaApp } from "../../src/app/IkebanaApp.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { createDomainAdapters } from "../../src/app/domainAdapters.ts";
import { TransactionCoordinator } from "../../src/input/TransactionCoordinator.ts";
import { deserializePlantGraph, serializePlantGraph } from "../../src/core/serialization.ts";
import { twistOrgan } from "../../src/core/organTwist.ts";
import { createSilverSeed } from "../../src/core/silverSeed.ts";
import { createVioletSprig } from "../../src/core/violetSprig.ts";
import { createLobedLeaf } from "../../src/core/lobedLeaf.ts";
import { applyPrune, previewPrune } from "../../src/core/prune.ts";
import { sampleMaterialFrame } from "../../src/core/frames.ts";
import { studioFixture } from "../presentation/studioFixture.ts";

const seat = { x: .1, y: .55, z: -.2 }, angle = Math.PI / 12;
for (const [name, create, kind] of [
  ["silver disc", createSilverSeed, "seedpod"], ["violet", createVioletSprig, "bloom"], ["lobed leaf", createLobedLeaf, "leaf"],
] as const) {
  test(`independent ${name}: 15° about supporting tangent moves visible face and persists without moving attachment or siblings`, () => {
    const stock = create("plant-1", 8278, seat);
    const part = [...stock.organs.values()].find(o => o.kind === kind)!;
    const original = serializePlantGraph(stock), changed = twistOrgan(stock, part.id, angle);
    assert.deepEqual(stock.branches, changed.branches);
    const target = changed.organs.get(part.id)!;
    assert.deepEqual(target, { ...part, spin: part.spin + angle });
    for (const [id, sibling] of stock.organs) if (id !== part.id) assert.deepEqual(changed.organs.get(id), sibling);
    assert.equal(serializePlantGraph(stock), original, "snapshot not mutated");
    const loaded = deserializePlantGraph(serializePlantGraph(changed));
    assert.equal(loaded.organs.get(part.id)!.spin, target.spin);
    const h = studioFixture(stock), v = h.visual.organs.get(part.id)!, q = v.group.quaternion.clone();
    const pivot = v.group.position.clone(), tangent = new THREE.Vector3().copy(sampleMaterialFrame(stock.branches.get(part.branchId)!, part.distance).tangent);
    try {
      h.studio.setGraphs([loaded]);
      const expected = new THREE.Quaternion().setFromAxisAngle(tangent, angle).multiply(q);
      assert.ok(expected.angleTo(v.group.quaternion) < 1e-6);
      assert.ok(q.angleTo(v.group.quaternion) > .25);
      assert.ok(pivot.distanceTo(v.group.position) < 1e-9);
    } finally { h.dispose(); }
    const inactive = applyPrune(stock, previewPrune(stock, part.branchId, 0));
    assert.equal(inactive.organs.get(part.id)?.active, false);
    assert.equal(twistOrgan(inactive, part.id, angle), inactive);
  });
}

test("a tap selects exactly one disc, a second tap preserves the previous Undo, and a declined twist cannot consume it", () => {
  const stock = createSilverSeed("plant-1", 8278, seat), before = serializePlantGraph(stock);
  const h = studioFixture(stock);
  let canSave = true;
  const prewrites: string[] = [], notifications: string[] = [];
  const c = new TransactionCoordinator(createDomainAdapters(), {
    plants: [[stock.id, stock]], selectedPlantId: stock.id, camera: canonicalCameraPose("front"), successfulPlantOrdinal: 7,
  }, {
    beforeRecoveryCommit(event) { prewrites.push(event.operation); return canSave; },
    onAutosave(event) { notifications.push(event.operation); },
  });
  const graph = () => c.getDocumentSnapshot().plants.get(stock.id)!;
  const app: any = Object.assign(Object.create(IkebanaApp.prototype), {
    coordinator: c, studio: h.studio, canvas: {}, workingSession: null, config: {}, metrics: { resetAttempt() {} },
    canonicalHash: () => before, capturePointer() {}, releaseGesturePointers() {}, recordHit() {},
    cancelPlaceReadiness() {}, syncPresentation() { h.studio.setGraphs([graph()]); }, ui: { setStatus() {} },
  });
  const tap = (id: string, finish = true) => {
    const world = h.visual.organs.get(id)!.group.position, p = h.studio.projectPoint(world);
    let hit;
    for (let dy = -12; dy <= 12 && !hit; dy += 2) for (let dx = -12; dx <= 12 && !hit; dx += 2) {
      const x = p.clientX + dx, y = p.clientY + dy, candidate = h.studio.collectHitCandidates(x, y)[0];
      if (candidate?.organId === id && candidate.aimPoint) hit = { candidate, x, y };
    }
    assert.ok(hit, 'production ray should hit named disc ' + id);
    const event = { pointerId: 5, clientX: hit.x, clientY: hit.y, preventDefault() {} };
    app.beginAim(event, hit.candidate);
    assert.equal(c.getDebugState().active?.kind, "aim");
    if (!finish) { c.pointerCancel(5); app.gesture = null; return; }
    app.handlePointerUp(event);
    assert.equal(app.facingPart(graph())?.id, id);
  };
  const [a,b] = [...stock.organs.keys()];
  try {
    tap(a!); assert.equal(c.canUndo(), false, "only selecting a disc creates no botanical checkpoint");
    app.twistWorkingPart("right");
    const afterFirst = serializePlantGraph(graph());
    assert.equal(graph().organs.get(a!)!.spin, stock.organs.get(a!)!.spin + angle);
    tap(b!);
    assert.equal(serializePlantGraph(graph()), afterFirst);
    canSave = false;
    app.twistWorkingPart("left");
    assert.equal(serializePlantGraph(graph()), afterFirst);
    canSave = true;
    assert.ok(c.commandUndo().ok); assert.equal(serializePlantGraph(graph()), before);
    app.twistWorkingPart("left");
    assert.equal(graph().organs.get(b!)!.spin, stock.organs.get(b!)!.spin - angle);
    assert.equal(graph().organs.get(a!)!.spin, stock.organs.get(a!)!.spin);
    tap(a!, false);
    // An interrupted press on A must not switch the pending edit from B to A.
    assert.notEqual(app.facingPart(graph())?.id, a!);
    assert.deepEqual(prewrites, ["twist", "twist", "undo", "twist"]);
    assert.deepEqual(notifications, ["aim", "twist", "aim", "undo", "twist"]);
    assert.equal(c.getDebugState().successfulPlantOrdinal, 7);
    c.commandPosture("step-back");
    assert.equal(c.commandTwistSelected(g => twistOrgan(g, b!, angle)).ok, false);
    c.commandPosture("arrange"); c.commandTool("prune");
    assert.equal(c.commandTwistSelected(g => twistOrgan(g, b!, angle)).ok, false);
    c.commandRemoveSelected(); assert.equal(app.facingPart(undefined), null);
  } finally { h.dispose(); }
});
