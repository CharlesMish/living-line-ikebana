import * as THREE from "three";
import type { PhotoBackdrop } from "./photoStage.ts";

/** Painted landscape and transparent output are never vertical room surfaces. */
export function supportsWallShadow(id: PhotoBackdrop): boolean {
  return id !== "hills" && id !== "garden" && id !== "transparent";
}

/** A real, front-facing receiver. Only the existing key casts it. The
 * authored finish remains legible under the shadows; the wall never casts a
 * shadow of its own or clips a reverse view. It borrows, never owns, the paint. */
export function createPhotoShadowWall(color: number, paint?: THREE.Texture) {
  const material = new THREE.ShadowMaterial({ color, transparent: false, toneMapped: false, fog: false });
  material.customProgramCacheKey = () => paint ? "near-painted-wall-v1" : "near-plain-wall-v1";
  material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec2 vWallPosition;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWallPosition = position.xy;");
    let finish = "color";
    if (paint) {
      shader.uniforms.wallPaint = {value: paint};
      shader.fragmentShader = "uniform sampler2D wallPaint;\nvarying vec2 vWallPosition;\n" + shader.fragmentShader;
      // Mirrored repeat without changing the borrowed background sampler.
      // One panel covers the width of a furnished stage; its grain stays put
      // as the camera moves. Closer crops reveal the existing brushwork.
      finish = "texture2D(wallPaint, 1.0 - abs(2.0 * fract(vWallPosition / 24.0 + vec2(.26,.16)) - 1.0)).rgb";
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      "gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );",
      "gl_FragColor = vec4(" + finish + " * mix(0.58, 1.0, getShadowMask()), 1.0);");
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(112, 64).translate(0,32,0), material);
  mesh.name = "photo-near-wall"; mesh.receiveShadow = true;
  return mesh;
}

/** Back edge of every actual caster; hidden pick/selection meshes don't
 * widen the room. Work is limited to stage or graph changes while opted in. */
export function shadowWallPlaneZ(supportMinZ: number, subjects: THREE.Object3D): number {
  let z = supportMinZ;
  const box = new THREE.Box3();
  subjects.updateWorldMatrix(true, true);
  subjects.traverseVisible(part => {
    if (!(part instanceof THREE.Mesh) || !part.castShadow || !part.geometry.attributes.position?.count) return;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    z = Math.min(z, box.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld).min.z);
  });
  return z - .13;
}
