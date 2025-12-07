import * as THREE from 'three';
import { createCrane } from './crane.model';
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
    id: 'CRANE-1',
    x: 12,
    y: 0,
    z: -8,
    width: 40,
    length: 30,
    height: 20,
    ...overrides
  } as LayoutEntity;
}

describe('createCrane', () => {
  it('scales to footprint, aligns base to entity.y and positions at entity x/z', async () => {
    // Create a model whose size in X=2, Z=4 so we can predict scale to targetW=40,targetL=30 -> s=min(40/2=20,30/4=7.5)=7.5
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 4), new THREE.MeshStandardMaterial());
      // place mesh centered at origin as normal
      g.add(mesh);
      return g;
    });

    const entity = makeEntity({ width: 40, length: 30 });
    const group = await createCrane(entity, loader as any);
    expect(group).toBeTruthy();
    const obj = group.children[0] as THREE.Object3D;
    expect(obj).toBeTruthy();

    // scale should be applied to the loaded object
    expect((obj as any).scale).toBeTruthy();
    // expected scale is ~7.5
    expect((obj as any).scale.x).toBeCloseTo(7.5, 4);

    // bounding box base should equal entity.y
    group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(group);
    expect(bbox.min.y).toBeCloseTo(entity.y, 5);

    // world position of loaded object should match entity.x/z
    const pos = new THREE.Vector3();
    (obj as THREE.Object3D).getWorldPosition(pos);
    expect(pos.x).toBeCloseTo(entity.x, 5);
    expect(pos.z).toBeCloseTo(entity.z, 5);
  });

  it('applies rotationY (degrees) before bounding box calc so base alignment accounts for rotation', async () => {
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 6), new THREE.MeshStandardMaterial());
      g.add(mesh);
      return g;
    });
    const entity = makeEntity({ width: 20, length: 40, rotationY: 90 });
    const group = await createCrane(entity, loader as any);
    const obj = group.children[0] as THREE.Object3D;
    expect(obj).toBeTruthy();
    // rotation applied in radians
    expect((obj as any).rotation.y).toBeCloseTo(THREE.MathUtils.degToRad(90), 6);
  });

  it('enables castShadow/receiveShadow on meshes inside the loaded model', async () => {
    const loader = makeLoaderSuccess(() => {
      const g = new THREE.Group();
      const meshA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
      const meshB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
      const sub = new THREE.Group();
      sub.add(meshB);
      g.add(meshA);
      g.add(sub);
      return g;
    });

    const entity = makeEntity();
    const group = await createCrane(entity, loader as any);
    // traverse and ensure mesh flags
    const meshes: THREE.Mesh[] = [];
    group.traverse((n: any) => { if (n.isMesh) meshes.push(n); });
    expect(meshes.length).toBeGreaterThan(0);
    meshes.forEach(m => {
      expect(m.castShadow).toBeTrue();
      expect(m.receiveShadow).toBeTrue();
    });
  });

  it('rejects if model loader throws', async () => {
    const loader = makeLoaderReject();
    const entity = makeEntity();
    await expectAsync(createCrane(entity, loader as any)).toBeRejected();
  });
});
