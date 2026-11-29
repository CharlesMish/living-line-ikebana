import assert from "node:assert/strict";
import test from "node:test";
import { IkebanaApp } from "../../src/app/IkebanaApp.ts";
import { canonicalCameraPose } from "../../src/app/camera.ts";
import { DEFAULT_SCENE } from "../../src/app/scene.ts";
import { createReed } from "../../src/core/reed.ts";
import { sampleBranch, toCanonicalPlantGraph } from "../../src/core/index.ts";

// Drive the real app/coordinator seam without WebGL. Saving and acquisition
// recording are sentinels so a practice path cannot silently write the draft.
function setup() {
  const writes: unknown[] = [];
  const state = { posture: "arrange", tool: "shape", view: "front", cameraMode: "move", trayEnabled: true, selectedMaterialId: "bare-branch" };
  const app = Object.assign(Object.create(IkebanaApp.prototype), {
    reedPractice: null, workingSession: null, scene: DEFAULT_SCENE, config: {},
    bendVariant: "touch", bendStationsMode: "excluded", bendStationPreference: "upper",
    selectedBranchId: "plant-4:culm", cameraIsFree: false, gesture: null,
    autosaveWrites: [], workingSavePending: false, lastSaveSucceeded: true, photoDraftContext: 19,
    ui: { state, setState: (patch: object) => Object.assign(state, patch), setStatus() {} },
    reedLessonUI: { open() {}, show() {}, close() {} },
    metrics: { resetAttempt() {}, recordAcquisition() { throw Error("practice acquisition reached working telemetry"); } },
    syncPresentation() {}, measureStage() {}, store: { save(...args: unknown[]) { writes.push(args); return true; } },
  });
  const reed = createReed("plant-4", 42, { x: .18, y: .55, z: -.25 });
  app.replaceCoordinator(new Map([[reed.id, reed]]), 8);
  app.coordinator.commandSelection(reed.id);
  return { app, writes };
}
function reedDocument(coordinator: any) {
  const d = coordinator.getDocumentSnapshot();
  return { ...d, plants: [...d.plants.values()].map(toCanonicalPlantGraph) };
}
function grab(coordinator: any, kind: "aim" | "bend", owner: number, dx: number) {
  const d = coordinator.getDocumentSnapshot();
  const graph = d.plants.get(d.selectedPlantId), branch = graph.branches.get(graph.rootBranchId);
  const distance = branch.activeLength * (kind === "aim" ? .77 : .45);
  const grip = sampleBranch(branch, distance).position;
  const spec = { plantId: graph.id, branchId: branch.id, context: {}, grabbedMaterialDistance: distance,
    beadStationDistance: distance, touchMaterialDistance: distance };
  assert.equal(coordinator[kind === "aim" ? "beginAim" : "beginBend"](owner, spec, { target: { ...grip, x: grip.x + dx } }).ok, true);
}

test("practice uses real shape and camera transactions without changing the bowl, Undo, autosave or telemetry", () => {
  const { app, writes } = setup();
  const working = app.coordinator;
  const original = reedDocument(working).plants;
  grab(working, "aim", 1, -.72);
  working.release(1);
  working.commandView("above", canonicalCameraPose("above"));
  working.commandPosture("step-back"); working.commandTool("prune");
  app.ui.setState({ posture: "step-back", tool: "prune", view: "above" });
  const before = reedDocument(working), count = writes.length, audit = app.autosaveWrites.length;
  app.startReedPractice();
  const practice = app.coordinator, first = reedDocument(practice);
  assert.notEqual(practice, working);
  assert.equal(first.plants.length, 1); assert.equal(first.plants[0].generatorVersion, "reed-v1");
  assert.equal(practice.getDebugState().bendVariant, "bead");
  assert.equal(app.trackAcquisition({ result: "miss" }), null);
  grab(practice, "aim", 4, -.9); practice.release(4);
  const leaned = reedDocument(practice).plants;
  assert.notDeepEqual(leaned, first.plants);
  app.setReedPrompt("bend"); grab(practice, "bend", 5, .8); practice.release(5);
  assert.notDeepEqual(reedDocument(practice).plants, leaned);
  app.setReedPrompt("look");
  assert.equal(practice.getDebugState().posture, "step-back");
  const camera = canonicalCameraPose("three-quarter");
  practice.beginCamera(6, {}, { pose: camera }); practice.release(6);
  assert.deepEqual(reedDocument(practice).camera, camera);
  app.leaveReedPractice();
  assert.equal(app.coordinator, working); assert.deepEqual(reedDocument(working), before);
  assert.equal(app.bendVariant, "touch"); assert.equal(app.bendStationPreference, "upper");
  assert.equal(app.ui.state.cameraMode, "move"); assert.equal(app.ui.state.posture, "step-back");
  assert.equal(app.ui.state.selectedMaterialId, "bare-branch"); assert.equal(app.photoDraftContext, 19);
  assert.equal(writes.length, count); assert.equal(app.autosaveWrites.length, audit);
  assert.equal(working.commandUndo().ok, true); assert.deepEqual(reedDocument(working).plants, original);
});

test("switching a prompt or leaving during a grab cancels it; a new visit starts with the original reed", () => {
  const { app, writes } = setup(), working = app.coordinator;
  grab(working, "aim", 1, .8);
  app.startReedPractice();
  assert.equal(working.release(1).ok, false);
  const first = reedDocument(app.coordinator), practice = app.coordinator;
  grab(practice, "bend", 2, .8);
  app.setReedPrompt("look"); assert.equal(practice.release(2).ok, false);
  assert.deepEqual(reedDocument(practice).plants, first.plants);
  app.setReedPrompt("lean");
  grab(practice, "aim", 3, .9); practice.release(3);
  grab(practice, "aim", 4, -.5);
  app.leaveReedPractice(); assert.equal(practice.release(4).ok, false);
  app.startReedPractice(); assert.deepEqual(reedDocument(app.coordinator), first);
  assert.equal(writes.length, 0);
});
