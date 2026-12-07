import {
  ATTACHMENT_TOLERANCE,
  GEOMETRY_EPSILON,
  legalBendStation,
  reconstructFromDirections,
  sampleBranch,
} from "./arcLength.ts";
import { fitRing } from "./pairedBend.ts";
import { clonePlantGraph } from "./clone.ts";
import { activeChildrenByParent, descendantIds } from "./graph.ts";
import { safeEditQuat, safeEditVec3 } from "./finite.ts";
import { sampleMaterialFrame, transportNormal } from "./frames.ts";
import {
  add,
  addScaled,
  clamp,
  clampLength,
  cloneVec3,
  cross,
  distance,
  length,
  lengthSquared,
  normalize,
  projectPerpendicular,
  quaternionBetween,
  quaternionFromAxisAngle,
  rotateAround,
  rotateVector,
  scale,
  subtract,
} from "./math.ts";
import type { Vec3, Quat } from "./math.ts";
import type { BendRequest, Branch, PlantGraph } from "./types.ts";

const firstTangent = (branch: Branch): Vec3 =>
  branch.points.length > 1
    ? normalize(subtract(branch.points[1], branch.points[0]), { x: 0, y: 1, z: 0 })
    : { x: 0, y: 1, z: 0 };

export interface AimOptions {
  /** Minimum rise per active stock length at the seated exit, not the tip. */
  rootAimFloor?: number;
  minimumDirectionSquared?: number;
}

/**
 * Rigidly aims one continuation and its active descendants from the provided
 * acquisition snapshot. Inactive history is deliberately untouched.
 */
export const aimRotation = (
  snapshot: PlantGraph,
  branchId: string,
  grabbedPoint: Vec3,
  requestedTarget: Vec3,
  options: AimOptions = {},
): Quat => {
  const selected = snapshot.branches.get(branchId);
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  if (!selected?.active || !safeEditVec3(grabbedPoint) || !safeEditVec3(requestedTarget)
    || (options.rootAimFloor !== undefined && !Number.isFinite(options.rootAimFloor))
    || (options.minimumDirectionSquared !== undefined && !Number.isFinite(options.minimumDirectionSquared))) return identity;

  const anchor = selected.points[0];
  const target = cloneVec3(requestedTarget);
  const startDirection = subtract(grabbedPoint, anchor);
  const targetDirection = subtract(target, anchor);
  // This guards only undefined directions, not a material-size-dependent
  // interaction dead zone. Short flower and leaf stalks are valid aim targets.
  const minimumSquared = options.minimumDirectionSquared ?? GEOMETRY_EPSILON * GEOMETRY_EPSILON;
  if (!Number.isFinite(lengthSquared(startDirection)) || !Number.isFinite(lengthSquared(targetDirection))
    || lengthSquared(startDirection) < minimumSquared || lengthSquared(targetDirection) < minimumSquared) return identity;

  let rotation = quaternionBetween(startDirection, targetDirection, selected.referenceNormal);
  if (rotation.x === 0 && rotation.y === 0 && rotation.z === 0) return identity;
  if (selected.kind === "trunk") {
    // An arch can descend while its seated exit still points upward. Clamping
    // the grabbed tip's height made that legitimate motion stick, and could
    // even move an already lowered tip on pointer-down with no drag at all.
    const exit = firstTangent(selected);
    const minimumY = Math.min(exit.y, clamp(
      (options.rootAimFloor ?? 0.08) / Math.max(selected.activeLength, GEOMETRY_EPSILON), 0, 1,
    ));
    if (rotateVector(exit, rotation).y < minimumY) {
      const axis = normalize({ x: rotation.x, y: rotation.y, z: rotation.z });
      const angle = 2 * Math.acos(clamp(rotation.w, -1, 1));
      let lower = 0;
      let upper = angle;
      // Keep the rigid rotation on the permitted side of the insertion plane.
      // The acquisition pose is always legal, including imported lower poses.
      for (let iteration = 0; iteration < 48; iteration += 1) {
        const middle = (lower + upper) * 0.5;
        if (rotateVector(exit, quaternionFromAxisAngle(axis, middle)).y >= minimumY) lower = middle;
        else upper = middle;
      }
      rotation = quaternionFromAxisAngle(axis, lower);
    }
  }
  return rotation;
};

