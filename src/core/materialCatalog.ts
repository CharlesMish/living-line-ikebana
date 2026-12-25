import { createTrayReed, TRAY_REED } from "./trayReed.ts";
import { createLeafyShootV2 } from "./leafyShootV2.ts";
import { createFernFrondV3 } from "./fernFrondV3.ts";
import { createSilverSeedV2 } from "./silverSeedV2.ts";
import { createBareBranchV2 } from "./bareBranchV2.ts";
import { createBerryTwigV2 } from "./berryTwigV2.ts";
import { createBlossomSprayV3 } from "./blossomSprayV3.ts";
import { BLOSSOM_V3, BARE_V2, BERRY_V2, LEAFY_V2, FERN_V3, SILVER_V2 } from "./specimen.ts";
import { createJapaneseWhitePine, WHITE_PINE_ID, WHITE_PINE_VERSION } from "./japaneseWhitePine.ts";
import { createParasolLeaf, PARASOL_LEAF_VERSION } from "./parasolLeaf.ts";
import { createStarryPincushionV2, STARRY_PINCUSHION_V2_VERSION } from "./starryPincushionV2.ts";
import { createStarryPincushion, STARRY_PINCUSHION_VERSION } from "./starryPincushion.ts";
import { createSilverSeed, SILVER_SEED_VERSION } from "./silverSeed.ts";
import { createLanternSpray, createLanternSprayV2, LANTERN_SPRAY_V2_VERSION, LANTERN_SPRAY_VERSION } from "./lanternSpray.ts";
import { createVioletSprig, VIOLET_SPRIG_VERSION } from "./violetSprig.ts";
import { createIndigoSpire, INDIGO_SPIRE_VERSION } from "./indigoSpire.ts";
import { createBroadBlade, BROAD_BLADE_VERSION } from "./broadBlade.ts";
import { createLobedLeaf, LOBED_LEAF_VERSION } from "./lobedLeaf.ts";
import { createArchingTrailer, ARCHING_TRAILER_VERSION } from "./archingTrailer.ts";
import { createBlossomSpray, BLOSSOM_SPRAY_VERSION } from "./blossomSpray.ts";
import { createFoliageFan, FOLIAGE_FAN_VERSION } from "./foliageFan.ts";
import { createFernFrond, FERN_FROND_VERSION } from "./fernFrond.ts";
import { createFernFrondV2, FERN_FROND_V2_VERSION } from "./fernFrondV2.ts";
import { createBlossomSprayV2, BLOSSOM_SPRAY_V2_VERSION } from "./blossomSprayV2.ts";
import { createNoddingFlowerV2, createNoddingFlowerV3, NODDING_FLOWER_V2_VERSION, NODDING_FLOWER_V3_VERSION } from "./noddingFlowerV2.ts";
import { createNoddingFlower, NODDING_FLOWER_VERSION } from "./noddingFlower.ts";
import { createBerryTwig, BERRY_TWIG_VERSION } from "./berryTwig.ts";
import { createBareBranch, BARE_BRANCH_VERSION } from "./bareBranch.ts";
import { createFlowerVolume, FLOWER_VOLUME_VERSION } from "./flowerVolume.ts";
import { createCompactFlower, COMPACT_FLOWER_VERSION } from "./compactFlower.ts";
import { createFloweringBranch, successfulSeatIdentity } from "./generator.ts";
import { createLeafyShoot, LEAFY_SHOOT_VERSION } from "./leafyShoot.ts";
import { createReed, createShortReed, createTallReed, REED_VERSION, SHORT_REED_VERSION, TALL_REED_VERSION, type ReedSpecimen } from "./reed.ts";
import { createSingleFlower, SINGLE_FLOWER_VERSION } from "./singleFlower.ts";
import type { Vec3 } from "./math.ts";
import { GENERATOR_VERSION, type PlantGraph } from "./types.ts";

export type PlantGenerator = (id: string, seed: number, base: Vec3) => PlantGraph;

/** A durable generator contract that can be referenced by persisted graphs. */
export interface GeneratorDefinition {
  readonly generatorVersion: string;
  readonly generate: PlantGenerator;
}

