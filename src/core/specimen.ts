import type { PlantGraph } from "./types.ts";

export const BARE_V2 = "bare-branch-v2";
export const BERRY_V2 = "berry-twig-v2";
export const BERRY_HABITS = ["four", "ladder", "rain"] as const;
export type BerryHabit = typeof BERRY_HABITS[number];
export type GrowthHabit = Habit | BerryHabit;
export const HABITS = ["shelf", "fork", "elbow"] as const;
export type Habit = typeof HABITS[number];

/** The key and all part IDs survive the assignment of a bowl-local plant-N.
 * Fruiting pedicels retain their original receptacles. Keep stock lengths
 * to recover taper arbitrarily far back from an old cut. */
export interface Specimen {
  readonly key: string;
  readonly habit: GrowthHabit;
  readonly lengths: Readonly<Record<string, number>>;
}

export function woodIdentity(seed: number) {
  return { key: "wood-" + seed, habit: HABITS[seed % HABITS.length] };
}

export function berryIdentity(seed: number) {
  return { key: "berry-" + seed, habit: BERRY_HABITS[seed % BERRY_HABITS.length] };
}

export function readSpecimen(graph: PlantGraph, value: unknown): Specimen | undefined {
  const fruiting = graph.generatorVersion === BERRY_V2;
  if (!fruiting && graph.generatorVersion !== BARE_V2) {
    if (graph.schemaVersion !== 1 || value !== undefined) throw new Error("Unexpected specimen data");
    return;
  }
  const { key, habit } = fruiting ? berryIdentity(graph.seed) : woodIdentity(graph.seed);
  const source = value as Partial<Specimen> | null;
  if (graph.schemaVersion !== 2 || source?.key !== key || source.habit !== habit
    || !source.lengths || typeof source.lengths !== "object" || Array.isArray(source.lengths)
    || Object.keys(source.lengths).length !== graph.branches.size || graph.rootBranchId !== key + ":leader") {
    throw new Error("Invalid cutting specimen");
  }
  if (fruiting) {
    const count = graph.organs.size;
    const valid = habit === "four" ? count === 4 : habit === "ladder" ? count >= 12 && count <= 15 : count === 7 || count === 8;
    const stems = new Set<string>();
    if (!valid || graph.branches.size !== count + (habit === "ladder" ? 5 : 4)) throw new Error("Invalid berry stock");
    for (const organ of graph.organs.values()) {
      const stem = graph.branches.get(organ.branchId);
      if (!stem || stem.kind !== "pedicel" || stems.has(stem.id) || organ.kind !== "berry"
        || !stem.parentId || !stem.id.startsWith(stem.parentId + ":")
        || !stem.id.endsWith(":stem") || organ.id !== stem.id.slice(0,-5) + ":fruit"
        || organ.distance !== source.lengths[stem.id]) throw new Error("Invalid fruit attachment");
      stems.add(stem.id);
    }
    for (const b of graph.branches.values()) {
      if ((b.kind === "pedicel") !== stems.has(b.id)) throw new Error("Invalid berry stalk");
    }
  } else if (graph.organs.size || graph.branches.size !== 5) throw new Error("Invalid bare branch specimen");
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