/** Reconstruct a rigid Aim from the immutable acquisition, including descendants. */
export const applyAimRotation = (snapshot: PlantGraph, branchId: string, rotation: Quat): PlantGraph => {
  const graph = clonePlantGraph(snapshot);
  const selected = snapshot.branches.get(branchId);
  if (!selected?.active || !safeEditQuat(rotation) || (rotation.x === 0 && rotation.y === 0 && rotation.z === 0)) return graph;
  // Normal solver quaternions keep their exact arithmetic path. Normalize only
  // externally supplied non-unit values before using the rigid transform.
  const magnitude = Math.hypot(rotation.x, rotation.y, rotation.z, rotation.w);
  if (magnitude <= Number.EPSILON) return graph;
  if (Math.abs(magnitude - 1) > 1e-12) rotation = {
    x: rotation.x / magnitude, y: rotation.y / magnitude,
    z: rotation.z / magnitude, w: rotation.w / magnitude,
  };
  const anchor = selected.points[0];
  const affected = descendantIds(snapshot, branchId);
  affected.add(branchId);
  for (const id of affected) {
    const source = snapshot.branches.get(id);
    const destination = graph.branches.get(id);
    if (!source?.active || !destination) continue;
    destination.points = source.points.map((point) => rotateAround(point, anchor, rotation));
    destination.referenceNormal = normalize(rotateVector(source.referenceNormal, rotation));
  }
  return graph;
};

export const aimBranch = (snapshot: PlantGraph, branchId: string, grabbedPoint: Vec3,
  requestedTarget: Vec3, options: AimOptions = {}): PlantGraph =>
  applyAimRotation(snapshot, branchId, aimRotation(snapshot, branchId, grabbedPoint, requestedTarget, options));

