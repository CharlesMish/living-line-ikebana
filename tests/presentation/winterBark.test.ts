import { getGeneratorDefinition } from "../../src/core/materialCatalog.ts";
import { WOOD_SIDES, oldCut } from "../../src/presentation/woodGrowth.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { ThreeStudio } from "../../src/presentation/ThreeStudio.ts";
import { WoodStock } from "../../src/core/woodStock.ts";
import { HABITS } from "../../src/core/specimen.ts";
import { add, bendBranch, sampleBranch, previewPrune, deserializePlantGraph, pruneBranch, serializePlantGraph, vec3 } from "../../src/core/index.ts";
import type { Mesh } from "three";

for (const habit of HABITS) test(habit + " preserves bark stations across bend, preview, prune and reload", () => {
  const graph = new WoodStock(vec3(0,.55,0)).reserve(habit,1).graph;
  const studio = new ThreeStudio(null);
  const group = studio.upsertGraph(graph);
  const leader = graph.branches.get(graph.rootBranchId)!;
  const frames = () => {
    const result = new Map<string,number[]>();
    group.traverseVisible(o => {
      const m = o as Mesh;
      if (!m.isMesh || !m.geometry.getAttribute("barkFrame")) return;
      result.set(m.userData.branchId, Array.from(m.geometry.getAttribute("barkFrame").array));
    });
    return result;
  };
  const initial = frames();
  assert.equal(initial.size,graph.branches.size);
  const stationDistance = leader.activeLength*.47;
  const bent = bendBranch(graph, {branchId:leader.id,stationDistance,
    target:add(sampleBranch(leader,stationDistance).position,vec3(.7,.15,-.4))});
  assert.notDeepEqual(bent.branches.get(leader.id)!.points,leader.points);
  studio.upsertGraph(bent);
  assert.deepEqual(frames(),initial);
  const distance = leader.activeLength*.67;
  studio.setCutPreview({plantId:graph.id,plan:previewPrune(bent,leader.id,distance)});
  const pieces:number[][] = [];
  group.traverseVisible(o => {
    const m = o as Mesh;
    if (m.isMesh && (m.userData.branchId===leader.id || !m.userData.branchId) && m.geometry.getAttribute("barkFrame"))
      pieces.push(Array.from(m.geometry.getAttribute("barkFrame").array));
  });
  assert.equal(pieces.length,2);
  const [kept,removed] = pieces.sort((a,b)=>a[2]-b[2]);
  assert.equal(removed[2],Math.fround(distance));
  const caps = 2*(WOOD_SIDES+1)*4;
  assert.equal(kept.at(-caps-2),removed[2]);
  assert.equal(kept.at(-1),1);
  const unaffected = kept.length-caps-WOOD_SIDES*4;
  assert.deepEqual(kept.slice(0,unaffected),initial.get(leader.id)!.slice(0,unaffected));
  studio.setCutPreview(null);
  assert.deepEqual(frames(),initial);
  const cut = pruneBranch(bent,leader.id,distance);
  studio.upsertGraph(cut);
  const after = frames();
  assert.deepEqual(after.get(leader.id),kept);
  for(const [id,frame] of after) if(id!==leader.id) assert.deepEqual(frame,initial.get(id));
  studio.dispose();
  const restored = new ThreeStudio(null);
  const read = restored.upsertGraph(deserializePlantGraph(serializePlantGraph(cut)));
  const saved = new Map<string,number[]>();
  read.traverseVisible(o => {
    const m = o as Mesh;
    if (m.isMesh && m.geometry.getAttribute("barkFrame"))
      saved.set(m.userData.branchId,Array.from(m.geometry.getAttribute("barkFrame").array));
  });
  assert.deepEqual(after,saved);
  restored.dispose();
});

test("an old scar belongs to the stock and does not follow the cut", () => {
  const stock = new WoodStock(vec3(0,.55,0));
  const branch = (g: ReturnType<WoodStock["offer"]>) => g.branches.get(g.rootBranchId)!;
  const shelf = stock.reserve("shelf",1).graph;
  const scar = oldCut(shelf,branch(shelf));
  assert.ok(scar);
  for (const habit of ["elbow","fork"] as const) {
    const graph = stock.offer(habit);
    assert.equal(oldCut(graph,branch(graph)),undefined);
  }
  const later = stock.reserve("shelf",9).graph;
  assert.deepEqual(oldCut(later,branch(later)),scar);
  const pruned = pruneBranch(shelf, shelf.rootBranchId, scar.at+.15);
  const restored = deserializePlantGraph(serializePlantGraph(pruned));
  assert.deepEqual(oldCut(restored,branch(restored)),scar);
  assert.ok([...restored.branches.values()].some(b=>!b.active));
  const studio = new ThreeStudio(null);
  function leaderMesh(graph: typeof shelf) {
    const group = studio.upsertGraph(graph);
    const mesh = group.children.find(o=>o.userData.branchId===graph.rootBranchId &&
      (o as Mesh).geometry?.hasAttribute("barkFrame")) as Mesh;
    return {
      points:Array.from(mesh.geometry.getAttribute("position").array),
      normals:Array.from(mesh.geometry.getAttribute("normal").array),
      frames:Array.from(mesh.geometry.getAttribute("barkFrame").array),
    };
  }
  const uncut = leaderMesh(shelf);
  const cut = leaderMesh(restored);
  const count = cut.points.length - (2*(WOOD_SIDES+1)+WOOD_SIDES)*3;
  assert.deepEqual(cut.points.slice(0,count),uncut.points.slice(0,count));
  assert.deepEqual(cut.normals.slice(0,count),uncut.normals.slice(0,count));
  const short = leaderMesh(pruneBranch(restored, shelf.rootBranchId, scar.at-.19));
  for (let i=2;i<short.frames.length;i+=4) assert.ok(short.frames[i] < scar.at-scar.halfLength);
  studio.dispose();
});