/** A stable tray/catalog identity that deliberately stays outside PlantGraph. */
export interface MaterialDefinition {
  readonly materialId: string;
  readonly generator: GeneratorDefinition;
}

export type MaterialInsertionPreparation =
  | {
      readonly ok: true;
      readonly material: MaterialDefinition;
      readonly ordinal: number;
      readonly plantId: string;
      readonly seed: number;
      readonly graph: PlantGraph;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "unknown-material"
        | "unsupported-generator-version"
        | "generator-version-mismatch";
      readonly materialId: string;
    };

export type MaterialStudy = "white-pine";
const whitePine = Object.freeze({ materialId: WHITE_PINE_ID, generator: Object.freeze({
  generatorVersion: WHITE_PINE_VERSION, generate: createJapaneseWhitePine,
}) });

const oneBranchV1: GeneratorDefinition = Object.freeze({
  generatorVersion: GENERATOR_VERSION,
  // Preserve the existing generator as the implementation authority for this
  // material and its golden fixture.
  generate: createFloweringBranch,
});

const leafyShootV1: GeneratorDefinition = Object.freeze({
  generatorVersion: LEAFY_SHOOT_VERSION,
  generate: createLeafyShoot,
});

const bareBranchV1: GeneratorDefinition = Object.freeze({
  generatorVersion: BARE_BRANCH_VERSION,
  generate: createBareBranch,
});

const singleFlowerV1: GeneratorDefinition = Object.freeze({
  generatorVersion: SINGLE_FLOWER_VERSION,
  generate: createSingleFlower,
});

const reedV1: GeneratorDefinition = Object.freeze({
  generatorVersion: REED_VERSION,
  generate: createReed,
});

// Additional source stock for one tray identity, never additional tray entries.
const shortReed: MaterialDefinition = Object.freeze({
  materialId: "reed", generator: Object.freeze({ generatorVersion: SHORT_REED_VERSION, generate: createShortReed }),
});
const tallReed: MaterialDefinition = Object.freeze({
  materialId: "reed", generator: Object.freeze({ generatorVersion: TALL_REED_VERSION, generate: createTallReed }),
});

const flowerVolumeV1: GeneratorDefinition = Object.freeze({
  generatorVersion: FLOWER_VOLUME_VERSION,
  generate: createFlowerVolume,
});

const compactFlowerV1: GeneratorDefinition = Object.freeze({
  generatorVersion: COMPACT_FLOWER_VERSION,
  generate: createCompactFlower,
});

const archingTrailerV1: GeneratorDefinition = Object.freeze({
  generatorVersion: ARCHING_TRAILER_VERSION,
  generate: createArchingTrailer,
});

const foliageFanV1: GeneratorDefinition = Object.freeze({
  generatorVersion: FOLIAGE_FAN_VERSION,
  generate: createFoliageFan,
});

const blossomSprayV1: GeneratorDefinition = Object.freeze({
  generatorVersion: BLOSSOM_SPRAY_VERSION,
  generate: createBlossomSpray,
});

const noddingFlowerV1: GeneratorDefinition = Object.freeze({
  generatorVersion: NODDING_FLOWER_VERSION,
  generate: createNoddingFlower,
});

const berryTwigV1: GeneratorDefinition = Object.freeze({
  generatorVersion: BERRY_TWIG_VERSION,
  generate: createBerryTwig,
});

const fernFrondV1: GeneratorDefinition = Object.freeze({
  generatorVersion: FERN_FROND_VERSION,
  generate: createFernFrond,
});

const broadBladeV1: GeneratorDefinition = Object.freeze({ generatorVersion: BROAD_BLADE_VERSION, generate: createBroadBlade });

const fernFrondV2: GeneratorDefinition = Object.freeze({ generatorVersion: FERN_FROND_V2_VERSION, generate: createFernFrondV2 });
const blossomSprayV2: GeneratorDefinition = Object.freeze({ generatorVersion: BLOSSOM_SPRAY_V2_VERSION, generate: createBlossomSprayV2 });
const noddingFlowerV3: GeneratorDefinition = Object.freeze({ generatorVersion: NODDING_FLOWER_V3_VERSION, generate: createNoddingFlowerV3 });
const noddingFlowerV2: GeneratorDefinition = Object.freeze({ generatorVersion: NODDING_FLOWER_V2_VERSION, generate: createNoddingFlowerV2 });