const smootherstep = (value: number): number => {
  const t = clamp(value, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const remapActiveDescendants = (
  snapshot: PlantGraph,
  graph: PlantGraph,
  parentId: string,
): void => {
  const children = activeChildrenByParent(snapshot);
  const pending = [parentId];
  while (pending.length > 0) {
    const id = pending.pop()!;
    const oldParent = snapshot.branches.get(id);
    const newParent = graph.branches.get(id);
    if (!oldParent || !newParent) continue;
    const activeChildren = children.get(id) ?? [];
    for (const oldChild of activeChildren) {
      const newChild = graph.branches.get(oldChild.id);
      if (!newChild?.active) continue;
      const oldAnchor = sampleBranch(oldParent, oldChild.parentDistance);
      const newAnchor = sampleBranch(newParent, oldChild.parentDistance);
      const oldFrame = sampleMaterialFrame(oldParent, oldChild.parentDistance);
      const rotation = quaternionBetween(oldAnchor.tangent, newAnchor.tangent, oldFrame.normal);
      newChild.points = oldChild.points.map((point) =>
        add(rotateVector(subtract(point, oldAnchor.position), rotation), newAnchor.position));
      newChild.points[0] = cloneVec3(newAnchor.position);
      newChild.referenceNormal = normalize(rotateVector(oldChild.referenceNormal, rotation));
    }
    // Parent-first traversal, retaining the original map's sibling order.
    for (let index = activeChildren.length - 1; index >= 0; index -= 1) {
      if (graph.branches.get(activeChildren[index].id)?.active) pending.push(activeChildren[index].id);
    }
  }
};

/**
 * Applies the same broad discrete-curvature law to either the default 54%
 * station or a touch-located material station. The station is an arc distance,
 * never a point index. This is intentionally not a free-chain IK solver.
 */
const bendParameters = (snapshot: PlantGraph, request: BendRequest): { axis: Vec3; totalRotation: number } | null => {
  if (!Number.isFinite(request.stationDistance) || !safeEditVec3(request.target)) return null;
  const source = snapshot.branches.get(request.branchId);
  if (!source?.active) return null;
  const stationDistance = legalBendStation(source, request.stationDistance);
  if (stationDistance === null) return null;
  if (request.ring) return { axis: request.ring.axis, totalRotation: fitRing(source, stationDistance, request.target, request.ring) };
  const station = sampleBranch(source, stationDistance);
  const requested = subtract(request.target, station.position);
  let perpendicular = projectPerpendicular(requested, station.tangent);
  if (!Number.isFinite(lengthSquared(perpendicular))
    || lengthSquared(perpendicular) < GEOMETRY_EPSILON * GEOMETRY_EPSILON) return null;
  const rangeExtension = 1.2;
  const maximumInput = (0.55 + (1 - source.stiffness) * 0.45) * rangeExtension;
  perpendicular = scale(clampLength(perpendicular, maximumInput), 0.58 + (1 - source.stiffness) * 0.25);
  const axis = normalize(cross(station.tangent, perpendicular));
  const maximumRotation = (0.28 + (1 - source.stiffness) * 0.55) * rangeExtension;
  return { axis, totalRotation: Math.min(maximumRotation, length(perpendicular) * 1.05) };
};

export const bendRotationVector = (snapshot: PlantGraph, request: BendRequest): Vec3 => {
  const parameters = bendParameters(snapshot, request);
  return parameters ? scale(parameters.axis, parameters.totalRotation) : { x: 0, y: 0, z: 0 };
};

/** Shared segment influence weights, also used to bound constrained motion. */
export const bendInfluenceProfile = (source: Branch, stationDistance: number): number[] => {
  const activeLength = source.restLengths.reduce((sum, value) => sum + value, 0);
  const meanSegmentLength = activeLength / source.restLengths.length;
  const influenceBefore = Math.max(activeLength * 0.38, meanSegmentLength * 4);
  const influenceAfter = Math.max(activeLength * 0.12, meanSegmentLength * 1.5);
  const startDistance = Math.max(0, stationDistance - influenceBefore);
  const endDistance = Math.min(activeLength, stationDistance + influenceAfter);
  const span = Math.max(meanSegmentLength, endDistance - startDistance);

  let cursor = 0;
  return source.restLengths.map(restLength => {
    const midpoint = cursor + restLength * .5;
    cursor += restLength;
    return smootherstep((midpoint - startDistance) / span);
  });
};

/** Same solver with a bounded rotation parameter, never interpolated vertices. */
export const applyBendRotation = (snapshot: PlantGraph, request: BendRequest, rotation: Vec3): PlantGraph =>
  applyBendParameters(snapshot, request, safeEditVec3(rotation) && Number.isFinite(length(rotation))
    ? { axis: normalize(rotation), totalRotation: length(rotation) } : null);

const applyBendParameters = (snapshot: PlantGraph, request: BendRequest,
  parameters: { axis: Vec3; totalRotation: number } | null): PlantGraph => {
  const graph = clonePlantGraph(snapshot);
  if (!Number.isFinite(request.stationDistance) || !safeEditVec3(request.target)) return graph;
  const source = snapshot.branches.get(request.branchId);
  const branch = graph.branches.get(request.branchId);
  if (!source?.active || !branch || !parameters || parameters.totalRotation === 0) return graph;
  const stationDistance = legalBendStation(source, request.stationDistance);
  if (stationDistance === null) return graph;
  const { axis, totalRotation } = parameters;
  const profiles = request.ring?.weights ?? bendInfluenceProfile(source, stationDistance);

  const directions: Vec3[] = [];
  for (let index = 0; index < source.restLengths.length; index += 1) {
    const profile = profiles[index];
    const restingDirection = normalize(subtract(source.points[index + 1], source.points[index]));
    directions.push(rotateVector(restingDirection, quaternionFromAxisAngle(axis, totalRotation * profile)));
  }

  const acquiredFirstTangent = firstTangent(source);
  branch.points = reconstructFromDirections(source.points[0], directions, source.restLengths);
  if (request.ring) {
    // Preserve the untouched prefix exactly, including the planted exit.
    for (let i=0;i<profiles.length && profiles[i] === 0;i++) branch.points[i+1] = cloneVec3(source.points[i+1]);
  }
  branch.referenceNormal = transportNormal(source.referenceNormal, acquiredFirstTangent, firstTangent(branch));
  remapActiveDescendants(snapshot, graph, source.id);
  return graph;
};

export const bendBranch = (snapshot: PlantGraph, request: BendRequest): PlantGraph =>
  applyBendParameters(snapshot, request, bendParameters(snapshot, request));

export const bendBranchAtFraction = (
  snapshot: PlantGraph,
  branchId: string,
  target: Vec3,
  fraction = 0.54,
): PlantGraph => {
  const branch = snapshot.branches.get(branchId);
  if (!branch) return clonePlantGraph(snapshot);
  return bendBranch(snapshot, { branchId, stationDistance: branch.activeLength * fraction, target });
};

export interface BaseTranslationResult {
  graph: PlantGraph;
  base: Vec3;
  translation: Vec3;
  clamped: boolean;
}

export const translatePlantBaseWithResult = (
  snapshot: PlantGraph,
  requestedBase: Vec3,
  usableRadius = 1.22,
): BaseTranslationResult => {
  const graph = clonePlantGraph(snapshot);
  const root = snapshot.branches.get(snapshot.rootBranchId);
  if (!safeEditVec3(requestedBase) || !Number.isFinite(usableRadius)) {
    return { graph, base: cloneVec3(root?.points[0] ?? { x: 0, y: 0, z: 0 }),
      translation: { x: 0, y: 0, z: 0 }, clamped: false };
  }
  if (!root?.active || root.points.length === 0) {
    return { graph, base: cloneVec3(requestedBase), translation: { x: 0, y: 0, z: 0 }, clamped: false };
  }

  const radialLength = Math.hypot(requestedBase.x, requestedBase.z);
  const radialScale = radialLength > usableRadius ? usableRadius / radialLength : 1;
  const base = {
    x: requestedBase.x * radialScale,
    y: root.points[0].y,
    z: requestedBase.z * radialScale,
  };
  const translation = subtract(base, root.points[0]);
  for (const branch of graph.branches.values()) {
    if (!branch.active) continue;
    branch.points = branch.points.map((point) => add(point, translation));
  }
  return { graph, base, translation, clamped: radialScale !== 1 };
};

export const translatePlantBase = (
  snapshot: PlantGraph,
  requestedBase: Vec3,
  usableRadius = 1.22,
): PlantGraph => translatePlantBaseWithResult(snapshot, requestedBase, usableRadius).graph;

/**
 * Translates a complete pending graph to an unconstrained root position while
 * it is still a ghost. A valid point already lies inside the usable kenzan,
 * so seating commits this same translation. An invalid release discards the
 * preview without mutating the reservation or advancing its ordinal.
 */
export const translatePendingGraph = (snapshot: PlantGraph, requestedBase: Vec3): PlantGraph => {
  const graph = clonePlantGraph(snapshot);
  if (!safeEditVec3(requestedBase)) return graph;
  const root = snapshot.branches.get(snapshot.rootBranchId);
  if (!root?.active || root.points.length === 0) return graph;
  const translation = subtract(requestedBase, root.points[0]);
  for (const branch of graph.branches.values()) {
    if (!branch.active) continue;
    branch.points = branch.points.map((point) => add(point, translation));
  }
  return graph;
};

/** Returns the actual active organ position without storing renderer state. */
export const organPosition = (graph: PlantGraph, organId: string): Vec3 | null => {
  const organ = graph.organs.get(organId);
  if (!organ?.active) return null;
  const branch = graph.branches.get(organ.branchId);
  return branch?.active ? sampleBranch(branch, organ.distance).position : null;
};
