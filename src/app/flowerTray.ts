import { TRAY_REED } from "../core/trayReed.ts";
import { freshReeds, readReeds, type ReedTray } from "./reedTray.ts";
import { createBlossomSprayV3 } from "../core/blossomSprayV3.ts";
import { translatePendingGraph } from "../core/edit.ts";
import { successfulSeatIdentity } from "../core/generator.ts";
import { fromCanonicalPlantGraph, toCanonicalPlantGraph } from "../core/serialization.ts";
import { BLOSSOM_V3, SPRAY_REFERENCES } from "../core/specimen.ts";
import type { CanonicalPlantGraph, PlantGraph } from "../core/types.ts";
import { assertValidPlantGraph } from "../core/validation.ts";
import { KENZAN_BASE } from "./materialInsertion.ts";

/** Part of a working document only. None of the offers has a bowl ID. */
export interface FlowerTray {
  readonly reedTrayVersion: 1;
  readonly reeds: ReedTray;
  readonly slots: readonly CanonicalPlantGraph[];
  /** Local letter numbers, independent of how many candidates were considered. */
  readonly letters: readonly number[];
  readonly nextSeed: number;
}

const start = 30000;

/** Labels travel with the cutting. If C is taken the tray reads A, B, D. */
export function flowerLabel(tray: FlowerTray, slot: number) {
  let n = tray.letters[slot];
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

/** Stalk tips in canonical order go from the lowest group to the highest.
 * Compare their horizontal reach at the two tray bearings. The back simply
 * mirrors the front. Neither the bowl nor its camera enters the choice. */
function profile(g: CanonicalPlantGraph) {
  const stalks = g.branches.filter(b => b.kind === "pedicel");
  const tips = stalks.map(b => b.points.at(-1)!);
  const groups = g.branches.filter(b => b.kind === "lateral")
    .map(arm => g.branches.filter(b => b.parentId === arm.id).length).join("");
  const views = [15, 85].map(degrees => {
    const angle = degrees * Math.PI / 180;
    return tips.map(p => p.x * Math.cos(angle) - p.z * Math.sin(angle));
  });
  // A narrow pair on the same arm can read as one bloom head-on.
  let pairGap = Infinity;
  for (let i = 1; i < tips.length; i++) {
    if (stalks[i].parentId === stalks[i - 1].parentId)
      pairGap = Math.min(pairGap, Math.abs(views[0][i] - views[0][i - 1]));
  }
  return { groups, views, pairGap };
}

type Profile = ReturnType<typeof profile>;

function separation(a: Profile, b: Profile) {
  return Math.min(...a.views.map((xs, view) =>
    xs.reduce((sum, x, i) => sum + Math.abs(x - b.views[view][i]), 0) / xs.length));
}

/** Select only the incoming cutting. Prefer a different grouping, visible
 * spread in both views, and about a bloom's width of separation. Stop at
 * the first good fit or keep the best of a bounded run of unseen stock. */
function chooseOffer(draw: () => CanonicalPlantGraph, neighbours: Profile[], outgoing?: Profile) {
  let best: CanonicalPlantGraph | undefined;
  let bestScore = -1;
  for (let i = 0; i < 32; i++) {
    const offer = draw();
    const p = profile(offer);
    const different = neighbours.every(n => n.groups !== p.groups);
    const spread = Math.min(...p.views.map(xs => Math.max(...xs) - Math.min(...xs)));
    const gap = Math.min(...neighbours.map(n => separation(p, n)));
    const change = outgoing ? separation(p, outgoing) : Infinity;
    const contrast = Math.min(1, gap / .6, change / .4, spread, p.pairGap / .5);
    if (different && contrast === 1) return offer;
    const score = contrast + (different ? .5 : 0);
    if (score > bestScore) { best = offer; bestScore = score; }
  }
  return best!;
}

function refill(slots: (CanonicalPlantGraph | undefined)[], nextSeed: number,
  occupied: Set<number>, reeds: ReedTray, previous?: FlowerTray): FlowerTray {
  const letters = previous ? [...previous.letters] : [1, 2, 3];
  const neighbours: Profile[] = [];
  for (const slot of slots) if (slot) {
    occupied.add(slot.seed);
    neighbours.push(profile(slot));
  }
  const advance = () => { nextSeed = nextSeed === 0xffffffff ? start : nextSeed + 1; };
  function draw() {
    while (occupied.has(nextSeed)) advance();
    const offer = unseated(nextSeed);
    advance();
    return offer;
  }
  const filled = slots.map((slot, i) => {
    if (slot) return slot;
    const offer = chooseOffer(draw, neighbours, previous && profile(previous.slots[i]));
    neighbours.push(profile(offer));
    occupied.add(offer.seed);
    let number = Math.max(...letters) + 1;
    if (number > 0xffffffff) {
      number = 4;
      while (letters.includes(number)) number++;
    }
    letters[i] = number;
    return offer;
  });
  while (occupied.has(nextSeed)) advance();
  return { slots: filled, letters, nextSeed, reedTrayVersion: 1, reeds };
}

/** A fresh bowl or a Garden copy has its own tray. Imported flowers may
 * already occupy any of the reference seeds or upcoming stock. */
export function freshFlowers(plants: readonly CanonicalPlantGraph[] = []): FlowerTray {
  const used = usedSeeds(plants);
  return refill(SPRAY_REFERENCES.map(s => used.has(s) ? undefined : unseated(s)), start, used, freshReeds(plants));
}

/** Called only for a successful new insertion. No preview, Undo, edit or
 * Garden visit ever deals a replacement. Preserve both neighbouring graphs. */
export function takeFlower(tray: FlowerTray, plant: PlantGraph, bowl: Iterable<PlantGraph>): FlowerTray {
  const used = new Set<number>();
  for (const g of bowl) if (g.generatorVersion === BLOSSOM_V3) used.add(g.seed);
  return refill(tray.slots.map(s => s.seed === plant.seed ? undefined : s), tray.nextSeed, used, tray.reeds, tray);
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
  // Before selective replenishment, the supply seed also encoded its letter.
  // Preserve every existing slot and label without generating any material.
  const letters = tray.letters === undefined
    ? slots.map((g, i) => g.seed < start ? i + 1 : g.seed - start + 4)
    : tray.letters;
  if (!Array.isArray(letters) || letters.length !== 3 || new Set(letters).size !== 3
    || letters.some((n, i) => !Number.isSafeInteger(n) || n > 0xffffffff
      || (slots[i].seed < start ? n !== i + 1 : n < 4))) throw new Error("Invalid flower labels");
  // The first two Four Flowers builds predate reed offers. Upgrade only
  // those bowls. A broken set in a newer document must block the write.
  const legacy = tray.reedTrayVersion === undefined && tray.reeds === undefined;
  if (!legacy && tray.reedTrayVersion !== 1) throw new Error("Unknown reed tray version");
  const reeds = legacy && !plants.some(p => p.generatorVersion === TRAY_REED)
    ? freshReeds(plants) : readReeds(tray.reeds, plants);
  return { slots, letters: [...letters], nextSeed: next, reedTrayVersion: 1, reeds };
}
