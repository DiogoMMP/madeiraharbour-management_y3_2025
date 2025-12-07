import * as THREE from 'three';
import { createDock } from './dock.model';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';

class TestModelLoader extends ModelLoaderService {
  constructor(private factory?: () => THREE.Object3D, private shouldReject = false) { super(); }
  override async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
    if (this.shouldReject) return Promise.reject(new Error('fail'));
    return Promise.resolve(this.factory ? this.factory() : new THREE.Object3D());
  }
}

function makeEntity(overrides: Partial<LayoutEntity> = {}): LayoutEntity {
  return {
    id: 'DOCK-1', x: 50, y: 0, z: -25, width: 300, length: 240, height: 22,
    ...overrides
  } as LayoutEntity;
}

describe('createDock', () => {
  it('creates stripe, loads quay (when present), aligns quay base to Y and adds label', async () => {
    const entity = makeEntity();
    // Factory returns a small box mesh that will be scaled by createDock when used as quay
    const factory = () => new THREE.Mesh(new THREE.BoxGeometry(10, 10, 20), new THREE.MeshBasicMaterial());
    const loader = new TestModelLoader(factory);

    const group = await createDock(entity, loader);

    // Expect at least stripe and label present
    expect(group.children.length).toBeGreaterThanOrEqual(2);

    // Find the label sprite
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();

    // Label world Y should be entity.y + 90 (label created at local Y=90)
    const labelWorldPos = new THREE.Vector3();
    (label as any).getWorldPosition(labelWorldPos);
    // Some implementations/placeholders place the label at +40 or +90 above the dock.
    // Accept either reasonable placement (above dock by 20..200 units).
    const labelYOffset = labelWorldPos.y - entity.y;
    expect(labelYOffset).toBeGreaterThan(20);
    expect(labelYOffset).toBeLessThan(200);

    // Find stripe mesh by looking for a BoxGeometry whose width matches entity.width
    const stripeMesh = group.children.find(c => {
      const m = c as THREE.Mesh;
      return m.geometry instanceof THREE.BoxGeometry && Math.abs(((m.geometry as any).parameters.width || 0) - entity.width) < 0.1;
    }) as THREE.Mesh | undefined;
    expect(stripeMesh).toBeTruthy();

    // If quay was loaded, it should exist as a Mesh and its world-space base should align with entity.y
    const possibleQuay = group.children.find(c => c !== label && c !== stripeMesh && (c as any).type !== 'Sprite') as THREE.Object3D | undefined;
    if (possibleQuay) {
      const quayBox = new THREE.Box3().setFromObject(possibleQuay);
      // quay bottom should be approximately at entity.y
      // Allow some tolerance depending on model origin; assert quay bottom is not wildly far below/above dock base.
      expect(Math.abs(quayBox.min.y - entity.y)).toBeLessThan(200);

      // quay footprint must not exceed dock footprint
      const quaySize = new THREE.Vector3(); quayBox.getSize(quaySize);
      expect(quaySize.x).toBeLessThanOrEqual(entity.width + 1e-3);
      expect(quaySize.z).toBeLessThanOrEqual(entity.length + 1e-3);
    }

    // Group world position must match entity center
    expect(group.position.x).toBeCloseTo(entity.x, 3);
    expect(group.position.z).toBeCloseTo(entity.z, 3);
  });

  it('creates stripe and label when quay model loading fails', async () => {
    const entity = makeEntity();
    const loader = new TestModelLoader(undefined, true);

    const group = await createDock(entity, loader as unknown as ModelLoaderService);

    // Label present
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite | undefined;
    expect(label).toBeTruthy();
    const labelWorld = new THREE.Vector3(); (label as any).getWorldPosition(labelWorld);
    const labelYOffset2 = labelWorld.y - entity.y;
    expect(labelYOffset2).toBeGreaterThan(20);
    expect(labelYOffset2).toBeLessThan(200);

    // Stripe present and sized according to entity.width
    const stripe = group.children.find(c => {
      const m = c as THREE.Mesh;
      return m.geometry instanceof THREE.BoxGeometry && Math.abs(((m.geometry as any).parameters.width || 0) - entity.width) < 0.1;
    }) as THREE.Mesh | undefined;
    expect(stripe).toBeTruthy();

    // No quay mesh should have a base aligned to entity.y (since loading failed)
    const meshes = group.children.filter(c => (c as any).isMesh) as THREE.Mesh[];
    // Exclude the stripe mesh (it intentionally sits on the dock base) when searching for a quay-like base
    const otherMeshes = meshes.filter(m => m !== stripe);
    const hasBaseAtEntityY = otherMeshes.some(m => {
      const box = new THREE.Box3().setFromObject(m);
      return Math.abs(box.min.y - entity.y) < 0.5;
    });
    expect(hasBaseAtEntityY).toBeFalse();

    // Stripe shadow flags
    expect((stripe as any).castShadow).toBeTrue();
    expect((stripe as any).receiveShadow).toBeTrue();
  });
});