const lobedLeafV1: GeneratorDefinition = Object.freeze({ generatorVersion: LOBED_LEAF_VERSION, generate: createLobedLeaf });

const violetSprigV1: GeneratorDefinition = Object.freeze({ generatorVersion: VIOLET_SPRIG_VERSION, generate: createVioletSprig });
const indigoSpireV1: GeneratorDefinition = Object.freeze({ generatorVersion: INDIGO_SPIRE_VERSION, generate: createIndigoSpire });

const starryPincushionV1: GeneratorDefinition = Object.freeze({ generatorVersion: STARRY_PINCUSHION_VERSION, generate: createStarryPincushion });
const silverSeedV1: GeneratorDefinition = Object.freeze({ generatorVersion: SILVER_SEED_VERSION, generate: createSilverSeed });
const parasolLeafV1: GeneratorDefinition = Object.freeze({ generatorVersion: PARASOL_LEAF_VERSION, generate: createParasolLeaf });
const lanternSprayV2: GeneratorDefinition = Object.freeze({ generatorVersion: LANTERN_SPRAY_V2_VERSION, generate: createLanternSprayV2 });
const lanternSprayV1: GeneratorDefinition = Object.freeze({ generatorVersion: LANTERN_SPRAY_VERSION, generate: createLanternSpray });

// Keep both registries private and immutable. Adding a persistent generator is
// an additive source change here; adding a tray material points it at one of
// those durable generator definitions.
const generatorRegistry: readonly GeneratorDefinition[] = Object.freeze([
  Object.freeze({ generatorVersion: LEAFY_V2, generate: createLeafyShootV2 }),
  Object.freeze({ generatorVersion: FERN_V3, generate: createFernFrondV3 }),
  Object.freeze({ generatorVersion: SILVER_V2, generate: createSilverSeedV2 }),
  Object.freeze({ generatorVersion: BERRY_V2, generate: createBerryTwigV2 }),
  Object.freeze({ generatorVersion: BARE_V2, generate: createBareBranchV2 }),
  whitePine.generator,
  oneBranchV1,
  leafyShootV1,
  bareBranchV1,
  singleFlowerV1,
  reedV1, shortReed.generator, tallReed.generator,
  Object.freeze({ generatorVersion: TRAY_REED, generate: createTrayReed }),
  flowerVolumeV1,
  archingTrailerV1,
  foliageFanV1,
  blossomSprayV1,
  noddingFlowerV1,
  berryTwigV1,
  fernFrondV1,
  fernFrondV2,
  blossomSprayV2,
  Object.freeze({ generatorVersion: BLOSSOM_V3, generate: createBlossomSprayV3 }),
  noddingFlowerV2,
  noddingFlowerV3,
  compactFlowerV1,
  broadBladeV1,
  lobedLeafV1,
  violetSprigV1,
  indigoSpireV1,
  starryPincushionV1,
  Object.freeze({ generatorVersion: STARRY_PINCUSHION_V2_VERSION, generate: createStarryPincushionV2 }),
  silverSeedV1,
  parasolLeafV1,
  lanternSprayV1,
  lanternSprayV2,
]);

/**
 * Established catalog, then the accepted Round 4 cuttings in lane order,
 * then the accepted Phase 2 cuttings in lane order: berry-twig, then
 * fern-frond. The first ten IDs stay in their previous order. Named profiles
 * `reference-pair`, `all-four`, `round3-three`, `round3-palette`,
 * `round4-candidates`, and `round4-palette` do not read this list.
 * `round4-palette` is an explicit copy of the first ten, not this list.
 */
