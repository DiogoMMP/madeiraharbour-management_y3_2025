import { Injectable } from '@angular/core';
import * as THREE from 'three';
import { DEFAULT_LIGHTING_CONFIG, LightingConfig } from '../../config/lighting-config';

@Injectable({ providedIn: 'root' })
export class LightingService {
  private config: LightingConfig = DEFAULT_LIGHTING_CONFIG;

  // Keep track of helper that we add so a caller can later remove it if config toggles
  private keyHelper?: THREE.DirectionalLightHelper;

  /**
   * Configure the renderer for shadows if enabled by config.
   */
  configureRenderer(renderer: THREE.WebGLRenderer) {
    if (!this.config.shadows.enabled) return;
    renderer.shadowMap.enabled = true;
    if (this.config.shadows.mapType) {
      renderer.shadowMap.type = this.config.shadows.mapType;
    }
    // Make sure shadow map updates are allowed and force a first update in case the scene was created after renderer init
    try {
      renderer.shadowMap.autoUpdate = true as any;
      (renderer.shadowMap as any).needsUpdate = true;
    } catch {}
    console.log('[3D][lighting] Renderer shadow map configured:', {
      enabled: renderer.shadowMap.enabled,
      type: renderer.shadowMap.type,
      autoUpdate: (renderer.shadowMap as any).autoUpdate
    });
  }

  /**
   * Update lighting config at runtime (e.g., enable/disable helpers or shadows).
   */
  setConfig(config: Partial<LightingConfig>) {
    this.config = { ...this.config, ...config };
  }

  /**
   * Add a basic set of lights to the scene to provide overall visibility.
   * Optionally adds DirectionalLightHelper when enabled via config.
   */
  addDefaultLights(scene: THREE.Scene): THREE.Light[] {
    const lights: THREE.Light[] = [];

    const ambient = new THREE.AmbientLight(this.config.ambient.color, this.config.ambient.intensity);
    scene.add(ambient); lights.push(ambient);

    const hemi = new THREE.HemisphereLight(
      this.config.hemisphere.skyColor,
      this.config.hemisphere.groundColor,
      this.config.hemisphere.intensity
    );
    scene.add(hemi); lights.push(hemi);

    const key = new THREE.DirectionalLight(this.config.directionalKey.color, this.config.directionalKey.intensity);
    key.position.set(
      this.config.directionalKey.position.x,
      this.config.directionalKey.position.y,
      this.config.directionalKey.position.z
    );

    if (this.config.shadows.enabled) {
      key.castShadow = true;
      key.shadow.mapSize.set(this.config.shadows.mapSize, this.config.shadows.mapSize);
      key.shadow.bias = this.config.shadows.bias;
      key.shadow.normalBias = this.config.shadows.normalBias;
      key.shadow.camera.near = this.config.shadows.near;
      key.shadow.camera.far = this.config.shadows.far;
      const b = this.config.shadows.cameraBounds;
      (key.shadow.camera as THREE.OrthographicCamera).left = -b;
      (key.shadow.camera as THREE.OrthographicCamera).right = b;
      (key.shadow.camera as THREE.OrthographicCamera).top = b;
      (key.shadow.camera as THREE.OrthographicCamera).bottom = -b;
      // Set shadow radius for softer, more realistic shadows (PCFSoftShadowMap)
      try { (key.shadow as any).radius = 3; } catch {}
      // Ensure projection matrix is recalculated and shadow map will be updated
      try { (key.shadow.camera as any).updateProjectionMatrix(); } catch {}
      try { (key.shadow as any).needsUpdate = true; } catch {}
      console.log('[3D][lighting] Key light shadow configured:', {
        mapSize: this.config.shadows.mapSize,
        bias: this.config.shadows.bias,
        normalBias: this.config.shadows.normalBias,
        cameraBounds: b,
        radius: 3
      });
    }
    scene.add(key); lights.push(key);

    // Add optional helper for key light
    if (this.config.showDirectionalHelper) {
      this.keyHelper = new THREE.DirectionalLightHelper(key, 25);
      scene.add(this.keyHelper);
    }

    return lights;
  }

  /**
   * Remove helper from the scene if it exists. Useful if toggling the config off.
   */
  removeHelper(scene: THREE.Scene) {
    if (this.keyHelper) {
      scene.remove(this.keyHelper);
      this.keyHelper.dispose?.();
      this.keyHelper = undefined;
    }
  }
}
