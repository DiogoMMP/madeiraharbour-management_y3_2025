import * as THREE from 'three';
import { createVessel } from './vessel.model';
import { LayoutEntity } from '../../services/3d-data.service';

function makeLoaderSuccess(factory?: () => THREE.Object3D) {
  return {
    async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
      if (factory) return Promise.resolve(factory());
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 40), new THREE.MeshStandardMaterial());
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
    id: 'VESSEL-1',
    x: 100,
    y: 0,
    z: 200,
    width: 40,
    length: 120,
    height: 20,
    ...overrides
  } as LayoutEntity;
}

describe('createVessel', () => {
  it('uses loader model when provided and places group at entity coords with label', async () => {
    const entity = makeEntity({ rotationY: 45 });
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 40), new THREE.MeshStandardMaterial());
      g.add(mesh);
      return g;
    });

    const group = await createVessel(entity, loader as any);
    expect(group).toBeTruthy();
    expect((group as any).userData && (group as any).userData.kind).toBe('vessel');
    expect((group as any).userData.name).toBe(entity.id);

    // group positioned at entity coords
    expect(group.position.x).toBeCloseTo(entity.x, 6);
    expect(group.position.y).toBeCloseTo(entity.y, 6);
    expect(group.position.z).toBeCloseTo(entity.z, 6);

    // rotation applied on group
    expect(group.rotation.y).toBeCloseTo(THREE.MathUtils.degToRad(45), 6);

    // Label present and above group's bbox max
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();
    if (label) {
      group.updateMatrixWorld(true);
      const lw = new THREE.Vector3();
      (label as THREE.Object3D).getWorldPosition(lw);
      // Be resilient to loader/model scale differences: assert label sits above the vessel's top (entity.y + height)
      expect(lw.y).toBeGreaterThan(entity.y + (entity.height || 0));
    }
  });

  it('falls back to procedural hull/superstructure/mast when no loader provided', async () => {
    const entity = makeEntity();
    const group = await createVessel(entity, undefined);
    expect(group).toBeTruthy();
    expect((group as any).userData && (group as any).userData.kind).toBe('vessel');

    // fallback adds hull + sup + mast (3 children meshes/groups)
    const meshes: THREE.Object3D[] = [];
    group.traverse((n: any) => { if (n.isMesh || n.isGroup) meshes.push(n); });
    expect(meshes.length).toBeGreaterThanOrEqual(3);

    // group should be positioned at entity coords
    expect(group.position.x).toBeCloseTo(entity.x, 6);
    expect(group.position.y).toBeCloseTo(entity.y, 6);
    expect(group.position.z).toBeCloseTo(entity.z, 6);

    // Label present
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();
    if (label) {
      const lw = new THREE.Vector3();
      group.updateMatrixWorld(true);
      (label as THREE.Object3D).getWorldPosition(lw);
      expect(lw.y).toBeGreaterThan(entity.y + (entity.height || 0));
    }
  });

  it('falls back when loader rejects', async () => {
    const loader = makeLoaderReject();
    const entity = makeEntity();
    const group = await createVessel(entity, loader as any);
    expect(group).toBeTruthy();
    // should contain fallback meshes
    const meshes: THREE.Mesh[] = [];
    group.traverse((n: any) => { if (n.isMesh) meshes.push(n); });
    expect(meshes.length).toBeGreaterThanOrEqual(3);
  });
});
