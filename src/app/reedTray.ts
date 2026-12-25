import { translatePendingGraph } from "../core/edit.ts";
import { successfulSeatIdentity } from "../core/generator.ts";
import { fromCanonicalPlantGraph, toCanonicalPlantGraph } from "../core/serialization.ts";
import { createTrayReed, reedAngles, REED_COUNT, TRAY_REED } from "../core/trayReed.ts";
import type { CanonicalPlantGraph, PlantGraph } from "../core/types.ts";
import { assertValidPlantGraph } from "../core/validation.ts";
import { KENZAN_BASE } from "./materialInsertion.ts";

export type ReedTray = readonly CanonicalPlantGraph[];
type Stem = Pick<PlantGraph, "generatorVersion" | "seed">;
const first = 90000;
const origin = { x: 0, y: 0, z: 0 };

function occupied(plants: Iterable<Stem>) {
  const used = new Set<number>();
  for (const g of plants) if (g.generatorVersion === TRAY_REED) used.add(g.seed);
  return used;
}

function offer(seed: number, used: Set<number>) {
  const slot = seed % REED_COUNT;
  while (true) {
    if (seed > 0xffffffff) seed = first + slot;
    if (!used.has(seed)) return toCanonicalPlantGraph(createTrayReed("unseated", seed, origin));
    seed += REED_COUNT;
  }
}

export function freshReeds(plants: Iterable<Stem>): ReedTray {
  const used = occupied(plants);
  return Array.from({ length: REED_COUNT }, (_, i) => offer(first + i, used));
}

export function takeReed(tray: ReedTray, plant: PlantGraph, bowl: Iterable<Stem>): ReedTray {
  const index = plant.seed % REED_COUNT;
  if (tray[index].seed !== plant.seed) throw new Error("Unknown reed offer");
  const next = tray.slice();
  next[index] = offer(plant.seed + REED_COUNT, occupied(bowl));
  return next;
}

export function reserveReed(tray: ReedTray, slot: number, ordinal: number) {
  const plantId = successfulSeatIdentity(ordinal).id;
  const graph = translatePendingGraph(fromCanonicalPlantGraph(tray[slot]), KENZAN_BASE);
  graph.id = plantId;
  return { graph, plantId, ordinal, seed: graph.seed };
}

export function readReeds(value: unknown, plants: Iterable<Stem>): ReedTray {
  if (!Array.isArray(value) || value.length !== REED_COUNT) throw new Error("Incomplete reed tray");
  const used = occupied(plants);
  return value.map((raw, i) => {
    const g = fromCanonicalPlantGraph(raw);
    assertValidPlantGraph(g);
    const culm = g.branches.get(g.rootBranchId)!;
    const foot = culm.points[0];
    if (g.generatorVersion !== TRAY_REED || g.id !== "unseated" || g.seed < first
      || g.seed % REED_COUNT !== i || used.has(g.seed) || foot.x || foot.y || foot.z
      || !culm.active || culm.points.length !== 17 || g.specimen!.lengths[culm.id] !== culm.activeLength
      || reedAngles(culm.points).some((a, j) => Math.abs(a - g.specimen!.jointAngles![j]) > 1e-7))
      throw new Error("Invalid offered reed");
    return toCanonicalPlantGraph(g);
  });
}
