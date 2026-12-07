import { constrainBaseToProfile, inPlantingArea, profileBaseRadius, type VesselProfile } from "../study/vesselProfiles.ts";
import type { StemPrevention } from "./stemPrevention.ts";
import {
  aimBranch,
  applyAimRotation,
  applyPrune,
  bendBranch,
  clonePlantGraph,
  previewPrune,
  sampleBranch,
  serializePlantGraph,
  successfulSeatIdentity,
  translatePendingGraph,
  translatePlantBase,
  validatePlantGraph,
  type CutPlan,
  type PlantGraph,
  type Vec3,
  type Quat,
} from "../core/index.ts";
import type {
  OperationContextMap,
  OperationInputMap,
  TransactionAdapters,
} from "../input/index.ts";
import { cloneCameraPose, type CameraPose } from "./camera.ts";
import { safeEditQuat, safeEditVec3 } from "../core/finite.ts";

export interface StudioInputMap extends OperationInputMap {
  insert: { base: Vec3; valid: boolean };
  aim: { target: Vec3; headRotation?: Quat };
  bend: { target: Vec3 };
  base: { base: Vec3 };
  prune: { distance: number };
  camera: { pose: CameraPose };
}

export interface StudioContextMap extends OperationContextMap {
  insert: Record<string, never>;
  aim: { readonly surfaceGrip?: Readonly<Vec3>; readonly headTilt?: boolean };
  bend: { readonly ring?: import("../core/pairedBend.ts").RingGrab };
  base: Record<string, never>;
  prune: Record<string, never>;
  camera: Record<string, never>;
}

function placePendingAt(graph: PlantGraph, base: Vec3): PlantGraph {
  return translatePendingGraph(graph, base);
}

export function createDomainAdapters(prevention?: StemPrevention, profile?: VesselProfile | (() => VesselProfile | undefined)): TransactionAdapters<
  PlantGraph,
  CameraPose,
  CutPlan,
  StudioInputMap,
  StudioContextMap
> {
  return {
    cloneGraph: clonePlantGraph,
    graphEquals: (left, right) => serializePlantGraph(left) === serializePlantGraph(right),
    cloneCamera: cloneCameraPose,
    validateInput: {
      insert: input => safeEditVec3(input.base) && typeof input.valid === "boolean",
      aim: (input, context) => safeEditVec3(input.target)
        && (input.headRotation === undefined || safeEditQuat(input.headRotation))
        && (context.surfaceGrip === undefined || safeEditVec3(context.surfaceGrip)),
      bend: input => safeEditVec3(input.target),
      base: input => safeEditVec3(input.base),
      prune: input => Number.isFinite(input.distance),
      camera: input => safeEditVec3(input.pose.position) && safeEditVec3(input.pose.target) && safeEditVec3(input.pose.up),
    },
    placePending(graph, _spec, input) {
      const vesselProfile = typeof profile === "function" ? profile() : profile;
      const placed = placePendingAt(graph, input.base);
      const clear = prevention?.enabled() ? prevention.insert(placed) : true;
      return { graph: placed, isValid: input.valid && (!vesselProfile || inPlantingArea(input.base, vesselProfile)) && clear };
    },
    aim(graph, spec, input) {
      const branch = graph.branches.get(spec.branchId);
      if (!branch) return clonePlantGraph(graph);
      const grabbed = spec.context.surfaceGrip ?? sampleBranch(branch, spec.grabbedMaterialDistance).position;
      const headRotation = spec.context.headTilt && graph.generatorVersion === "single-flower-v1"
        && branch.kind === "pedicel" ? input.headRotation : undefined;
      return prevention?.enabled() ? prevention.aim(graph, spec, input.target, headRotation)
        : headRotation ? applyAimRotation(graph, spec.branchId, headRotation)
          : aimBranch(graph, spec.branchId, grabbed, input.target);
    },
    bend(graph, spec, input) {
      if (prevention?.enabled()) return prevention.bend(graph, spec, input.target);
      return bendBranch(graph, {
        branchId: spec.branchId,
        stationDistance: spec.stationDistance,
        ring: spec.context.ring,
        target: input.target,
      });
    },
    moveBase(graph, spec, input) {
      const vesselProfile = typeof profile === "function" ? profile() : profile;
      const root = graph.branches.get(graph.rootBranchId)?.points[0];
      const base = vesselProfile && root ? constrainBaseToProfile(input.base, root, vesselProfile) : input.base;
      const radius = vesselProfile ? profileBaseRadius(vesselProfile, root) : 1.22;
      return prevention?.enabled() ? prevention.base(graph, spec, base, radius) : translatePlantBase(graph, base, radius);
    },
    previewPrune(graph, spec, input) {
      return previewPrune(graph, spec.branchId, input.distance);
    },
    applyPrune,
    updateCamera(_camera, _spec, input) {
      return cloneCameraPose(input.pose);
    },
    validateInsertReservation(reservation) {
      const expected = successfulSeatIdentity(reservation.ordinal);
      return (
        expected.id === reservation.plantId
        && expected.seed === reservation.seed
        && reservation.graph.id === reservation.plantId
        && reservation.graph.seed === reservation.seed
        && validatePlantGraph(reservation.graph).length === 0
      );
    },
  };
}
