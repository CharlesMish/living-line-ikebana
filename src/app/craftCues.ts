import { BERRY_V2, FERN_V3, SILVER_V2 } from "../core/specimen.ts";
import { WHITE_PINE_VERSION } from "../core/japaneseWhitePine.ts";
import { PARASOL_LEAF_VERSION } from "../core/parasolLeaf.ts";
import type { Branch, CutPlan, OrganKind, PlantGraph } from "../core/types.ts";

export interface CraftCue {
  kind: "aim" | "bend" | "base" | "cut";
  title: string;
  detail: string;
}

function pedicelCarriesOnly(graph: PlantGraph, branchId: string, kind: OrganKind): boolean {
  let matched = false;
  for (const organ of graph.organs.values()) {
    if (organ.branchId !== branchId || !organ.active) continue;
    if (organ.kind !== kind) return false;
    matched = true;
  }
  return matched;
}

export function materialName(branch: Branch, graph?: PlantGraph): string {
  if (branch.kind === "trunk") return "Main stem";
  if (branch.kind === "petiole") return graph?.generatorVersion === FERN_V3 ? "Feather stalk" : "Leaf stem";
  if (branch.kind === "pedicel") {
    if (graph && pedicelCarriesOnly(graph, branch.id, "berry")) return "Berry stem";
    if (graph && pedicelCarriesOnly(graph, branch.id, "seedpod")) return "Seed-disc stem";
    if (graph?.generatorVersion === SILVER_V2 || graph?.generatorVersion === BERRY_V2) return "Spent stalk";
    return "Flower stem";
  }
  // The parasol leaf's second stalk carries a leaf that has not opened yet.
  if (branch.kind === "lateral" && graph?.generatorVersion === PARASOL_LEAF_VERSION) return "Young leaf stem";
  return branch.kind === "twig" ? "Twig" : "Branch";
}

/** Describe the exact domain preview, never guess a cut from the hit organ. */
export function cutCue(graph: PlantGraph, plan: CutPlan, acquired: boolean): CraftCue {
  const counts = { leaf: 0, bloom: 0, bud: 0, berry: 0, seedpod: 0 };
  for (const id of plan.removedOrganIds) {
    const organ = graph.organs.get(id);
    if (organ?.active) counts[organ.kind] += 1;
  }
  const parts: string[] = [];
  if (counts.leaf) {
    const unit = graph.generatorVersion === WHITE_PINE_VERSION ? ["needle tuft", "needle tufts"]
      : graph.generatorVersion === FERN_V3 ? ["feather", "feathers"] : ["leaf", "leaves"];
    parts.push(`${counts.leaf} ${unit[counts.leaf === 1 ? 0 : 1]}`);
  }
  if (counts.bloom) parts.push(`${counts.bloom} ${counts.bloom === 1 ? "flower" : "flowers"}`);
  // A parasol leaf's `bud` organ is a furled leaf, never a flower bud.
  const furled = graph.generatorVersion === PARASOL_LEAF_VERSION;
  if (counts.bud) parts.push(`${counts.bud} ${furled ? (counts.bud === 1 ? "furled leaf" : "furled leaves") : (counts.bud === 1 ? "bud" : "buds")}`);
  if (counts.berry) parts.push(`${counts.berry} ${counts.berry === 1 ? "berry" : "berries"}`);
  if (counts.seedpod) parts.push(`${counts.seedpod} ${counts.seedpod === 1 ? "seed disc" : "seed discs"}`);
  const branch = graph.branches.get(plan.branchId);
  const removedStems = plan.removedBranchIds.filter((id) => graph.branches.get(id)?.active).length;
  if (removedStems) parts.unshift(`${removedStems} ${removedStems === 1 ? "attached stem" : "attached stems"}`);
  const shortens = branch && plan.distance < branch.activeLength - 1e-8;
  if (!shortens && parts.length === 0) {
    return { kind: "cut", title: "No further cut here", detail: "This stem is at its shortest retained length." };
  }
  const consequence = parts.length ? `Tip + ${parts.join(", ")}` : "Tip only";
  return {
    kind: "cut",
    title: `Cut ${branch ? materialName(branch, graph).toLowerCase() : "stem"}`,
    detail: `${consequence} · ${acquired ? "release to cut" : "drag to choose the cut"}`,
  };
}

export function shapeCue(branch: Branch, kind: "aim" | "bend" | "base", acquired = false, graph?: PlantGraph): CraftCue {
  const name = materialName(branch, graph).toLowerCase();
  if (kind === "base") return { kind, title: "Slide the base", detail: "Slide the ring across the pins." };
  if (kind === "bend") return {
    kind, title: `Bend ${name}`,
    detail: acquired ? "A broad curve · release to keep it." : "Drag here to curve the line.",
  };
  return {
    kind, title: `Aim ${name}`,
    detail: acquired ? "This continuation moves together." : "Drag to change its direction.",
  };
}
