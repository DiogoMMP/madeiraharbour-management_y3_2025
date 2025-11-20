import * as THREE from 'three';
import { LayoutEntity } from '../../3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scale the provided object uniformly so that it fits within the target footprint
 * defined by targetW and targetL. A marginRatio < 1 can be provided to leave
 * some space around the object within the footprint.
 * @param obj - Object to scale
 * @param targetW - Width of the target footprint
 * @param targetL - Length of the target footprint
 * @param marginRatio - Optional margin ratio (default 0.9)
 */
function scaleToFootprint(obj: THREE.Object3D, targetW: number, targetL: number, marginRatio = 0.9) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3(); box.getSize(size);
  const sx = size.x ? (targetW * marginRatio) / size.x : 1;
  const sz = size.z ? (targetL * marginRatio) / size.z : 1;
  const s = Math.min(sx, sz);
  obj.scale.setScalar(s);
}

/**
 * Create a container yard group consisting of:
 * - A concrete base (plane) centered on the JSON position, scaled a bit larger than the yard footprint.
 * - A cluster of three GLB container stacks centered in the yard (if model loader is provided).
 * - A text label above the yard.
 * If model loading fails, a simple box is used as a visual fallback.
 *
 * Parameters:
 * - entity: LayoutEntity containing yard position and footprint.
 * - models: Optional ModelLoaderService to load the containers GLB.
 *
 * Returns:
 * - Promise resolving to a THREE.Object3D group representing the yard.
 */
export async function createContainerYard(entity: LayoutEntity, models?: ModelLoaderService): Promise<THREE.Object3D> {
  const group = new THREE.Group();
  (group as any).userData = { kind: 'yard', name: entity.id };

  // Concrete base under the yard
  const baseW = entity.width * 1.30;
  const baseL = entity.length * 1.30;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(baseW, baseL),
    new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 1.0, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, side: THREE.DoubleSide })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(entity.x, entity.y + 5, entity.z);
  ground.receiveShadow = true;
  group.add(ground);

  if (models) {
    try {
      // Three stacks of containers placed along X, centered in the yard
      const piece = await models.loadModel('/glb/containers.glb', 1);
      const pieceW = entity.width / 3;
      const pieceL = entity.length * 0.9;
      scaleToFootprint(piece, pieceW, pieceL, 0.95);

      // Ensure shadows on GLB meshes
      piece.traverse((n: any) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });

      const cluster = new THREE.Group();
      const offsetsX = [-pieceW, 0, pieceW];
      for (const ox of offsetsX) {
        const c = piece.clone(true);
        const bbox = new THREE.Box3().setFromObject(c);
        const minY = bbox.min.y;
        c.position.set(entity.x + ox, entity.y - minY + 0.02, entity.z);
        cluster.add(c);
      }
      group.add(cluster);

      const label = createLabelSprite(entity.id);
      label.position.set(entity.x, entity.y + 50, entity.z);
      (label as any).userData.parentObject = group; // Store reference to parent for click handling
      group.add(label);
      return group;
    } catch {}
  }

  // Fallback geometry when GLB cannot be loaded
  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(entity.width, entity.height, entity.length),
    new THREE.MeshStandardMaterial({ color: 0x228b22 })
  );
  fallback.castShadow = true; fallback.receiveShadow = true;
  fallback.position.set(entity.x, entity.y + entity.height / 2, entity.z);
  group.add(fallback);

  const label = createLabelSprite(entity.id);
  label.position.set(entity.x, entity.y + entity.height + 40, entity.z);
  (label as any).userData.parentObject = group; // Store reference to parent for click handling
  group.add(label);
  return group;
}
