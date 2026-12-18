import { clonePlantGraph } from "./clone.ts";
import type { Organ, PlantGraph } from "./types.ts";

/** Spin is already the rotation about the supporting stalk's material-frame tangent.
 * Round fruit and simple buds have no facing to choose. Inactive history is immutable. */
export function twistableOrgan(graph: PlantGraph, organId: string): Organ | null {
  const organ = graph.organs.get(organId);
  const support = organ && graph.branches.get(organ.branchId);
  return organ?.active && support?.active && organ.distance <= support.activeLength + 1e-8
    && (organ.kind === "leaf" || organ.kind === "bloom" || organ.kind === "seedpod") ? organ : null;
}

export function twistOrgan(snapshot: PlantGraph, organId: string, radians: number): PlantGraph {
  const organ = twistableOrgan(snapshot, organId);
  if (!organ || !Number.isFinite(radians) || radians === 0) return snapshot;
  const graph = clonePlantGraph(snapshot);
  const angle = organ.spin + radians;
  // Keep ordinary edits in their original range; bound repeated revolutions.
  graph.organs.get(organId)!.spin = Math.abs(angle) <= Math.PI ? angle : Math.atan2(Math.sin(angle), Math.cos(angle));
  return graph;
}
