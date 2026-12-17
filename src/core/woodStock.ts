import { createBareBranchV2 } from "./bareBranchV2.ts";
import { clonePlantGraph } from "./clone.ts";
import { successfulSeatIdentity } from "./generator.ts";
import { HABITS, type Habit } from "./specimen.ts";
import type { PlantGraph } from "./types.ts";
import type { Vec3 } from "./math.ts";

/** Each growth habit has an independent sequence. Like Mixed reed, the bowl
 * determines the next offer. Removing the last of a kind returns its place.
 * Keep the previous deal too, so Undo can return the actual uncut object. */
export class WoodStock {
  private readonly offers = new Map<Habit, PlantGraph[]>();
  private readonly next = new Map<Habit, number>();

  constructor(private readonly base: Vec3, private readonly grow = createBareBranchV2) {}

  follow(plants: Iterable<PlantGraph>) {
    this.next.clear();
    const used = new Set<number>();
    for (const plant of plants) {
      if (!plant.specimen) continue;
      used.add(plant.seed);
      const { habit } = plant.specimen;
      this.next.set(habit, Math.max(this.next.get(habit) ?? 0, plant.seed + HABITS.length));
    }
    // Imported stock can occupy the last UInt32 in its sequence.
    for (const [habit, seed] of this.next) {
      if (seed <= 0xffffffff) continue;
      let available = HABITS.indexOf(habit);
      while (used.has(available)) available += HABITS.length;
      this.next.set(habit, available);
    }
  }

  offer(habit: Habit) {
    const seed = this.next.get(habit) ?? (8100 + HABITS.indexOf(habit));
    const held = this.offers.get(habit) ?? [];
    const existing = held.find(g => g.seed === seed);
    if (existing) return existing;
    const fresh = this.grow("unseated", seed, this.base);
    this.offers.set(habit, [fresh, ...held.slice(0, 1)]);
    return fresh;
  }

  reserve(habit: Habit, ordinal: number) {
    const graph = clonePlantGraph(this.offer(habit));
    graph.id = successfulSeatIdentity(ordinal).id;
    return { graph, plantId: graph.id, ordinal, seed: graph.seed };
  }
}
