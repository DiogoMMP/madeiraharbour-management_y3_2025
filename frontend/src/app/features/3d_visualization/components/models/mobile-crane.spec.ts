import * as THREE from 'three';
import { createMobileCrane } from './mobile-crane.model';
import { LayoutEntity } from '../../services/3d-data.service';

function makeLoaderSuccess(factory?: () => THREE.Object3D) {
  return {
    async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
      if (factory) return Promise.resolve(factory());
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial());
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
    id: 'MCRANE-1',
    x: 25,
    y: 2,
    z: -15,
    width: 40,
    length: 30,
    height: 10,
    ...overrides
  } as LayoutEntity;
}

describe('createMobileCrane', () => {
  it('creates group, positions at entity coords, scales to footprint and creates a label', async () => {
    // Use a known-sized model: box 2 x 6 x 4 => size.x=2,size.z=4
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 4), new THREE.MeshStandardMaterial());
      g.add(mesh);
      return g;
    });

    const entity = makeEntity({ width: 40, length: 30 });
    const group = await createMobileCrane(entity, loader as any);

    expect(group).toBeTruthy();
    expect((group as any).userData && (group as any).userData.kind).toBe('mobileCrane');

    // Group placed at entity coords
    expect(group.position.x).toBeCloseTo(entity.x, 6);
    expect(group.position.y).toBeCloseTo(entity.y, 6);
    expect(group.position.z).toBeCloseTo(entity.z, 6);

    // Loaded object is first child
    const obj = group.children[0] as THREE.Object3D;
    expect(obj).toBeTruthy();
    expect((obj as any).scale).toBeTruthy();

    // expected scale = min( targetW/2 = 40/2 = 20, targetL/4 = 30/4 = 7.5 ) = 7.5
    expect((obj as any).scale.x).toBeCloseTo(7.5, 6);

    // bounding box base should equal entity.y (group placed at entity coords and object positioned so base aligns)
    group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(group);
    expect(bbox.min.y).toBeCloseTo(entity.y, 6);

    // Label (Sprite) should exist and be above topY
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();
    const lw = new THREE.Vector3();
    (label as THREE.Object3D).getWorldPosition(lw);
    expect(lw.y).toBeGreaterThan(entity.y + ((entity.height || 0) / 2));
  });

  it('applies rotationY on the group when provided', async () => {
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)));
      return g;
    });
    const entity = makeEntity({ rotationY: 45 });
    const group = await createMobileCrane(entity, loader as any);
    expect(group.rotation.y).toBeCloseTo(THREE.MathUtils.degToRad(45), 6);
  });

  it('ensures meshes inside the model have shadows enabled', async () => {
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
      const sub = new THREE.Group();
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
      sub.add(m2);
      g.add(m1);
      g.add(sub);
      return g;
    });

    const group = await createMobileCrane(makeEntity(), loader as any);
    const meshes: THREE.Mesh[] = [];
    group.traverse((n: any) => { if (n.isMesh) meshes.push(n); });
    expect(meshes.length).toBeGreaterThan(0);
    meshes.forEach(m => {
      expect(m.castShadow).toBeTrue();
      expect(m.receiveShadow).toBeTrue();
    });
  });

  it('rejects when the model loader fails', async () => {
    const loader = makeLoaderReject();
    await expectAsync(createMobileCrane(makeEntity(), loader as any)).toBeRejected();
  });
});

