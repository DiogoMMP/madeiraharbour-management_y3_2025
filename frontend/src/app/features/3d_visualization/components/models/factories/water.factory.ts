import * as THREE from 'three';
import { ModelLoaderService } from '../model-loader.service';

/**
 * Create ocean plane using textures and return mesh (centered at 0, y lowered).
 */
export async function createWater(gw: number, gl: number, models?: ModelLoaderService): Promise<THREE.Mesh> {
  // Texture paths
  const oceanTexturePaths = {
    color: '/textures/Water/Ice004_2K-JPG_Color.jpg',
    normal: '/textures/Water/Ice004_2K-JPG_NormalGL.jpg',
    roughness: '/textures/Water/Ice004_2K-JPG_Roughness.jpg',
    displacement: '/textures/Water/Ice004_2K-JPG_Displacement.jpg'
  };

  const texLoader = new THREE.TextureLoader();
  let oceanColorTex: THREE.Texture | undefined;
  let oceanNormalTex: THREE.Texture | undefined;
  let oceanRoughnessTex: THREE.Texture | undefined;
  let oceanDispTex: THREE.Texture | undefined;

  try {
    if (models) {
      try { oceanColorTex = await models.getTexture(oceanTexturePaths.color); } catch {}
      try { oceanNormalTex = await models.getTexture(oceanTexturePaths.normal); } catch {}
      try { oceanRoughnessTex = await models.getTexture(oceanTexturePaths.roughness); } catch {}
      try { oceanDispTex = await models.getTexture(oceanTexturePaths.displacement); } catch {}
    }

    if (!oceanColorTex) { try { oceanColorTex = texLoader.load(oceanTexturePaths.color); } catch {} }
    if (!oceanNormalTex) { try { oceanNormalTex = texLoader.load(oceanTexturePaths.normal); } catch {} }
    if (!oceanRoughnessTex) { try { oceanRoughnessTex = texLoader.load(oceanTexturePaths.roughness); } catch {} }
    if (!oceanDispTex) { try { oceanDispTex = texLoader.load(oceanTexturePaths.displacement); } catch {} }

    const oceanRepeat = new THREE.Vector2(50, 50);
    [oceanColorTex, oceanNormalTex, oceanRoughnessTex, oceanDispTex].forEach(t => {
      if (!t) return;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.copy(oceanRepeat);
      t.needsUpdate = true;
    });
  } catch (e) {
    console.warn('[3D][water] failed to load ocean textures', e);
  }

  const MAX_OCEAN_SIZE = 50000;
  let oceanSize = Math.max(gw, gl) * 10;
  oceanSize = Math.min(oceanSize, MAX_OCEAN_SIZE);
  const subdivisions = oceanSize > 20000 ? 30 : 50;

  const oceanGeometry = new THREE.PlaneGeometry(oceanSize, oceanSize, subdivisions, subdivisions);

  const oceanMaterial = new THREE.MeshStandardMaterial({
    map: oceanColorTex,
    normalMap: oceanNormalTex,
    roughnessMap: oceanRoughnessTex,
    displacementMap: oceanDispTex,
    displacementScale: 0.0,
    color: 0x1e5a8a,
    opacity: 0.9,
    transparent: true,
    metalness: 0.3,
    roughness: 0.1,
    side: THREE.DoubleSide,
    normalScale: new THREE.Vector2(0.8, 0.8),
    depthWrite: false
  });

  const oceanMesh = new THREE.Mesh(oceanGeometry, oceanMaterial);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, -50, 0);
  oceanMesh.receiveShadow = true;
  (oceanMesh as any).userData = { kind: 'ocean' };
  return oceanMesh;
}

