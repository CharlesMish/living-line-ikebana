import * as THREE from "three";
import { fromCanonicalPlantGraph } from "../core/serialization.ts";
import type { CanonicalPlantGraph } from "../core/types.ts";
import type { BotanicalTones } from "./botanicalTones.ts";
import { ThreeStudio } from "./ThreeStudio.ts";

/** One small offscreen canvas for the sheet. The working view is never
 * moved, captured or resized. Discard pictures when their offers go away. */
export class FlowerPortraits {
  private renderer?: THREE.WebGLRenderer;
  private readonly cache = new WeakMap<CanonicalPlantGraph, Map<string, string>>();

  picture(offer: CanonicalPlantGraph, degrees: number, tones?: BotanicalTones) {
    const view = degrees + "/" + (tones?.["blossom-spray"] ?? "natural");
    const cached = this.cache.get(offer) ?? new Map<string, string>();
    if (cached.has(view)) return cached.get(view)!;
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      this.renderer.setSize(400, 510);
    }
    const display = ThreeStudio.createDisplayGroup([fromCanonicalPlantGraph(offer)], { botanicalTones: tones });
    const plant = display.group.getObjectByName("plant:" + offer.id)!;
    const parent = plant.parent!;
    try {
      const scene = new THREE.Scene();
      const key = new THREE.DirectionalLight(0xfff3d8, 3);
      const fill = new THREE.DirectionalLight(0xcddce0, .8);
      key.position.set(-3.2,8,4.4);
      fill.position.set(6,4,-5);
      scene.add(plant, new THREE.HemisphereLight(0xfffaec,0x657064,1.95), key, fill);
      // The study reference starts at 15 degrees. Keep the foot, height
      // and scale fixed across all candidates and all three views.
      const angle = (degrees + 15) * Math.PI / 180;
      const camera = new THREE.OrthographicCamera(-2.6, 2.6, 6.25, -.38, .01, 55);
      camera.position.set(12*Math.sin(angle),2.1,12*Math.cos(angle));
      camera.lookAt(0,0,0);
      this.renderer.render(scene, camera);
      const png = this.renderer.domElement.toDataURL();
      cached.set(view, png);
      this.cache.set(offer, cached);
      return png;
    } finally {
      parent.add(plant);
      display.dispose();
    }
  }

  dispose() {
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.renderer = undefined;
  }
}
