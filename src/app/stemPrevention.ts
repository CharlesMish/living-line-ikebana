import { aimRotation, applyAimRotation, applyBendRotation, bendRotationVector, translatePendingGraph, translatePlantBaseWithResult } from '../core/edit.ts';
import { sampleBranch } from '../core/arcLength.ts';
import { clonePlantGraph } from '../core/clone.ts';
import { clamp, length, normalize, subtract, type Vec3, type Quat } from '../core/math.ts';
import { rotationPath, rotationVector } from '../core/rotationPath.ts';
import { aimPointSpeeds, bendPointSpeeds, contactEnvironment, insertionContacts, interpolateParameter, limitStemMotion, parameterDistance, type ContactEnvironment } from '../core/stemContact.ts';
import type { PlantGraph } from '../core/types.ts';
import type { StemOverlap } from '../core/stemOverlaps.ts';
import type { AimSpec, BendSpec, BaseSpec } from '../input/types.ts';
import type { StudioContextMap } from './domainAdapters.ts';
import { turnCutting } from '../core/turnCutting.ts';
export interface PreventionFeedback {
    reason: 'clear' | 'contact' | 'budget' | 'insertion';
    existingPairs: number;
    marks: StemOverlap[];
}
interface Session {
    parameter: Vec3;
    environment: ContactEnvironment;
}
const zero = () => ({ x: 0, y: 0, z: 0 });
/** One instance per coordinator; WeakMap specs expire with each transaction. */
export class StemPrevention {
    feedback: PreventionFeedback = { reason: 'clear', existingPairs: 0, marks: [] };
    private sessions = new WeakMap<object, Session>();
    constructor(readonly enabled: () => boolean, readonly plants: () => Iterable<PlantGraph>) { }
    private session(snapshot: PlantGraph, spec: object, start: Vec3): Session {
        let session = this.sessions.get(spec);
        if (!session) {
            session = { parameter: { ...start }, environment: contactEnvironment(snapshot, [...this.plants()].map(clonePlantGraph)) };
            this.sessions.set(spec, session);
        }
        return session;
    }
    insert(graph: PlantGraph) {
        const marks = insertionContacts(graph, contactEnvironment(graph, this.plants(), false));
        this.feedback = { reason: marks.length ? 'insertion' : 'clear', existingPairs: 0, marks };
        return marks.length === 0;
    }
    /** One explicit turn sweeps its complete arc; a clear endpoint is not enough. */
    turn(snapshot: PlantGraph, radians: number) {
        if (!this.enabled() || !Number.isFinite(radians) || radians === 0) {
            this.feedback = { reason: 'clear', existingPairs: 0, marks: [] };
            return turnCutting(snapshot, radians);
        }
        const environment = contactEnvironment(snapshot, [...this.plants()].map(clonePlantGraph));
        const result = limitStemMotion({
            at: t => turnCutting(snapshot, radians * t),
            speeds: aimPointSpeeds(snapshot, snapshot.rootBranchId, Math.abs(radians)),
        }, environment);
        this.feedback = { reason: result.reason, existingPairs: environment.exempt.size, marks: result.marks };
        return result.graph;
    }
    aim(snapshot: PlantGraph, spec: AimSpec<StudioContextMap['aim']>, target: Vec3, headRotation?: Quat) {
        const branch = snapshot.branches.get(spec.branchId)!;
        const grip = spec.context.surfaceGrip ?? sampleBranch(branch, spec.grabbedMaterialDistance).position;
        const desired = rotationVector(headRotation ?? aimRotation(snapshot, spec.branchId, grip, target));
        const session = this.session(snapshot, spec, zero());
        const path = rotationPath(session.parameter, desired);
        const exit = normalize(subtract(branch.points[1], branch.points[0]));
        const floor = Math.min(exit.y, clamp(.08 / Math.max(branch.activeLength, 1e-6), 0, 1));
        const end = branch.kind === 'trunk' ? path.floorFraction(exit, floor) : 1;
        const result = limitStemMotion({
            at: t => applyAimRotation(snapshot, spec.branchId, path.at(t * end)),
            speeds: aimPointSpeeds(snapshot, spec.branchId, path.angle * end),
        }, session.environment);
        session.parameter = rotationVector(path.at(result.fraction * end));
        this.feedback = { reason: end < 1 && result.reason === 'clear' ? 'contact' : result.reason, existingPairs: session.environment.exempt.size, marks: result.marks };
        return result.graph;
    }
    bend(snapshot: PlantGraph, spec: BendSpec<StudioContextMap['bend']>, target: Vec3) {
        const request = { branchId: spec.branchId, stationDistance: spec.stationDistance, ring: spec.context.ring, target };
        const desired = bendRotationVector(snapshot, request), session = this.session(snapshot, spec, zero());
        // Shortest-arc remapping has speed multiplier <= sec(maxAngle / 2).
        // Ring edits stay on one fixed axis; interpolation cannot exceed this bound.
        const bound = spec.context.ring?.limit ?? 1;
        if (bound > 1.62 || length(desired) > bound + 1e-9 || length(session.parameter) > bound + 1e-9) {
            this.feedback = { reason: 'budget', existingPairs: session.environment.exempt.size, marks: [] };
            return applyBendRotation(snapshot, request, session.parameter);
        }
        const from = session.parameter;
        const result = limitStemMotion({
            at: t => applyBendRotation(snapshot, request, interpolateParameter(from, desired, t)),
            speeds: bendPointSpeeds(snapshot, spec.branchId, parameterDistance(from, desired), spec.stationDistance, spec.context.ring?.weights, Math.max(1.2, 1 / Math.cos(bound / 2))),
        }, session.environment);
        session.parameter = interpolateParameter(from, desired, result.fraction);
        this.feedback = { reason: result.reason, existingPairs: session.environment.exempt.size, marks: result.marks };
        return result.graph;
    }
    base(snapshot: PlantGraph, spec: BaseSpec<StudioContextMap['base']>, requested: Vec3, usableRadius = 1.22) {
        const root = snapshot.branches.get(snapshot.rootBranchId)!;
        const session = this.session(snapshot, spec, root.points[0]);
        const desired = translatePlantBaseWithResult(snapshot, requested, usableRadius).base, from = session.parameter;
        const speed = parameterDistance(from, desired);
        const result = limitStemMotion({
            at: t => translatePendingGraph(snapshot, interpolateParameter(from, desired, t)),
            speeds: new Map([...snapshot.branches.keys()].map(id => [id, speed])),
            translation: subtract(desired, from),
        }, session.environment);
        session.parameter = interpolateParameter(from, desired, result.fraction);
        this.feedback = { reason: result.reason, existingPairs: session.environment.exempt.size, marks: result.marks };
        return result.graph;
    }
}
