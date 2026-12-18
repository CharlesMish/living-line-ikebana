import { readSpecimen } from "./specimen.ts";
import { EDIT_COORDINATE_LIMIT } from "./finite.ts";
import { countPlantImportRecords } from "./graphLimits.ts";
import { cloneVec3 } from "./math.ts";
import { isSupportedGeneratorVersion } from "./materialCatalog.ts";
import {
  SCHEMA_VERSION,
  type Branch,
  type CanonicalBranch,
  type CanonicalOrgan,
  type CanonicalPlantGraph,
  type Organ,
  type PlantGraph,
} from "./types.ts";

const canonicalBranch = (branch: Branch): CanonicalBranch => ({
  id: branch.id,
  label: branch.label,
  kind: branch.kind,
  parentId: branch.parentId,
  parentDistance: branch.parentDistance,
  points: branch.points.map(cloneVec3),
  restLengths: [...branch.restLengths],
  activeLength: branch.activeLength,
  radius: branch.radius,
  stiffness: branch.stiffness,
  referenceNormal: cloneVec3(branch.referenceNormal),
  active: branch.active,
});

const canonicalOrgan = (organ: Organ): CanonicalOrgan => ({
  id: organ.id,
  kind: organ.kind,
  branchId: organ.branchId,
  distance: organ.distance,
  spin: organ.spin,
  scale: organ.scale,
  active: organ.active,
});

