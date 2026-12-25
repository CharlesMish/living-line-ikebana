import { TRAY_REED } from "./trayReed.ts";
import { bendStationAtFraction, sampleBranch } from "./arcLength.ts";
import { ARCHING_TRAILER_VERSION, createArchingTrailer } from "./archingTrailer.ts";
import { createReed, createShortReed, createTallReed, REED_VERSION, SHORT_REED_VERSION, TALL_REED_VERSION } from "./reed.ts";
import { add, angleBetween, clamp, distanceSquared, length, normalize, quaternionFromAxisAngle, rotateVector, scale, subtract, type Vec3 } from "./math.ts";
import type { Branch, PlantGraph } from "./types.ts";

type Band = { lo: number; hi: number; grip: number; limit: number };
const reed = [{ lo: .035, hi: .36, grip: .39, limit: 1.23 }, { lo: .50, hi: .77, grip: .79, limit: 1.62 }];
const trailer = [{ lo: .08, hi: .36, grip: .43, limit: .67 }, { lo: .54, hi: .82, grip: .94, limit: 1.05 }];

export function pairedRings(graph: PlantGraph, branch: Branch) {
  if (!branch.active || graph.rootBranchId !== branch.id || branch.restLengths.length < 8) return [];
  const bands = [REED_VERSION, SHORT_REED_VERSION, TALL_REED_VERSION, TRAY_REED].some(id => id === graph.generatorVersion) ? reed : graph.generatorVersion === ARCHING_TRAILER_VERSION ? trailer : [];
  return bands.flatMap(band => {
    const distance = bendStationAtFraction(branch, band.grip);
    return distance === null ? [] : [{ band, distance }];
  });
}

/** Frozen per grab. All lengths and attachment distances remain botanical state. */
export interface RingGrab {
  axis: Vec3;
  weights: number[];
  jointLimits: number[];
  limit: number;
  floor: boolean;
}

const edges = (branch: Branch) => branch.points.slice(1).map((p, i) => subtract(p, branch.points[i]));

export function acquireRing(graph: PlantGraph, branch: Branch, distance: number, axis: Vec3): RingGrab | undefined {
  const ring = pairedRings(graph, branch).find(r => r.distance === distance);
  if (!ring || !Number.isFinite(length(axis)) || length(axis) < 1e-6) return;
  const band = ring.band;
  let cursor = 0;
  const weights = branch.restLengths.map(len => {
    const f = (cursor + len / 2) / branch.activeLength;
    cursor += len;
    const t = clamp((f - band.lo) / (band.hi - band.lo), 0, 1);
    return t * t * (3 - 2 * t);
  });
  // Original joint angles provide an envelope even after reload or a change of view.
  // Only read the stock: the player's graph is always the source of the edit.
  const floor = graph.generatorVersion === ARCHING_TRAILER_VERSION;
  const generate = floor ? createArchingTrailer : graph.generatorVersion === SHORT_REED_VERSION ? createShortReed : graph.generatorVersion === TALL_REED_VERSION ? createTallReed : createReed;
  const originalAngles = graph.specimen?.jointAngles ?? (() => {
    const stock = generate(graph.id, graph.seed, branch.points[0]);
    const rest = edges(stock.branches.get(stock.rootBranchId)!);
    return rest.map((edge, i) => i ? angleBetween(rest[i - 1], edge) : 0);
  })();
  const current = edges(branch);
  const jointLimits = current.map((edge, i) => i === 0 ? 0 : Math.max(
    angleBetween(current[i - 1], edge),
    (originalAngles[i] ?? 0) + band.limit * (weights[i] - weights[i - 1]),
  ));
  return { axis: normalize(axis), weights, jointLimits, limit: band.limit, floor };
}

/** Fit one smooth rotation to the grabbed point, in the acquired plane.
 * The two spans never overlap. Beyond the span the remaining line turns rigidly. */
export function fitRing(branch: Branch, distance: number, target: Vec3, grab: RingGrab): number {
  const station = sampleBranch(branch, distance);
  if (distanceSquared(station.position, target) < 1e-16) return 0;
  const segments = edges(branch);
  function evaluate(angle: number, check: boolean): number {
    let point = branch.points[0], previous: Vec3 | undefined;
    for (let i = 0; i < segments.length; i++) {
      const weight = grab.weights[i];
      const v = weight ? rotateVector(segments[i], quaternionFromAxisAngle(grab.axis, weight * angle)) : segments[i];
      if (!check && i === station.segmentIndex) return distanceSquared(add(point, scale(v, station.segmentT)), target);
      point = add(point, v);
      if (check && previous && weight !== grab.weights[i - 1]
        && angleBetween(previous, v) > grab.jointLimits[i] + 1e-9) return Infinity;
      if (check && grab.floor && point.y < Math.min(branch.points[0].y, branch.points[i + 1].y) - 1e-8) return Infinity;
      previous = v;
    }
    return 0;
  }
  const step = 2 * grab.limit / 32;
  let best = 0, score = evaluate(0, false);
  for (let k = 0; k <= 32; k++) {
    const a = (k - 16) * step, cost = evaluate(a, false);
    if (cost < score) { best = a; score = cost; }
  }
  let lo = Math.max(-grab.limit, best - step), hi = Math.min(grab.limit, best + step);
  for (let j = 0; j < 18; j++) {
    const l = (2 * lo + hi) / 3, r = (lo + 2 * hi) / 3;
    if (evaluate(l, false) < evaluate(r, false)) hi = r; else lo = l;
  }
  const mid = (lo + hi) / 2;
  if (evaluate(mid, false) < score) best = mid;
  if (Number.isFinite(evaluate(best, true))) return best;
  lo = 0; hi = 1;
  for (let j = 0; j < 22; j++) {
    const f = (lo + hi) / 2;
    if (Number.isFinite(evaluate(best * f, true))) lo = f; else hi = f;
  }
  return best * lo;
}
