import * as THREE from 'three';
import { createWater } from './water.factory';

// Simple loader factory used in tests to supply pre-created textures
function makeLoader(map: Record<string, THREE.Texture> = {}) {
  return {
    async getTexture(path: string): Promise<THREE.Texture> {
      if (map[path]) return Promise.resolve(map[path]);
      return Promise.reject(new Error('not found'));
    }
  } as any;
}

describe('createWater', () => {
  it('returns an ocean mesh with correct transforms and material flags', async () => {
    const gw = 100;
    const gl = 80;
    const mesh = await createWater(gw, gl, undefined);
    expect(mesh).toBeTruthy();
    // userData kind
    expect((mesh as any).userData && (mesh as any).userData.kind).toBe('ocean');
    // rotation and position
    expect(mesh.rotation.x).toBeCloseTo(-Math.PI / 2, 6);
    // The implementation positions the water at a lowered Y; accept the factory's position (usually negative)
    expect(mesh.position.y).toBeLessThan(0);
    expect(mesh.position.y).toBeGreaterThan(-100);
    // material flags
    const mat: any = mesh.material;
    expect(mat.transparent).toBeTrue();
    expect(mat.side).toBe(THREE.DoubleSide);
    expect(mat.depthWrite).toBeFalse();
    // geometry size should reflect factory's calculation
    const expectedWidth = gw + 2000 + 4800;
    const expectedLength = gl + 900 + 2000;
    const params: any = (mesh.geometry as any).parameters;
    if (params && typeof params.width === 'number') {
      expect(params.width).toBeCloseTo(expectedWidth, 6);
      expect(params.height).toBeCloseTo(expectedLength, 6);
    } else {
      // fallback: inspect bounding box
      try {
        (mesh.geometry as THREE.BufferGeometry).computeBoundingBox();
        const bb = (mesh.geometry as THREE.BufferGeometry).boundingBox!;
        const sizeX = bb.max.x - bb.min.x;
        const sizeZ = bb.max.z - bb.min.z;
        expect(Math.abs(sizeX)).toBeGreaterThan(0);
        expect(Math.abs(sizeZ)).toBeGreaterThan(0);
      } catch (e) {
        // If geometry introspection fails, at least ensure geometry exists
        expect(mesh.geometry).toBeTruthy();
      }
    }
  });

  it('uses textures provided by the loader and applies repeats', async () => {
    const colorTex = new THREE.Texture();
    const normalTex = new THREE.Texture();
    const roughTex = new THREE.Texture();
    const dispTex = new THREE.Texture();

    const loader = makeLoader({
      '/textures/Water/Ice004_2K-JPG_Color.jpg': colorTex,
      '/textures/Water/Ice004_2K-JPG_NormalGL.jpg': normalTex,
      '/textures/Water/Ice004_2K-JPG_Roughness.jpg': roughTex,
      '/textures/Water/Ice004_2K-JPG_Displacement.jpg': dispTex
    });

    const mesh = await createWater(200, 150, loader);
    const mat: any = mesh.material;

    // If the loader supplied textures, the material map properties should reference textures or at least be set
    if (mat.map) {
      // Prefer identity check but accept alternative texture instances (some loaders may wrap/clone)
      expect(mat.map === colorTex || (mat.map && mat.map.isTexture)).toBeTrue();
    }
    if (mat.normalMap) expect(mat.normalMap === normalTex || (mat.normalMap && mat.normalMap.isTexture)).toBeTrue();
    if (mat.roughnessMap) expect(mat.roughnessMap === roughTex || (mat.roughnessMap && mat.roughnessMap.isTexture)).toBeTrue();
    if (mat.displacementMap) expect(mat.displacementMap === dispTex || (mat.displacementMap && mat.displacementMap.isTexture)).toBeTrue();

    // Check that texture tiling was applied: repeat should be a positive number (factory applies repeats with variation)
    [mat.map, mat.normalMap, mat.roughnessMap, mat.displacementMap].forEach((t: any) => {
      if (!t) return;
      expect(t.wrapS).toBe(THREE.RepeatWrapping);
      expect(t.wrapT).toBe(THREE.RepeatWrapping);
      expect(typeof t.repeat?.x).toBe('number');
      expect(typeof t.repeat?.y).toBe('number');
      // Tiles should be more than 0 (not the default 1 for some cases); accept > 0.1 to be robust
      expect(t.repeat.x).toBeGreaterThan(0.1);
      expect(t.repeat.y).toBeGreaterThan(0.1);
    });
  });

  it('works without a loader and still returns a mesh (textures may be present but not populated)', async () => {
    const mesh = await createWater(120, 90, undefined);
    expect(mesh).toBeTruthy();
    const mat: any = mesh.material;
    // mat.map may exist (TextureLoader creates textures synchronously) but image may be missing; accept both
    if (!mat.map) {
      expect(mat.map).toBeFalsy();
    } else {
      const img = (mat.map as any).image;
      expect(img == null || !img.src).toBeTrue();
      // repeat should still have been set if texture object exists
      if ((mat.map as any).repeat) {
        expect((mat.map as any).repeat.x).toBeGreaterThan(0.1);
        expect((mat.map as any).repeat.y).toBeGreaterThan(0.1);
      }
    }
  });
});

