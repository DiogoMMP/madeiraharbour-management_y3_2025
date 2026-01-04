import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scale an object uniformly to fit within the target footprint (width x length).
 */
function scaleToFootprint(obj: THREE.Object3D, targetW: number, targetL: number, margin = 0.9) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const sx = size.x ? (targetW * margin) / size.x : 1;
  const sz = size.z ? (targetL * margin) / size.z : 1;
  const s = Math.min(sx, sz);
  obj.scale.setScalar(s);
}

/**
 * Create a truck representation placed at the layout entity position.
 * Attempts to load a GLB truck model (uses a generic model if available), falls back to a box.
 * Adds a label and sets userData.kind = 'truck'.
 */
export async function createTruck(entity: LayoutEntity, models?: ModelLoaderService): Promise<THREE.Object3D> {
  const group = new THREE.Group();

  // prefer a truck-like GLB if present in the public glb folder; fallback model exists in repo
  const preferred = '/glb/truck.glb';

  if (models) {
    try {
      const obj = await models.loadModel(preferred, 1);
      // scale to fit the footprint but keep a small margin so the truck isn't larger than the yard slot
      const targetW = Math.max(2, entity.width || 4);
      const targetL = Math.max(4, entity.length || 6);
      scaleToFootprint(obj, targetW, targetL, 0.85);

      const bbox = new THREE.Box3().setFromObject(obj);
      const minY = bbox.min.y;
      obj.position.set(entity.x, entity.y - minY + 0.01, entity.z);
      if (entity.rotationY !== undefined) obj.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);

      // Enable shadows and configure materials for proper lighting
      obj.traverse((n: any) => {
        if (n.isMesh) {
          n.castShadow = true;
          n.receiveShadow = true;

          // Configure material properties for better lighting WITHOUT changing textures or colors
          const mats = Array.isArray(n.material) ? n.material : [n.material];
          for (const m of mats) {
            if (!m) continue;
            // Keep existing textures and colors, only adjust PBR properties
            m.roughness = 0.6;
            m.metalness = 0.3;
            m.needsUpdate = true;
          }
        }
      });

      group.add(obj);
    } catch (err) {
      // fall through to fallback geometry
      console.warn('[3D] truck model load failed, using fallback geometry', err);
    }
  }

  if (group.children.length === 0) {
    // fallback truck mesh (simple cab + trailer like box)
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(entity.width * 0.4 || 2, entity.height || 2, entity.length * 0.4 || 3),
      new THREE.MeshStandardMaterial({
        color: 0xff8c00,
        roughness: 0.6,
        metalness: 0.3
      })
    );
    cab.castShadow = true;
    cab.receiveShadow = true;

    const trailer = new THREE.Mesh(
      new THREE.BoxGeometry(entity.width * 0.9 || 3, (entity.height || 2) * 0.9, entity.length * 0.9 || 5),
      new THREE.MeshStandardMaterial({
        color: 0x333333,
        roughness: 0.7,
        metalness: 0.2
      })
    );
    trailer.castShadow = true;
    trailer.receiveShadow = true;

    // position cab at front of trailer
    cab.position.set(entity.x - (entity.width || 3) * 0.25, entity.y + (entity.height || 2) / 2, entity.z);
    trailer.position.set(entity.x + (entity.width || 3) * 0.25, entity.y + ((entity.height || 2) * 0.9) / 2, entity.z);

    group.add(trailer);
    group.add(cab);
  }

  // Trucks intentionally do not have a label to avoid cluttering the 3D view.

  // set metadata for interaction
  (group as any).userData = (group as any).userData || {};
  (group as any).userData.kind = 'truck';
  (group as any).userData.name = entity.id;

  // Add a label for trucks (previously intentionally omitted to reduce clutter)
  try {
    const label = createLabelSprite(entity.id);
    // compute group bbox in world space and place label above it, then convert to group's local space
    group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(group);
    const center = bbox.getCenter(new THREE.Vector3());
    const topY = bbox.max.y;
    const worldLabelPos = new THREE.Vector3(center.x, topY + 20, center.z);
    const localLabelPos = group.worldToLocal(worldLabelPos.clone());
    label.position.copy(localLabelPos);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) {
    // non-fatal if label creation fails
    console.warn('[3D] failed to create truck label', e);
  }

  return group;
}
