import { PHOTO_COLORS } from "./photoStage.ts";
import { atmosphericBackdropPixel, isAtmosphericBackdrop, backdropTexture, backdropNoise, type AtmosphericBackdrop } from "./atmosphericBackdrops.ts";

export type MaterialWall = "sage" | "clay" | "dusk";
export type PaintedBackdrop = AtmosphericBackdrop | MaterialWall;
export function isPaintedBackdrop(id: string): id is PaintedBackdrop {
  return isAtmosphericBackdrop(id) || id === "sage" || id === "clay" || id === "dusk";
}

/** Soft value noise, used in material coordinates. No botanical seed, clock,
 * lights or camera coordinates: a print uses the very same wall as its preview. */
function field(x: number, y: number, seed: number): number {
  return backdropNoise(x, y, seed) - .5;
}

/** Sage is built from brush passages. Clay has softly burnished float marks.
 * Dusk has a woven grain and unequal, shallow folds. None depicts cast shadows. */
export function paintedBackdropPixel(kind: PaintedBackdrop, u: number, v: number): readonly [number, number, number] {
  if (isAtmosphericBackdrop(kind)) return atmosphericBackdropPixel(kind, u, v);
  let tone: number, warmth = 0;
  if (kind === "sage") {
    const wash = field(u * 5.7, v * 4.2, 37);
    const sweep = v + .13 * u + .04 * Math.sin(7 * u + 3 * v) + .032 * wash;
    const brush = field(u * 3.6, sweep * 14, 82);
    const bristle = field(u * 10, sweep * 66, 63);
    tone = wash * 17 + brush * 18 + bristle * 4 + field(u * 88, v * 88, 81) * 1.5;
    warmth = brush * 3;
  } else if (kind === "clay") {
    const undercoat = field(u * 5.3, v * 4.2, 27);
    const turn = u + .28 * Math.sin(3.7 * v + 1.3) + .24 * v;
    const coat = field(turn * 6, v * 8, 41) + .35 * field(u * 10, v * 10, 50);
    // A short, uneven ridge at the edge of a floated patch, with no dark outline.
    const ridge = Math.exp(-((coat - .11) ** 2) / .005) * Math.max(0, .14 + field(u * 8, v * 8, 90));
    const float = field(u * 8 + .6 * Math.sin(4 * v), v * 31 - 8 * u, 53);
    tone = 16 * undercoat + 11 * coat + 5 * ridge + 4 * float + field(u * 95, v * 95, 23) * 3;
    warmth = 4 * undercoat + 2 * coat;
  } else {
    const selvedge = u + .014 * Math.sin(v * 4.3 + .7) + .007 * v * v;
    const fold = (center: number, width: number) => {
      const t = (selvedge - center) / width;
      return t * Math.exp(-t * t);
    };
    // Broken slubs run mostly along the hanging fabric. A regular orthogonal
    // checker reads as plaid at normal bowl size and moirés in small swatches.
    const warp = field(selvedge * 109 + .24 * Math.sin(v * 9), v * 4.5, 81);
    const weft = field(u * 6.7, v * 86 + .2 * Math.sin(u * 15), 76);
    tone = 19 * fold(.23, .097) - 16 * fold(.76, .14) + 7 * warp + 4.5 * weft + field(u * 103, v * 94, 49) * 1.6;
  }
  // The fogged floor meets the original palette; let the bottom of the sweep
  // reach it quietly rather than putting a seam across the bowl at high angles.
  const edge = Math.max(0, Math.min(1, (v - .39) / .23));
  const fade = 1 - edge * edge * (3 - 2 * edge);
  const hex = PHOTO_COLORS[kind].wall;
  return [((hex >>> 16) & 255) + fade * (tone + warmth), ((hex >>> 8) & 255) + fade * tone, (hex & 255) + fade * (tone - warmth)];
}

export function createPaintedBackdrop(kind: PaintedBackdrop) {
  return backdropTexture(kind, (u, v) => paintedBackdropPixel(kind, u, v));
}
