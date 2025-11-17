import { Injectable } from '@angular/core';
import * as THREE from 'three';

@Injectable({ providedIn: 'root' })
export class LightingService {
  /**
   * Add a basic set of lights to the scene to provide overall visibility:
   * - Ambient: lifts dark areas.
   * - Hemisphere: tints ground and sky differently to add contrast on flat surfaces.
   * - Directional (key): casts shadows from one side.
   * - Directional (fill): reduces harsh contrast from the opposite side.
   *
   * Parameters:
   * - scene: Scene to which the lights will be added.
   *
   * Returns:
   * - Array of lights that were added to the scene.
   */
  addDefaultLights(scene: THREE.Scene): THREE.Light[] {
    const lights: THREE.Light[] = [];

    const ambient = new THREE.AmbientLight(0xffffff, 0.25);
    scene.add(ambient); lights.push(ambient);

    const hemi = new THREE.HemisphereLight(0xb1e1ff, 0x515151, 0.55);
    scene.add(hemi); lights.push(hemi);

    const dirKey = new THREE.DirectionalLight(0xffffff, 0.9);
    dirKey.position.set(400, 700, 300);
    dirKey.castShadow = true;
    dirKey.shadow.mapSize.set(1024, 1024);
    dirKey.shadow.camera.near = 1; dirKey.shadow.camera.far = 4000;
    dirKey.shadow.camera.left = -1500; dirKey.shadow.camera.right = 1500;
    dirKey.shadow.camera.top = 1500; dirKey.shadow.camera.bottom = -1500;
    scene.add(dirKey); lights.push(dirKey);

    const dirFill = new THREE.DirectionalLight(0xffffff, 0.35);
    dirFill.position.set(-500, 300, -400);
    scene.add(dirFill); lights.push(dirFill);

    return lights;
  }
}
