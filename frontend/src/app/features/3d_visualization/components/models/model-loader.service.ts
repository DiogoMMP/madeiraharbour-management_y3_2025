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
    clone.traverse((obj: any) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mat = obj.material as THREE.Material & { side?: number };
          if ('side' in mat) mat.side = THREE.FrontSide;
        }
      }
    });
    return clone;
  }

  async getTexture(path: string): Promise<THREE.Texture> {
    return this.textureLoader.loadAsync(path);
  }
}