test("bark is local to the bowl and shared by the cut preview, leaving the original mesh in place", () => {
  const stock = new WoodStock(vec3(0,.55,0));
  const g = stock.reserve("elbow",1).graph;
  const before = serializePlantGraph(g);
  const studio = new ThreeStudio(null);
  const gallery = new ThreeStudio(null,{botanicalTones:{"bare-branch":"silver-rain"}});
  const inspect = (view:ThreeStudio) => {
    const group = view.upsertGraph(g);
    return group.children.filter(o=>o.userData.branchId===g.rootBranchId &&
      (o as Mesh).geometry?.hasAttribute("barkFrame"))[0] as Mesh;
  };
  const shader = (mesh:Mesh) => {
    const compiled = {uniforms:{} as Record<string,{value:unknown}>,vertexShader:"",fragmentShader:""};
    (mesh.material as any).onBeforeCompile(compiled,null);
    return compiled.uniforms;
  };
  const mesh = inspect(studio), material = mesh.material, geometry = mesh.geometry;
  const a = shader(mesh), b = shader(inspect(gallery));
  assert.equal(a.barkMode.value,1);
  assert.equal(b.barkMode.value,2);
  assert.notEqual(a.redMap.value,a.greyMap.value);
  studio.setBotanicalTones({"bare-branch":"silver-rain"});
  assert.equal(a.barkMode.value,2);
  assert.equal(inspect(studio).material,material);
  assert.equal(mesh.geometry,geometry);
  studio.setCutPreview({plantId:g.id,plan:previewPrune(g,g.rootBranchId,1.25)});
  const removed = mesh.parent!.children.find(o=>o.visible && !o.userData.branchId &&
    (o as Mesh).geometry?.hasAttribute("barkFrame")) as Mesh;
  const tail = shader(removed);
  assert.equal(tail.barkMode.value,2);
  studio.setBotanicalTones({"bare-branch":"wild-cherry"});
  assert.equal(a.barkMode.value,1);
  assert.equal(tail.barkMode.value,1);
  assert.equal(b.barkMode.value,2);
  assert.equal(serializePlantGraph(g),before);
  studio.dispose();
  gallery.dispose();
});

for (const version of ["japanese-white-pine-v1", "one-branch-v1", "lobed-leaf-v1", "berry-twig-v1"])
  test(version + " keeps grain at its original stations on an edited and reopened branch", () => {
    const g = getGeneratorDefinition(version)!.generate("plant-1", 8278, vec3(0,.55,0));
    const id = g.rootBranchId;
    const root = g.branches.get(id)!;
    const inspect = (graph: typeof g) => {
      const studio = new ThreeStudio(null);
      const group = studio.upsertGraph(graph);
      const bark = group.children.filter(o => o.userData.branchId &&
        (o as Mesh).geometry?.hasAttribute("barkFrame")) as Mesh[];
      for (const o of bark) assert.ok(["trunk", "lateral", "twig"].includes(graph.branches.get(o.userData.branchId)!.kind));
      const mesh = bark.find(o => o.userData.branchId === id)!;
      const shader = { uniforms: {} as Record<string,{value:any}>, vertexShader:"", fragmentShader:"" };
      (mesh.material as any).onBeforeCompile(shader,null);
      const stock = shader.uniforms.barkStock.value.toArray();
      assert.equal(shader.uniforms.barkMode.value, version === "japanese-white-pine-v1" ? 3 : 4);
      studio.setBotanicalTones({"bare-branch":"silver-rain"});
      assert.equal(shader.uniforms.barkMode.value, version === "japanese-white-pine-v1" ? 3 : 4);
      const frames = Array.from(mesh.geometry.getAttribute("barkFrame").array);
      studio.dispose();
      return { stock, frames };
    };
    const original = inspect(g);
    const stationDistance = root.activeLength * .44;
    const bent = bendBranch(g, {branchId:id, stationDistance,
      target:add(sampleBranch(root,stationDistance).position,vec3(.43,.12,-.3))});
    assert.deepEqual(inspect(bent), original);
    const trimmed = pruneBranch(bent, id, root.activeLength*.74);
    const loaded = inspect(deserializePlantGraph(serializePlantGraph(trimmed)));
    assert.deepEqual(loaded.stock, original.stock);
    assert.equal(loaded.stock[3], root.activeLength);
    assert.ok(loaded.frames.length < original.frames.length);
    const beforeCut = (a: number[]) => a.filter((_, i) =>
      a[i-i%4+3] === 0 && a[i-i%4+2] < root.activeLength * .6);
    assert.deepEqual(beforeCut(loaded.frames), beforeCut(original.frames));
  });
