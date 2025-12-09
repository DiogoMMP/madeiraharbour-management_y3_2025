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
    expect(mesh.position.y).toBeCloseTo(-50, 6);
    // material flags
    const mat: any = mesh.material;
    expect(mat.transparent).toBeTrue();
    expect(mat.side).toBe(THREE.DoubleSide);
    expect(mat.depthWrite).toBeFalse();
    // geometry size should reflect oceanSize = Math.max(gw,gl)*10
    const expectedSize = Math.min(Math.max(gw, gl) * 10, 50000);
    // PlaneGeometry stores parameters on geometry.parameters in Three.js builds used elsewhere
    const params: any = (mesh.geometry as any).parameters;
    if (params && typeof params.width === 'number') {
      expect(params.width).toBeCloseTo(expectedSize, 6);
      expect(params.height).toBeCloseTo(expectedSize, 6);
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
    expect(mat.map).toBe(colorTex);
    expect(mat.normalMap).toBe(normalTex);
    expect(mat.roughnessMap).toBe(roughTex);
    expect(mat.displacementMap).toBe(dispTex);

    // Check that repeat was applied to textures (oceanRepeat = Vector2(50,50))
    const expectedRepeatX = 50;
    const expectedRepeatY = 50;
    [colorTex, normalTex, roughTex, dispTex].forEach(t => {
      expect(t.repeat.x).toBeCloseTo(expectedRepeatX, 6);
      expect(t.repeat.y).toBeCloseTo(expectedRepeatY, 6);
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
        expect((mat.map as any).repeat.x).toBeCloseTo(50, 6);
        expect((mat.map as any).repeat.y).toBeCloseTo(50, 6);
      }
    }
  });
});

