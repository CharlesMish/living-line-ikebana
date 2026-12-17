import type { PlantGraph } from "./types.ts";

export const BARE_V2 = "bare-branch-v2";
export const HABITS = ["shelf", "fork", "elbow"] as const;
export type Habit = typeof HABITS[number];

/** The key and all part IDs survive the assignment of a bowl-local plant-N.
 * For this leafless stock every tip starts pointed. Only lengths are needed
 * to recover taper arbitrarily far back from an old cut. */
export interface Specimen {
  readonly key: string;
  readonly habit: Habit;
  readonly lengths: Readonly<Record<string, number>>;
}

export function woodIdentity(seed: number) {
  return { key: "wood-" + seed, habit: HABITS[seed % HABITS.length] };
}

export function readSpecimen(graph: PlantGraph, value: unknown): Specimen | undefined {
  if (graph.generatorVersion !== BARE_V2) {
    if (graph.schemaVersion !== 1 || value !== undefined) throw new Error("Unexpected specimen data");
    return;
  }
  const { key, habit } = woodIdentity(graph.seed);
  const source = value as Partial<Specimen> | null;
  if (graph.schemaVersion !== 2 || source?.key !== key || source.habit !== habit
    || !source.lengths || typeof source.lengths !== "object" || Array.isArray(source.lengths)
    || Object.keys(source.lengths).length !== graph.branches.size || graph.organs.size
    || graph.branches.size !== 5 || graph.rootBranchId !== key + ":leader") throw new Error("Invalid bare branch specimen");
  const lengths: Record<string, number> = {};
  for (const id of [...graph.branches.keys()].sort()) {
    const b = graph.branches.get(id)!;
    const length = source.lengths[b.id];
    if (!b.id.startsWith(key + ":") || !Number.isFinite(length) || length <= 0 || length > 12
      || length + 1e-8 < b.activeLength) throw new Error("Invalid specimen stock length");
    lengths[b.id] = length;
  }
  return Object.freeze({ key, habit, lengths: Object.freeze(lengths) });
}
