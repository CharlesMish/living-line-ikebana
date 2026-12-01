import { supportsWallShadow } from "../presentation/photoShadowWall.ts";
import { neutralPhotoAdjustments, validatePhotoAdjustments, type PhotoAdjustments } from "../presentation/photoAdjustments.ts";
import { validateBotanicalTones, type BotanicalTones } from "../presentation/botanicalTones.ts";
import { validatePhotoLighting, validatePhotoLightDirection, type PhotoLightingId, type PhotoLightDirection } from "../presentation/photoLighting.ts";
import { ORIGINAL_VESSEL, VESSEL_PROFILES } from "../study/vesselProfiles.ts";
import { VESSEL_COLORS, VESSEL_FINISHES } from "../study/vesselAppearance.ts";
import { PHOTO_BACKDROPS, PHOTO_PERCHES, type PhotoBackdrop, type PhotoFormat, type PhotoPerch } from "../presentation/photoStage.ts";

/** Versioned presentation envelope. Botanical schema stays unchanged.
 * v2 makes old readers refuse enhanced scenes instead of discarding their look. */
export interface SceneSettings {
  sceneVersion: 1 | 2;
  layoutId: string;
  colorId: string;
  finishId: string;
  backdropId: PhotoBackdrop;
  perchId: PhotoPerch;
  photoFormat: PhotoFormat;
  stemFibers: boolean;
  botanicalTones?: BotanicalTones;
  photoAdjustments?: PhotoAdjustments;
  photoLighting?: PhotoLightingId;
  photoWallShadow?: true;
  photoLightDirection?: PhotoLightDirection;
}
export const DEFAULT_SCENE: SceneSettings = {
  sceneVersion: 1, layoutId: "original", colorId: "sand", finishId: "glaze",
  backdropId: "paper", perchId: "ground", photoFormat: "landscape", stemFibers: false,
};
export function validateScene(value: unknown): SceneSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid saved scene.");
  const s = value as SceneSettings;
  const keys = ["sceneVersion", "layoutId", "colorId", "finishId", "backdropId", "perchId", "photoFormat", "stemFibers", "botanicalTones", "photoAdjustments", "photoLighting", "photoLightDirection", "photoWallShadow"];
  if (Object.keys(s).some(key => !keys.includes(key))) throw new Error("This saved scene cannot be opened.");
  if (![1, 2].includes(s.sceneVersion)
    || (s.sceneVersion === 1 && (Object.hasOwn(s, "botanicalTones") || Object.hasOwn(s, "photoAdjustments") || Object.hasOwn(s, "photoLighting") || Object.hasOwn(s, "photoLightDirection") || Object.hasOwn(s, "photoWallShadow")))
    || (Object.hasOwn(s, "photoWallShadow") && (s.photoWallShadow !== true || !supportsWallShadow(s.backdropId)))
    || !VESSEL_PROFILES.some(p => p.id === s.layoutId)
    || !VESSEL_COLORS.some(c => c.id === s.colorId) || !VESSEL_FINISHES.some(f => f.id === s.finishId)
    || !PHOTO_BACKDROPS.some(b => b.id === s.backdropId)
    || !PHOTO_PERCHES.some(perch => perch.id === s.perchId)
    || !["landscape", "portrait", "square"].includes(s.photoFormat)
    || typeof s.stemFibers !== "boolean") throw new Error("This saved scene cannot be opened.");
  const botanicalTones = validateBotanicalTones(s.botanicalTones);
  return { sceneVersion: s.sceneVersion, layoutId: s.layoutId, colorId: s.colorId, finishId: s.finishId,
    backdropId: s.backdropId, perchId: s.perchId, photoFormat: s.photoFormat, stemFibers: s.stemFibers,
    ...(botanicalTones ? { botanicalTones } : {}),
    ...(s.photoWallShadow ? {photoWallShadow: true} : {}),
    ...(Object.hasOwn(s, "photoAdjustments") ? { photoAdjustments: validatePhotoAdjustments(s.photoAdjustments) } : {}),
    ...(Object.hasOwn(s, "photoLighting") ? { photoLighting: validatePhotoLighting(s.photoLighting) } : {}),
    ...(Object.hasOwn(s, "photoLightDirection") ? { photoLightDirection: validatePhotoLightDirection(s.photoLightDirection) } : {}) };
}
export function sceneProfile(scene?: SceneSettings) {
  return VESSEL_PROFILES.find(p => p.id === scene?.layoutId) ?? ORIGINAL_VESSEL;
}

/** New recipes need v2 so older clients refuse instead of losing the finish. */
export function withPhotoAdjustments(scene: SceneSettings, recipe: PhotoAdjustments): SceneSettings {
  const value = validatePhotoAdjustments(recipe), next = { ...scene };
  if (neutralPhotoAdjustments(value)) delete next.photoAdjustments;
  else { next.sceneVersion = 2; next.photoAdjustments = value; }
  return validateScene(next);
}

/** Explicit color edits upgrade only when needed; existing v2 scenes stay v2. */
export function withBotanicalTones(scene: SceneSettings, value?: BotanicalTones): SceneSettings {
  const botanicalTones = validateBotanicalTones(value);
  const { botanicalTones: _previous, ...rest } = scene;
  return validateScene({ ...rest, sceneVersion: botanicalTones ? 2 : scene.sceneVersion,
    ...(botanicalTones ? { botanicalTones } : {}) });
}

/** Studio is the historical default. A named lighting recipe travels with a kept photo. */
export function withPhotoLighting(scene: SceneSettings, value?: PhotoLightingId, placement: PhotoLightDirection | undefined = scene.photoLightDirection): SceneSettings {
  const photoLighting = validatePhotoLighting(value);
  const direction = validatePhotoLightDirection(placement);
  const { photoLighting: _previous, photoLightDirection: _previousDirection, ...rest } = scene;
  return validateScene({ ...rest, sceneVersion: photoLighting === "studio" && direction === "preset" ? scene.sceneVersion : 2,
    ...(photoLighting === "studio" ? {} : { photoLighting }),
    ...(direction === "preset" ? {} : { photoLightDirection: direction }) });
}

/** Opted-in room dressing is saved only for walls that can receive it. */
export function withPhotoWallShadow(scene: SceneSettings, enabled: boolean): SceneSettings {
  const { photoWallShadow: _previous, ...rest } = scene;
  return validateScene(enabled && supportsWallShadow(scene.backdropId)
    ? {...rest, sceneVersion: 2, photoWallShadow: true} : rest);
}