export const toCanonicalPlantGraph = (graph: PlantGraph): CanonicalPlantGraph => {
  if (!isSupportedGeneratorVersion(graph.generatorVersion)) {
    throw new TypeError(`Unsupported generatorVersion ${graph.generatorVersion}`);
  }
  const specimen = readSpecimen(graph, graph.specimen);
  return {
    ...(specimen ? { specimen } : {}),
    schemaVersion: graph.schemaVersion,
    generatorVersion: graph.generatorVersion,
    id: graph.id,
    seed: asSeed(graph.seed),
    rootBranchId: graph.rootBranchId,
    branches: [...graph.branches.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(canonicalBranch),
    organs: [...graph.organs.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(canonicalOrgan),
  };
};

export const serializePlantGraph = (graph: PlantGraph, space?: number): string =>
  JSON.stringify(toCanonicalPlantGraph(graph), null, space);

const asRecord = (value: unknown, label: string): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(`${label} must be an object`);
  return value as Record<string, unknown>;
};

const asNumber = (value: unknown, label: string): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label} must be a finite number`);
  return value;
};

const asGeometryNumber = (value: unknown, label: string): number => {
  const number = asNumber(value, label);
  if (Math.abs(number) > EDIT_COORDINATE_LIMIT) throw new TypeError(`${label} is outside the supported geometry range`);
  return number;
};

const asSeed = (value: unknown): number => {
  const seed = asNumber(value, "seed");
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new TypeError("seed must be a UInt32");
  return seed;
};

const asString = (value: unknown, label: string): string => {
  if (typeof value !== "string") throw new TypeError(`${label} must be a string`);
  return value;
};

const asBoolean = (value: unknown, label: string): boolean => {
  if (typeof value !== "boolean") throw new TypeError(`${label} must be a boolean`);
  return value;
};

const branchKinds = new Set(["trunk", "lateral", "twig", "petiole", "pedicel"]);
const organKinds = new Set(["leaf", "bloom", "bud", "berry", "seedpod"]);

const decodeVec3 = (value: unknown, label: string) => {
  const record = asRecord(value, label);
  return {
    x: asGeometryNumber(record.x, `${label}.x`),
    y: asGeometryNumber(record.y, `${label}.y`),
    z: asGeometryNumber(record.z, `${label}.z`),
  };
};

const decodeBranch = (value: unknown, index: number): Branch => {
  const record = asRecord(value, `branches[${index}]`);
  const parentId = record.parentId;
  if (parentId !== null && typeof parentId !== "string") throw new TypeError(`branches[${index}].parentId must be string or null`);
  if (!Array.isArray(record.points) || !Array.isArray(record.restLengths)) {
    throw new TypeError(`branches[${index}] points/restLengths must be arrays`);
  }
  const kind = asString(record.kind, `branches[${index}].kind`) as Branch["kind"];
  if (!branchKinds.has(kind)) throw new TypeError(`branches[${index}].kind is unsupported`);
  return {
    id: asString(record.id, `branches[${index}].id`),
    label: asString(record.label, `branches[${index}].label`),
    kind,
    parentId,
    parentDistance: asGeometryNumber(record.parentDistance, `branches[${index}].parentDistance`),
    points: record.points.map((point, pointIndex) => decodeVec3(point, `branches[${index}].points[${pointIndex}]`)),
    restLengths: record.restLengths.map((length, lengthIndex) => asGeometryNumber(length, `branches[${index}].restLengths[${lengthIndex}]`)),
    activeLength: asGeometryNumber(record.activeLength, `branches[${index}].activeLength`),
    radius: asGeometryNumber(record.radius, `branches[${index}].radius`),
    stiffness: asGeometryNumber(record.stiffness, `branches[${index}].stiffness`),
    referenceNormal: decodeVec3(record.referenceNormal, `branches[${index}].referenceNormal`),
    active: asBoolean(record.active, `branches[${index}].active`),
  };
};

const decodeOrgan = (value: unknown, index: number): Organ => {
  const record = asRecord(value, `organs[${index}]`);
  const kind = asString(record.kind, `organs[${index}].kind`) as Organ["kind"];
  if (!organKinds.has(kind)) throw new TypeError(`organs[${index}].kind is unsupported`);
  return {
    id: asString(record.id, `organs[${index}].id`),
    kind,
    branchId: asString(record.branchId, `organs[${index}].branchId`),
    distance: asGeometryNumber(record.distance, `organs[${index}].distance`),
    spin: asGeometryNumber(record.spin, `organs[${index}].spin`),
    scale: asGeometryNumber(record.scale, `organs[${index}].scale`),
    active: asBoolean(record.active, `organs[${index}].active`),
  };
};

export const fromCanonicalPlantGraph = (value: unknown): PlantGraph => {
  const record = asRecord(value, "plant graph");
  if (record.schemaVersion !== SCHEMA_VERSION && record.schemaVersion !== 2) throw new TypeError(`Unsupported schemaVersion ${String(record.schemaVersion)}`);
  const generatorVersion = asString(record.generatorVersion, "generatorVersion");
  if (!isSupportedGeneratorVersion(generatorVersion)) {
    throw new TypeError(`Unsupported generatorVersion ${generatorVersion}`);
  }
  if (!Array.isArray(record.branches) || !Array.isArray(record.organs)) {
    throw new TypeError("branches and organs must be arrays");
  }
  countPlantImportRecords(record);
  const seed = asSeed(record.seed);
  const branches = record.branches.map(decodeBranch);
  const organs = record.organs.map(decodeOrgan);
  if (new Set(branches.map(({ id }) => id)).size !== branches.length) throw new TypeError("branch IDs must be unique");
  if (new Set(organs.map(({ id }) => id)).size !== organs.length) throw new TypeError("organ IDs must be unique");
  const graph: PlantGraph = {
    schemaVersion: record.schemaVersion,
    generatorVersion,
    id: asString(record.id, "id"),
    seed,
    rootBranchId: asString(record.rootBranchId, "rootBranchId"),
    branches: new Map(branches.map((branch) => [branch.id, branch])),
    organs: new Map(organs.map((organ) => [organ.id, organ])),
  };
  const specimen = readSpecimen(graph, record.specimen);
  if (specimen) graph.specimen = specimen;
  return graph;
};

export const deserializePlantGraph = (input: string | unknown): PlantGraph =>
  fromCanonicalPlantGraph(typeof input === "string" ? JSON.parse(input) : input);
