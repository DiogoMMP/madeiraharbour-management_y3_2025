import * as THREE from 'three';
import { ModelLoaderService } from '../model-loader.service';

/**
 * Create ocean plane using textures and return mesh (centered at 0, y lowered).
 */
export async function createWater(gw: number, gl: number, models?: ModelLoaderService): Promise<THREE.Mesh> {
  // Texture paths
  const oceanTexturePaths = {
    color: '/textures/Water/color.jpg',
    normal: '/textures/Water/closeup-pool-water-texture.jpg',
    roughness: '/textures/Water/close-up-turquoise-pink-foam.jpg',
    displacement: '/textures/Water/displacement.jpg'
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

    // Smaller repeat for cleaner look, no visible squares
    const oceanRepeat = new THREE.Vector2(8, 8);
    [oceanColorTex, oceanNormalTex, oceanRoughnessTex, oceanDispTex].forEach((t, index) => {
      if (!t) return;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;

      // Different repeat values for each texture to break patterns
      const variationFactor = 0.8 + Math.random() * 0.4; // 0.8 to 1.2
      t.repeat.set(
        oceanRepeat.x * variationFactor,
        oceanRepeat.y * variationFactor
      );

      // Random offset to break rectangular patterns
      t.offset.set(Math.random(), Math.random());

      // Slight rotation for more organic look (only for normal and displacement)
      if (index === 1 || index === 3) {
        t.rotation = Math.random() * 0.3 - 0.15; // -0.15 to 0.15 radians
        t.center.set(0.5, 0.5);
      }

      // Better filtering for smoother textures
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 16; // Maximum anisotropic filtering for cleaner look
      t.needsUpdate = true;
    });
  } catch (e) {
    console.warn('[3D][water] failed to load ocean textures', e);
  }

  // Single wide water covering both sides of polygon
  const waterMargin = 2000;
  const waterWidth = gw + waterMargin + 4800; // Full width including left extensions
  const waterLength = gl + 900 + waterMargin ;
  const subdivisions = 150; // Reduced for smoother appearance, less visible squares

  const oceanGeometry = new THREE.PlaneGeometry(waterWidth, waterLength, subdivisions, subdivisions);

  const oceanMaterial = new THREE.MeshStandardMaterial({
    map: oceanColorTex,
    normalMap: oceanNormalTex,
    roughnessMap: oceanRoughnessTex,
    displacementMap: oceanDispTex,
    displacementScale: oceanDispTex ? 40.0 : 0.0, // Increased for more pronounced waves
    displacementBias: -50.0, // Offset to create wave valleys
    color: 0x1e5a8a,
    opacity: 0.85,
    transparent: true,
    metalness: 0.3, // High metalness for strong sun reflections (like a mirror)
    roughness: 0.1, // Very low roughness for shiny, reflective surface
    side: THREE.DoubleSide,
    normalScale: new THREE.Vector2(2.5, 2.5), // Increased for stronger wave normals
    depthWrite: false,
  });

  const oceanMesh = new THREE.Mesh(oceanGeometry, oceanMaterial);
  oceanMesh.rotation.x = -Math.PI / 2;
  // Position water on right side: center at X=gw/4, Z centered on full polygon extent
  const xOffset = gw + 1000; // Center of right half
  const zOffset = 450; // Center between -gl/2-900 and gl/2 (average)
  oceanMesh.position.set(-xOffset, -35, zOffset);
  oceanMesh.receiveShadow = true;
  (oceanMesh as any).userData = { kind: 'ocean' };
  return oceanMesh;
}

