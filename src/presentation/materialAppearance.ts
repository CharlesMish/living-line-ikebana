import { FRUIT_OFFSET, FRUIT_RADIUS } from "../core/berryTwigV2.ts";
import type { BranchKind } from "../core/types.ts";
import type { BloomForm, FanLeafDraw, LeafForm } from "./botanicalGeometry.ts";

/** Rebuildable appearance keyed by the durable generator version, never topology
 * heuristics (a trunk may be green). No construction or bend settings live here.
 */
export interface MaterialAppearance {
  readonly branchColors: Readonly<Record<BranchKind, number>>;
  readonly stemRoughness: number;
  readonly leaf: Readonly<{
    form: LeafForm | "needle-tuft"; color: number; veinColor: number; roughness: number;
    hitRadius: number; hitCenterY: number;
    /** Use only the exact visible surfaces for deeply notched new blades. */
    surfacePicking?: boolean;
    /**
     * Foliage-fan only. Omitted means the shared elliptic blade.
     * `spray` and `separated` are presentation draws; they do not change the graph.
     */
    profile?: FanLeafDraw;
  }>;
  readonly bloom: Readonly<{
    form: BloomForm; color: number; roughness: number; hitRadius: number;
    /** Offset along the organ's local supporting tangent. Existing forms stay at 0. */
    hitCenterY?: number;
    /** Green bell attachment blending into the corolla; appearance only. */
    collarColor?: number;
    /**
     * Tufted blooms only. Breaks exact eight-fold repetition in the instance
     * matrices. Omitted blooms stay evenly spaced. Does not change the graph.
     */
    tuftScatter?: Readonly<{ azimuth: number; scale: number; tilt: number }>;
  }>;
  /** Present only when a generator's `bud` organs are furled young leaves. They
   * take the leaf colour role, and their exact visible surface owns acquisition.
   * Omitted keeps the original flower-bud sphere. */
  readonly bud?: Readonly<{ form: "furled-leaf"; roughness: number }>;
  /** Papery dried fruit partitions. Exact visible surfaces own acquisition. */
  readonly seedpod?: Readonly<{ color: number; rimColor: number; roughness: number }>;
  /** Present only for a generator that emits berry organs. One sphere per organ. */
  readonly berry?: Readonly<{
    color: number;
    roughness: number;
    radius: number;
    hitRadius: number;
    /** Center along local +Y, the supporting tangent, so the fruit sits past the stem tip. */
    centerY: number;
  }>;
}

// Elliptic blades run from local Y -0.115 to 0.609. Center acquisition on
// the blade, rather than its attachment, so the visible tip stays pickable.
const ellipticLeafHit = Object.freeze({ hitRadius: 0.37, hitCenterY: 0.247 });