const materialCatalog: readonly MaterialDefinition[] = Object.freeze([
  Object.freeze({ materialId: "flowering-branch", generator: oneBranchV1 }),
  Object.freeze({ materialId: "leafy-shoot", generator: leafyShootV1 }),
  Object.freeze({ materialId: "bare-branch", generator: bareBranchV1 }),
  Object.freeze({ materialId: "single-flower", generator: singleFlowerV1 }),
  Object.freeze({ materialId: "reed", generator: reedV1 }),
  Object.freeze({ materialId: "flower-volume", generator: flowerVolumeV1 }),
  Object.freeze({ materialId: "arching-trailer", generator: archingTrailerV1 }),
  Object.freeze({ materialId: "foliage-fan", generator: foliageFanV1 }),
  Object.freeze({ materialId: "blossom-spray", generator: blossomSprayV2 }),
  Object.freeze({ materialId: "nodding-flower", generator: noddingFlowerV3 }),
  Object.freeze({ materialId: "berry-twig", generator: berryTwigV1 }),
  Object.freeze({ materialId: "fern-frond", generator: fernFrondV2 }),
  Object.freeze({ materialId: "compact-flower", generator: compactFlowerV1 }),
  Object.freeze({ materialId: "broad-blade", generator: broadBladeV1 }),
  Object.freeze({ materialId: "lobed-leaf", generator: lobedLeafV1 }),
  Object.freeze({ materialId: "violet-sprig", generator: violetSprigV1 }),
  Object.freeze({ materialId: "indigo-spire", generator: indigoSpireV1 }),
  Object.freeze({ materialId: "starry-pincushion", generator: starryPincushionV1 }),
  Object.freeze({ materialId: "silver-seed", generator: silverSeedV1 }),
  Object.freeze({ materialId: "parasol-leaf", generator: parasolLeafV1 }),
  Object.freeze({ materialId: "lantern-spray", generator: lanternSprayV2 }),
]);

export function getGeneratorDefinition(generatorVersion: string): GeneratorDefinition | null {
  return generatorRegistry.find((definition) => definition.generatorVersion === generatorVersion) ?? null;
}

export function isSupportedGeneratorVersion(generatorVersion: string): boolean {
  return getGeneratorDefinition(generatorVersion) !== null;
}

const whitePineStudyCatalog = Object.freeze([...materialCatalog, whitePine]);

export function getMaterialDefinitions(study?: MaterialStudy): readonly MaterialDefinition[] {
  return study === "white-pine" ? whitePineStudyCatalog : materialCatalog;
}

export function getMaterialDefinition(materialId: string, study?: MaterialStudy): MaterialDefinition | null {
  return getMaterialDefinitions(study).find((definition) => definition.materialId === materialId) ?? null;
}

/**
 * Creates the one reserved graph that both pointer and keyboard insertion
 * paths use. Material identity remains only in this transient preparation
 * result; the graph persists its generatorVersion, never a materialId.
 */
export function prepareMaterialInsertion(
  materialId: string,
  ordinal: number,
  base: Vec3,
  study?: MaterialStudy,
): MaterialInsertionPreparation {
  const material = getMaterialDefinition(materialId, study);
  if (!material) return { ok: false, reason: "unknown-material", materialId };
  return prepareWithDefinition(material, ordinal, base);
}

export function prepareReedStockInsertion(stock: ReedSpecimen, ordinal: number, base: Vec3): MaterialInsertionPreparation {
  if (stock === "original") return prepareMaterialInsertion("reed", ordinal, base);
  return prepareWithDefinition(stock === "short" ? shortReed : tallReed, ordinal, base);
}

function prepareWithDefinition(material: MaterialDefinition, ordinal: number, base: Vec3): MaterialInsertionPreparation {
  const { materialId } = material;
  if (!isSupportedGeneratorVersion(material.generator.generatorVersion)) {
    return { ok: false, reason: "unsupported-generator-version", materialId };
  }

  const identity = successfulSeatIdentity(ordinal);
  const graph = material.generator.generate(identity.id, identity.seed, base);
  if (graph.generatorVersion !== material.generator.generatorVersion) {
    return { ok: false, reason: "generator-version-mismatch", materialId };
  }

  return {
    ok: true,
    material,
    ordinal,
    plantId: identity.id,
    seed: identity.seed,
    graph,
  };
}
