import { createLeafyShootV2 } from "./leafyShootV2.ts";
import { createFernFrondV3 } from "./fernFrondV3.ts";
import { createSilverSeedV2 } from "./silverSeedV2.ts";
import { createBareBranchV2 } from "./bareBranchV2.ts";
import { clonePlantGraph } from "./clone.ts";
import { successfulSeatIdentity } from "./generator.ts";
import { createBerryTwigV2 } from "./berryTwigV2.ts";
import { BERRY_HABITS, HABITS, LEAFY_HABITS, FERN_HABITS, SILVER_HABITS, type GrowthHabit } from "./specimen.ts";
import type { PlantGraph } from "./types.ts";
import type { Vec3 } from "./math.ts";

type Grow = typeof createBareBranchV2;
const sequences = new Map<GrowthHabit, { start: number; step: number; generate: Grow }>();
for (const [list, first, generate] of [
  [HABITS, 8100, createBareBranchV2], [BERRY_HABITS, 9300, createBerryTwigV2],
  [LEAFY_HABITS, 10500, createLeafyShootV2], [FERN_HABITS, 11700, createFernFrondV3],
  [SILVER_HABITS, 12900, createSilverSeedV2],
] as const) {
  list.forEach((habit, i) => sequences.set(habit, {start: first + i, step: list.length, generate}));
}

/** Each growth habit has an independent sequence. Like Mixed reed, the bowl
 * determines the next offer. Removing the last of a kind returns its place.
 * Keep the previous deal too, so Undo can return the actual uncut object. */
export class WoodStock {
  private readonly offers = new Map<GrowthHabit, PlantGraph[]>();
  private readonly next = new Map<GrowthHabit, number>();

  constructor(private readonly base: Vec3, private readonly grow = createBareBranchV2,
    private readonly growFruit = createBerryTwigV2) {}

  follow(plants: Iterable<PlantGraph>) {
    this.next.clear();
    const used = new Set<number>();
    for (const plant of plants) {
      if (!plant.specimen || plant.specimen.habit === "four-flowers" || plant.specimen.habit === "reed") continue;
      used.add(plant.seed);
      const { habit } = plant.specimen;
      this.next.set(habit, Math.max(this.next.get(habit) ?? 0, plant.seed + sequences.get(habit)!.step));
    }
    // Imported stock can occupy the last UInt32 in its sequence.
    for (const [habit, seed] of this.next) {
      if (seed <= 0xffffffff) continue;
      const {start, step} = sequences.get(habit)!;
      let available = start % step;
      while (used.has(available)) available += step;
      this.next.set(habit, available);
    }
  }

  offer(habit: GrowthHabit) {
    const {generate, start} = sequences.get(habit)!;
    const seed = this.next.get(habit) ?? start;
    const held = this.offers.get(habit) ?? [];
    const existing = held.find(g => g.seed === seed);
    if (existing) return existing;
    const grow = generate === createBareBranchV2 ? this.grow : generate === createBerryTwigV2 ? this.growFruit : generate;
    const fresh = grow("unseated", seed, this.base);
    this.offers.set(habit, [fresh, ...held.slice(0, 1)]);
    return fresh;
  }

  reserve(habit: GrowthHabit, ordinal: number) {
    const graph = clonePlantGraph(this.offer(habit));
    graph.id = successfulSeatIdentity(ordinal).id;
    return { graph, plantId: graph.id, ordinal, seed: graph.seed };
  }
}
