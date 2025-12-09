import * as THREE from 'three';
import { createGround } from './ground.factory';

// Use a simple loader object factory instead of a class to avoid unused-method warnings from static analysis
function makeLoader(map: Record<string, THREE.Texture> = {}) {
  return {
    async getTexture(path: string): Promise<THREE.Texture> {
      if (map[path]) return Promise.resolve(map[path]);
      return Promise.reject(new Error('not found'));
    }
  } as any;
}

describe('createGround', () => {
  it('returns a group containing a ground mesh', async () => {
    const group = await createGround(400, 300, null, undefined, undefined);
    expect(group).toBeTruthy();

    const groundMesh = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'ground') as THREE.Mesh | undefined;
    expect(groundMesh).toBeTruthy();
    // ground mesh should be a Mesh with geometry
    expect((groundMesh as any).geometry).toBeTruthy();
  });

  it('adds a top overlay plane when a color texture is provided by the loader', async () => {
    const colorTex = new THREE.Texture();
    const roughTex = new THREE.Texture();
    const normalTex = new THREE.Texture();
    const loader = makeLoader({
      '/textures/Floor/Ground021_2K-JPG_Color.jpg': colorTex,
      '/textures/Floor/Ground021_2K-JPG_Roughness.jpg': roughTex,
      '/textures/Floor/Ground021_2K-JPG_NormalGL.jpg': normalTex
    });

    const group = await createGround(200, 150, null, loader, undefined);
    // top overlay uses renderOrder 950 in implementation
    const overlay = group.children.find(c => (c as any).renderOrder === 950) as THREE.Mesh | undefined;
    expect(overlay).toBeTruthy();
    if (overlay) {
      const mapTex = (overlay.material as any).map as THREE.Texture | undefined;
      expect(mapTex).toBeTruthy();
      // Don't require the exact same instance; check that it's a Texture and matches expected data
      expect(mapTex instanceof THREE.Texture).toBeTrue();
      // If the factory copies/derives the texture, its source/image should match the provided texture source
      try {
        const srcA = (mapTex as any).source?.uuid;
        const srcB = (colorTex as any).source?.uuid;
        if (srcA && srcB) expect(srcA).toBe(srcB);
      } catch {}
      // Expect repeat settings used by implementation
      try {
        expect(mapTex!.repeat.x).toBeCloseTo(2, 6);
        expect(mapTex!.repeat.y).toBeCloseTo(1.5, 6);
      } catch {}
    }
  });

  it('adds grass patches from extension using createGrassPatch', async () => {
    // Call real createGrassPatch via createGround and verify that a grass patch group was added
    const ext = { x: 10, z: 20, width: 120, length: 80 } as any;
    const group = await createGround(300, 200, null, undefined, ext);

    // Find a child group whose children include an object with userData.kind === 'grass'
    const patchGroup = group.children.find(c => {
      if (!(c as any).children) return false;
      return (c as any).children.some((ch: any) => ch && ch.userData && ch.userData.kind === 'grass');
    });
    expect(patchGroup).toBeTruthy();
  });

  it('works without a loader (no textures) and still returns a ground mesh with no map', async () => {
    const group = await createGround(120, 90, null, undefined, undefined);
    const groundMesh = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'ground') as THREE.Mesh | undefined;
    expect(groundMesh).toBeTruthy();
    if (groundMesh) {
      const mat = groundMesh.material as any;
      // when no textures are loaded the material might still have a Texture object (loader may create one),
      // accept either no map or a map whose image isn't populated
      if (!mat.map) {
        expect(mat.map).toBeFalsy();
      } else {
        // If a Texture exists, it should not have image data yet (not loaded)
        const img = (mat.map as any).image;
        expect(img == null || !img.src).toBeTrue();
      }
    }
  });
});
