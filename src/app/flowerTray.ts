import { createBlossomSprayV3 } from "../core/blossomSprayV3.ts";
import { translatePendingGraph } from "../core/edit.ts";
import { successfulSeatIdentity } from "../core/generator.ts";
import { fromCanonicalPlantGraph, toCanonicalPlantGraph } from "../core/serialization.ts";
import { BLOSSOM_V3, SPRAY_REFERENCES } from "../core/specimen.ts";
import type { CanonicalPlantGraph, PlantGraph } from "../core/types.ts";
import { assertValidPlantGraph } from "../core/validation.ts";
import { KENZAN_BASE } from "./materialInsertion.ts";

/** Part of a working document only. None of the three offers has a bowl ID. */
export interface FlowerTray {
  readonly slots: readonly CanonicalPlantGraph[];
  readonly nextSeed: number;
}

const start = 30000;

/** Labels travel with the cutting. If C is taken the tray reads A, B, D. */
export function flowerLabel(seed: number) {
  let n = seed >= start ? seed - start + 4 : SPRAY_REFERENCES.findIndex(s => s === seed) + 1;
  let label = "";
  while (n > 0) {
    n--;
    label = String.fromCharCode(65 + n % 26) + label;
    n = Math.floor(n / 26);
  }
  return label;
}

const unseated = (seed: number) => toCanonicalPlantGraph(
  createBlossomSprayV3("unseated", seed, { x: 0, y: 0, z: 0 }));
const usedSeeds = (plants: readonly CanonicalPlantGraph[]) =>
  new Set(plants.filter(p => p.generatorVersion === BLOSSOM_V3).map(p => p.seed));

function refill(seeds: readonly (number | undefined)[], nextSeed: number,
  occupied: ReadonlySet<number>, previous?: FlowerTray): FlowerTray {
  const used = new Set([...occupied, ...seeds]);
  const advance = () => { nextSeed = nextSeed === 0xffffffff ? start : nextSeed + 1; };
  const slots = seeds.map((seed, i) => {
    if (seed !== undefined && !occupied.has(seed)) return previous?.slots[i] ?? unseated(seed);
    while (used.has(nextSeed)) advance();
    const offer = unseated(nextSeed);
    used.add(nextSeed);
    advance();
    return offer;
  });
  while (used.has(nextSeed)) advance();
  return { slots, nextSeed };
}

/** A fresh bowl or a Garden copy has its own tray. Imported flowers may
 * already occupy any of the reference seeds or upcoming stock. */
export function freshFlowers(plants: readonly CanonicalPlantGraph[] = []): FlowerTray {
  return refill(SPRAY_REFERENCES, start, usedSeeds(plants));
}

/** Called only for a successful new insertion. No preview, Undo, edit or
 * Garden visit ever deals a replacement. Preserve both neighbouring graphs. */
export function takeFlower(tray: FlowerTray, plant: PlantGraph, bowl: Iterable<PlantGraph>): FlowerTray {
  const used = new Set<number>();
  for (const g of bowl) if (g.generatorVersion === BLOSSOM_V3) used.add(g.seed);
  return refill(tray.slots.map(s => s.seed === plant.seed ? undefined : s.seed), tray.nextSeed, used, tray);
}

export function reserveFlower(tray: FlowerTray, slot: number, ordinal: number) {
  const plantId = successfulSeatIdentity(ordinal).id;
  const graph = translatePendingGraph(fromCanonicalPlantGraph(tray.slots[slot]), KENZAN_BASE);
  graph.id = plantId;
  return { graph, plantId, ordinal, seed: graph.seed };
}

/** Validate stored stock directly without reconstructing it from a seed. */
export function readFlowers(value: unknown, plants: readonly CanonicalPlantGraph[]): FlowerTray {
  const tray = value as Partial<FlowerTray> | null;
  const next = tray?.nextSeed;
  if (!Array.isArray(tray?.slots) || tray.slots.length !== 3 || typeof next !== "number"
    || !Number.isInteger(next) || next < start || next > 0xffffffff) throw new Error("Invalid flower tray");
  const occupied = usedSeeds(plants);
  const slots = tray.slots.map((slot, i) => {
    const graph = fromCanonicalPlantGraph(slot);
    assertValidPlantGraph(graph);
    const root = graph.branches.get(graph.rootBranchId)!.points[0];
    if (graph.id !== "unseated" || graph.generatorVersion !== BLOSSOM_V3 || occupied.has(graph.seed)
      || (graph.seed !== SPRAY_REFERENCES[i] && (graph.seed < start || graph.seed === next))
      || root.x !== 0 || root.y !== 0 || root.z !== 0
      || [...graph.branches.values()].some(b => !b.active || b.activeLength !== graph.specimen!.lengths[b.id])
      || [...graph.organs.values()].some(o => !o.active)) throw new Error("Invalid offered spray");
    occupied.add(graph.seed);
    return toCanonicalPlantGraph(graph);
  });
  return { slots, nextSeed: next };
}
