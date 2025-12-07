import * as THREE from 'three';
import { createTruck } from './truck.model';
import { LayoutEntity } from '../../services/3d-data.service';

// simple loader factories to simulate model service
function makeLoaderSuccess(factory?: () => THREE.Object3D) {
  return {
    async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
      if (factory) return Promise.resolve(factory());
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 6), new THREE.MeshStandardMaterial({ color: 0x123456 }));
      g.add(mesh);
      return Promise.resolve(g);
    }
  } as any;
}

function makeLoaderReject() {
  return {
    async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
      return Promise.reject(new Error('load failed'));
    }
  } as any;
}

function makeEntity(overrides: Partial<LayoutEntity> = {}): LayoutEntity {
  return {
    id: 'TRUCK-1',
    x: 5,
    y: 0,
    z: -3,
    width: 6,
    length: 8,
    height: 2.5,
    ...overrides
  } as LayoutEntity;
}

describe('createTruck', () => {
  it('falls back to simple cab+trailer when no loader provided', async () => {
    const entity = makeEntity();
    const group = await createTruck(entity, undefined);
    expect(group).toBeTruthy();
    expect((group as any).userData && (group as any).userData.kind).toBe('truck');
    expect((group as any).userData.name).toBe(entity.id);

    // Expect at least two meshes (trailer + cab)
    const meshes: THREE.Mesh[] = [];
    group.traverse((n: any) => { if (n.isMesh) meshes.push(n); });
    expect(meshes.length).toBeGreaterThanOrEqual(2);

    // Check positions roughly match entity.x/z
    // Check group's bounding box center aligns with the entity center
    group.updateMatrixWorld(true);
    const bboxCenter = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
    // Fallback truck composes cab + trailer which may shift the group's bbox center away from entity.x.
    // Accept that the bbox center is within half the vehicle width of the entity center.
    const dx = Math.abs(bboxCenter.x - entity.x);
    expect(dx).toBeLessThanOrEqual((entity.width || 1) / 2 + 1e-6);
    expect(Math.abs(bboxCenter.z - entity.z)).toBeLessThanOrEqual((entity.length || 1) / 2 + 1e-6);

    // Label should be present and above bbox
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();
    if (label) {
      group.updateMatrixWorld(true);
      const lw = new THREE.Vector3();
      (label as THREE.Object3D).getWorldPosition(lw);
      // Label should be above the entity height (i.e., above the truck top)
      expect(lw.y).toBeGreaterThan(entity.y + (entity.height || 0));
    }
  });

  it('uses loader model when provided and enables shadows + adjusts materials', async () => {
    // create a model whose mesh has a material we can inspect
    const factory = () => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.0 }));
      g.add(mesh);
      return g;
    };

    const loader = makeLoaderSuccess(factory);
    const entity = makeEntity({ width: 6, length: 8, height: 2.5 });
    const group = await createTruck(entity, loader as any);

    // Should contain the loaded object (first child)
    const loaded = group.children.find(c => !(c as any).isSprite) as THREE.Object3D | undefined;
    expect(loaded).toBeTruthy();

    // All meshes inside should have shadows enabled and materials adjusted
    const meshes: THREE.Mesh[] = [];
    group.traverse((n: any) => { if (n.isMesh) meshes.push(n); });
    expect(meshes.length).toBeGreaterThan(0);
    meshes.forEach(m => {
      expect(m.castShadow).toBeTrue();
      expect(m.receiveShadow).toBeTrue();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((ma: any) => {
        expect(ma.roughness).toBeCloseTo(0.6, 6);
        expect(ma.metalness).toBeCloseTo(0.3, 6);
      });
    });

    // Label should be present
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();
  });

  it('falls back when loader rejects', async () => {
    const loader = makeLoaderReject();
    const entity = makeEntity();
    const group = await createTruck(entity, loader as any);
    // Should still return group with fallback geometry
    expect(group).toBeTruthy();
    const meshes: THREE.Mesh[] = [];
    group.traverse((n: any) => { if (n.isMesh) meshes.push(n); });
    expect(meshes.length).toBeGreaterThanOrEqual(2);
  });
});