const flowering: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x4e3529, lateral: 0x5e3f30,
    twig: 0x6d4934, pedicel: 0x687551, petiole: 0x53704d }),
  stemRoughness: 0.88,
  leaf: Object.freeze({ form: "elliptic", color: 0x56755a, veinColor: 0x819260,
    roughness: 0.78, ...ellipticLeafHit }),
  // Include the petal tips inside the faceted acquisition mesh, not only its
  // ideal sphere radius (the ten-sided mesh has a slightly smaller envelope).
  bloom: Object.freeze({ form: "cupped", color: 0xe2a0a4, roughness: 0.74, hitRadius: 0.6 }),
});
const leafy: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x69804b, lateral: 0x69804b,
    twig: 0x7b8e56, pedicel: 0x77874d, petiole: 0x7b8e56 }),
  stemRoughness: 0.69,
  leaf: Object.freeze({ form: "lanceolate", color: 0x466b44, veinColor: 0x83965c,
    roughness: 0.62, hitRadius: 0.56, hitCenterY: 0.5 }),
  bloom: flowering.bloom,
});
const bare: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x3c322c, lateral: 0x4a3c33,
    twig: 0x574538, pedicel: 0x5c4a3c, petiole: 0x5c4a3c }),
  stemRoughness: 0.94,
  leaf: flowering.leaf,
  bloom: flowering.bloom,
});
const singleFlower: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x5c7048, lateral: 0x5c7048,
    twig: 0x6a7d52, pedicel: 0x6d8454, petiole: 0x6a7d52 }),
  stemRoughness: 0.64,
  leaf: Object.freeze({ form: "elliptic", color: 0x4d6848, veinColor: 0x8a9a62,
    roughness: 0.7, ...ellipticLeafHit }),
  bloom: Object.freeze({ form: "open-cup", color: 0xf0d2ae, roughness: 0.72, hitRadius: 0.7 }),
});
const reed: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x4e6240, lateral: 0x4e6240,
    twig: 0x5d704c, pedicel: 0x5d704c, petiole: 0x5d704c }),
  stemRoughness: 0.8,
  // No leaves or blooms are generated. The record still requires both slots.
  leaf: flowering.leaf,
  bloom: flowering.bloom,
});
const flowerVolume: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x3f5a40, lateral: 0x4a6648,
    twig: 0x567252, pedicel: 0x5d7a52, petiole: 0x567252 }),
  stemRoughness: 0.72,
  leaf: Object.freeze({ form: "elliptic", color: 0x3d5a42, veinColor: 0x7d8f58,
    roughness: 0.7, ...ellipticLeafHit }),
  bloom: Object.freeze({
    form: "tufted", color: 0xc45d7a, roughness: 0.58, hitRadius: 0.56,
    // Small scatter so an orbit does not strobe a perfect gear. The head stays dense.
    tuftScatter: Object.freeze({ azimuth: 0.08, scale: 0.04, tilt: 0.035 }),
  }),
});
const blossomSpray: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x7d9a55, lateral: 0x8aab62,
    twig: 0x8aab62, pedicel: 0x96b56e, petiole: 0x8aab62 }),
  stemRoughness: 0.66,
  // No leaves are generated. The record still requires a leaf slot.
  leaf: flowering.leaf,
  // An open six-petal flower inside the unchanged acquisition envelope.
  bloom: Object.freeze({
    form: "spray-cup", color: 0xf6d0d8, roughness: 0.75, hitRadius: 0.56,
  }),
});
const compactFlower: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x526d4b, lateral: 0x526d4b,
    twig: 0x617b53, pedicel: 0x617b53, petiole: 0x617b53 }),
  stemRoughness: 0.71,
  leaf: Object.freeze({ form: "elliptic", color: 0x436248, veinColor: 0x8b9d66,
    roughness: 0.74, ...ellipticLeafHit }),
  bloom: Object.freeze({
    // Rounder, deeper and 12% wider; its saved organ scale and hit sphere stay exact.
    form: "compact-cup", color: 0xb8667a, roughness: 0.75, hitRadius: 0.56,
  }),
});
const noddingFlower: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x516846, lateral: 0x516846,
    twig: 0x5d7450, pedicel: 0x6a8458, petiole: 0x5d7450 }),
  stemRoughness: 0.7,
  leaf: Object.freeze({ form: "elliptic", color: 0x3e5c44, veinColor: 0x7d945c,
    roughness: 0.7, ...ellipticLeafHit }),
  bloom: Object.freeze({
    form: "bell", color: 0x7d94b8, roughness: 0.56, hitRadius: 0.66, hitCenterY: 0.32,
  }),
});
const berryTwig: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x6a4532, lateral: 0x7b5540,
    twig: 0x7b5540, pedicel: 0x8d684c, petiole: 0x7b5540 }),
  stemRoughness: 0.9,
  // No leaves or blooms are generated. The record still requires both slots.
  leaf: flowering.leaf,
  bloom: flowering.bloom,
  berry: Object.freeze({
    // Lighter than the wood, still a small round accent. Radius stays inside hitRadius.
    color: 0xa63e56, roughness: 0.3, radius: 0.078, hitRadius: 0.145, centerY: 0.055,
  }),
});
const archingTrailer: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x3d6d62, lateral: 0x3d6d62,
    twig: 0x4d7c6a, pedicel: 0x5a8460, petiole: 0x4f7a58 }),
  stemRoughness: 0.58,
  leaf: Object.freeze({ form: "elliptic", color: 0x2f5c48, veinColor: 0x7f9460,
    roughness: 0.66, ...ellipticLeafHit }),
  bloom: flowering.bloom,
});
const fernFrond: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x2c5c45, lateral: 0x347256,
    twig: 0x3d7a5c, pedicel: 0x3d7a5c, petiole: 0x3a7054 }),
  stemRoughness: 0.72,
  // Pinnate blades run along local Y to about 1.12 and about ±0.48 in X.
  // The sphere is centered on that divided surface. No bloom is generated.
  leaf: Object.freeze({
    form: "pinnate", color: 0x7eae62, veinColor: 0xd2e6a0,
    roughness: 0.5, hitRadius: 0.78, hitCenterY: 0.56,
  }),
  bloom: flowering.bloom,
});
const foliageFan: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x7c9a34, lateral: 0x739332,
    twig: 0x86a44a, pedicel: 0x86a44a, petiole: 0x6f8c3c }),
  stemRoughness: 0.64,
  // Deeper than the yellow-green stem so each blade stays readable. `spray` is the
  // accepted outline; `separated` and `shared` stay selectable and use this color.
  leaf: Object.freeze({ form: "elliptic", profile: "spray" as const, color: 0x3e6b38, veinColor: 0xd5e6a6,
    roughness: 0.74, ...ellipticLeafHit }),
  bloom: flowering.bloom,
});
const lobedLeaf: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x655044, lateral: 0x745c4b,
    twig: 0x7a6850, pedicel: 0x7a6850, petiole: 0x7a6850 }),
  stemRoughness: 0.85,
  leaf: Object.freeze({ form: "lobed", color: 0x568348, veinColor: 0x9daf73,
    roughness: 0.66, hitRadius: 0, hitCenterY: 0, surfacePicking: true }),
  bloom: flowering.bloom,
});
const violetSprig: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x52654b, lateral: 0x617354, twig: 0x617354, pedicel: 0x6c805d, petiole: 0x6c805d }),
  stemRoughness: 0.79,
  leaf: Object.freeze({ form: "lobed", color: 0x52714e, veinColor: 0x92a477, roughness: 0.78,
    hitRadius: 0, hitCenterY: 0, surfacePicking: true }),
  bloom: Object.freeze({ form: "violet-floret", color: 0x9984cf, roughness: 0.83, hitRadius: 0.36 }),
});
const indigoSpire: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x566b57, lateral: 0x61745d, twig: 0x61745d, pedicel: 0x667b61, petiole: 0x667b61 }),
  stemRoughness: 0.82,
  leaf: Object.freeze({ form: "lanceolate", color: 0x627d66, veinColor: 0x94a78b, roughness: 0.77,
    hitRadius: 0.56, hitCenterY: 0.5 }),
  bloom: Object.freeze({ form: "indigo-floret", color: 0x6655a6, roughness: 0.87, hitRadius: 0.32, hitCenterY: 0.17 }),
});
const starryPincushion: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x65775a, lateral: 0x718264, twig: 0x718264, pedicel: 0x7a8b6c, petiole: 0x718264 }),
  stemRoughness: 0.84,
  leaf: Object.freeze({ form: "lobed", color: 0x5e7453, veinColor: 0x9da982, roughness: 0.81,
    hitRadius: 0, hitCenterY: 0, surfacePicking: true }),
  bloom: Object.freeze({ form: "starry-head", color: 0xf1ead5, roughness: 0.86, hitRadius: 0.36 }),
});
const silverSeed: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x837052, lateral: 0x9a8261, twig: 0x9a8261, pedicel: 0xac9777, petiole: 0xac9777 }),
  stemRoughness: 0.96,
  leaf: flowering.leaf, bloom: flowering.bloom,
  seedpod: Object.freeze({ color: 0xe0dfce, rimColor: 0xb3a485, roughness: 0.91 }),
});
const parasolLeaf: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x6f8f5c, lateral: 0x86a565, twig: 0x86a565, pedicel: 0x86a565, petiole: 0x6f8f5c }),
  stemRoughness: 0.62,
  // One round blade across local X/Z. Only its real surface and ribs acquire,
  // so the open water around a hovering leaf never grabs it.
  leaf: Object.freeze({ form: "parasol", color: 0x4a7a5a, veinColor: 0x94b680, roughness: 0.66,
    hitRadius: 0, hitCenterY: 0, surfacePicking: true }),
  bloom: flowering.bloom,
  bud: Object.freeze({ form: "furled-leaf", roughness: 0.6 }),
});
const lanternSpray: MaterialAppearance = Object.freeze({
  branchColors: Object.freeze({ trunk: 0x455f3c, lateral: 0x516e46, twig: 0x5c7a4f, pedicel: 0x678556, petiole: 0x56744a }),
  stemRoughness: 0.82,
  leaf: Object.freeze({ form: "lanceolate", color: 0x4c6e42, veinColor: 0x88a771, roughness: 0.78,
    hitRadius: 0.56, hitCenterY: 0.5 }),
  bloom: Object.freeze({ form: "lantern", color: 0xe68a2e, roughness: 0.74, hitRadius: 0.36, hitCenterY: 0.20 }),
});
const petalBellFlower = Object.freeze({
  ...noddingFlower,
  bloom: Object.freeze({ ...noddingFlower.bloom, color: 0x9aaac6, collarColor: 0x5d7450 }),
});
const appearances: Readonly<Record<string, MaterialAppearance>> = Object.freeze({
  "one-branch-v1": flowering,
  "japanese-white-pine-v1": Object.freeze({
    branchColors: Object.freeze({ trunk: 0x645342, lateral: 0x78644f,
      twig: 0x78644f, pedicel: 0x796d56, petiole: 0x796d56 }),
    stemRoughness: 0.94,
    leaf: Object.freeze({ form: "needle-tuft", color: 0x688e78, veinColor: 0x8ca997, roughness: 0.78,
      hitRadius: 0, hitCenterY: 0, surfacePicking: true }),
    bloom: flowering.bloom,
  }),
  "leafy-shoot-v1": leafy,
  "leafy-shoot-v2": Object.freeze({ ...leafy,
    leaf: Object.freeze({ ...leafy.leaf, color: 0x50733b, veinColor: 0x92a85e, surfacePicking: true }),
  }),
  "lobed-leaf-v1": lobedLeaf,
  "violet-sprig-v1": violetSprig,
  "indigo-spire-v1": indigoSpire,
  "starry-pincushion-v1": starryPincushion,
  "starry-pincushion-v2": starryPincushion,
  "silver-seed-v1": silverSeed,
  "silver-seed-v2": Object.freeze({ ...silverSeed,
    seedpod: Object.freeze({ color: 0xdad8c9, rimColor: 0xa58a5f, roughness: .59 }),
  }),
  "parasol-leaf-v1": parasolLeaf,
  "lantern-spray-v1": lanternSpray,
  "lantern-spray-v2": lanternSpray,
  "bare-branch-v1": bare,
  "bare-branch-v2": bare,
  "single-flower-v1": singleFlower,
  "reed-v1": reed,
  "reed-tray-v2": reed,
  "reed-short-v1": reed,
  "reed-tall-v1": reed,
  "broad-blade-v1": Object.freeze({ ...leafy,
    branchColors: Object.freeze({ trunk: 0x63804c, lateral: 0x63804c, twig: 0x63804c, pedicel: 0x63804c, petiole: 0x63804c }),
    leaf: Object.freeze({ ...leafy.leaf, color: 0x426d45, roughness: 0.59 }),
  }),
  "flower-volume-v1": flowerVolume,
  "compact-flower-v1": compactFlower,
  "arching-trailer-v1": archingTrailer,
  "foliage-fan-v1": foliageFan,
  "blossom-spray-v1": blossomSpray,
  "nodding-flower-v1": noddingFlower,
  "berry-twig-v1": berryTwig,
  "berry-twig-v2": Object.freeze({
    ...berryTwig,
    branchColors: Object.freeze({trunk:0x746858,lateral:0x805645,twig:0x885238,pedicel:0x79482d,petiole:0x805645}),
    berry: Object.freeze({color:0xa92022,roughness:.34,radius:FRUIT_RADIUS,hitRadius:.138,centerY:FRUIT_OFFSET}),
  }),
  "fern-frond-v1": fernFrond,
  "fern-frond-v2": fernFrond,
  "fern-frond-v3": Object.freeze({ ...fernFrond,
    branchColors: Object.freeze({ ...fernFrond.branchColors, trunk: 0x778043, petiole: 0x778647 }),
    leaf: Object.freeze({ ...fernFrond.leaf, color: 0x507437, veinColor: 0x96ac5f, surfacePicking: true }),
  }),
  "blossom-spray-v2": blossomSpray,
  "blossom-spray-v3": blossomSpray,
  "nodding-flower-v2": petalBellFlower,
  "nodding-flower-v3": petalBellFlower,
});
export function getMaterialAppearance(generatorVersion: string): MaterialAppearance {
  const appearance = appearances[generatorVersion];
  if (!appearance) throw new Error(`Missing material appearance: ${generatorVersion}`);
  return appearance;
}
