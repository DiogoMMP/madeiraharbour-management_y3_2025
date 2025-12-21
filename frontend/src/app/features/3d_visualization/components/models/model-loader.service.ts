// Purpose: Helper service to load GLTF models and textures for 3D scene objects.

import { Injectable } from '@angular/core';
import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

@Injectable({ providedIn: 'root' })
export class ModelLoaderService {
  private loader = new GLTFLoader();
  private textureLoader = new THREE.TextureLoader();

  async loadModel(path: string, scale = 1): Promise<THREE.Object3D> {
    const gltf: GLTF = await this.loader.loadAsync(path);
    const root = gltf.scene || new THREE.Group();
    const clone = root.clone(true);
    clone.scale.setScalar(scale);
    // Normalize materials but avoid forcing transparent flag or side changes that may break shadows.
    // Preserve existing shadow flags on meshes (do not override castShadow/receiveShadow here).
    clone.traverse((obj: any) => {
      if (obj.isMesh) {
        // Force meshes to cast and receive shadows so models participate in scene lighting/shadows
        try { obj.castShadow = true; } catch {}
        try { obj.receiveShadow = true; } catch {}
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            try {
              // Do not force material.side; preserve what the model specified.

              // Always ensure materials participate in depth testing and writing so occlusion and shadow maps work
              try { (m as any).depthTest = true; } catch {}
              try { (m as any).depthWrite = true; } catch {}

              // If material has an alpha map or the texture filename indicates alpha (PNG), add an alphaTest
              try {
                const map = (m as any).map;
                const alphaMapPresent = !!(m.alphaMap);
                let mapIsPng = false;
                if (map && map.image) {
                  const src = String(map.image.currentSrc || map.image.src || '');
                  if (src.toLowerCase().endsWith('.png')) mapIsPng = true;
                }
                if (alphaMapPresent || mapIsPng) {
                  // Use cutout alpha to avoid blended sorting issues; preserve m.transparent as the model set it
                  try { if (typeof (m as any).alphaTest === 'undefined' || (m as any).alphaTest === 0) (m as any).alphaTest = 0.5; } catch {}
                  // Keep depthWrite=true so the mesh participates in shadow maps
                }
              } catch {}

              // Ensure any updates are applied on next render
              try { (m as any).needsUpdate = true; } catch {}
            } catch {}
          }
        }
      }
    });
    // Debug: summarize normalized materials to help troubleshooting in browser console
    try {
      const mats: any[] = [];
      clone.traverse((n: any) => {
        if (n.isMesh && n.material) {
          const arr = Array.isArray(n.material) ? n.material : [n.material];
          for (const m of arr) {
            if (!m) continue;
            mats.push({
              uuid: (m as any).uuid,
              name: (m as any).name || null,
              transparent: (m as any).transparent,
              alphaTest: (m as any).alphaTest,
              depthTest: (m as any).depthTest,
              depthWrite: (m as any).depthWrite,
              mapSrc: m && m.map && m.map.image ? (m.map.image.currentSrc || m.map.image.src || null) : null
            });
          }
        }
      });
      try { console.log('[3D][models] loadModel materials summary for', path, mats); } catch {}
    } catch {}
    return clone;
  }

  async getTexture(path: string): Promise<THREE.Texture> {
    try {
      console.log('[3D][models] getTexture requesting:', path);
      const tex = await this.textureLoader.loadAsync(path);
      try { console.log('[3D][models] getTexture loaded:', path, (tex as any).image?.src || null); } catch {}
      return tex;
    } catch (err) {
      console.warn('[3D][models] getTexture failed to load:', path, err);
      throw err;
    }
  }
}
