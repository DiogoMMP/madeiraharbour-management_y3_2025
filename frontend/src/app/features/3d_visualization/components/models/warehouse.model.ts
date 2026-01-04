// Purpose: Create and configure a warehouse 3D object (GLB or fallback) with label and interaction metadata.

import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scale a 3D object uniformly so that it fits within the target width and length footprint.
 * @param obj - THREE.Object3D to scale
 * @param targetW - target width
 * @param targetL - target length
 */
function scaleToFootprint(obj: THREE.Object3D, targetW: number, targetL: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3(); box.getSize(size);
  const sx = size.x ? targetW / size.x : 1;
  const sz = size.z ? targetL / size.z : 1;
  const s = Math.min(sx, sz);
  obj.scale.setScalar(s);
}

/**
 * Create a warehouse as a THREE.Group using a GLB model when available.
 * The model is scaled to match the width/length footprint and vertically aligned
 * so its base sits on Y=entity.y. If 'rotationY' is provided in the LayoutEntity
 * (degrees), the model is rotated around the Y axis accordingly. A text label is
 * added above the warehouse. When loading fails, a simple box mesh fallback is used.
 *
 * Parameters:
 * - entity: LayoutEntity with position/footprint and optional rotationY (degrees).
 * - models: Optional ModelLoaderService for loading the GLB.
 *
 * Returns:
 * - Promise resolving to a THREE.Object3D containing the warehouse and label.
 */
export async function createWarehouse(entity: LayoutEntity, models?: ModelLoaderService): Promise<THREE.Object3D> {

  const path = '/glb/warehouses.glb';

  if (models) {
    try {
      console.log('Loading warehouse model from:', path);
      const obj = await models.loadModel(path, 1);
      console.log('Warehouse model loaded successfully');

      // Configure materials to work properly with lights and shadows
      // Preserve original textures from GLB while adjusting material properties
      obj.traverse((child: any) => {
        if (!child.isMesh) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!m) continue;
          // Keep original color and textures, only adjust PBR properties for better lighting
          if (!m.map) {
            // Only apply color if there's no texture map
            m.color.setHex(0xaaaaaa);
          }
          m.metalness = 0.1;
          m.roughness = 0.7;
          m.needsUpdate = true;
        }
      });

      scaleToFootprint(obj, entity.width, entity.length);

      const box = new THREE.Box3().setFromObject(obj);
      const minY = box.min.y;
      const size = new THREE.Vector3(); box.getSize(size);

      obj.position.set(entity.x, entity.y - minY, entity.z);

      // Ensure GLB meshes cast/receive shadows
      obj.traverse((n: any) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
      if (entity.rotationY !== undefined)
        obj.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);

      const group = new THREE.Group();
      (group as any).userData = { kind: 'warehouse', name: entity.id };
      group.add(obj);

      try {
        const label = createLabelSprite(entity.id);
        group.updateMatrixWorld(true);
        const bboxG = new THREE.Box3().setFromObject(group);
        const centerG = bboxG.getCenter(new THREE.Vector3());
        const topYG = bboxG.max.y;
        const worldLabelPosG = new THREE.Vector3(centerG.x, topYG + 40, centerG.z);
        const localLabelPosG = group.worldToLocal(worldLabelPosG.clone());
        label.position.copy(localLabelPosG);
        (label as any).userData.parentObject = group;
        group.add(label);
      } catch (e) { console.warn('[3D] failed to create warehouse label', e); }

      return group;
    }
    catch (e) {
      console.error('Failed to load warehouse model:', e);
    }
  }

  // Fallback - use a simple material and box geometry when GLB is unavailable
  const geom = new THREE.BoxGeometry(entity.width, entity.height, entity.length);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xaaaaaa,
    roughness: 0.8,
    metalness: 0.0
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  mesh.position.set(entity.x, entity.y + entity.height / 2, entity.z);

  const group = new THREE.Group();
  (group as any).userData = { kind: 'warehouse', name: entity.id };
  group.add(mesh);

  try {
    const label = createLabelSprite(entity.id);
    group.updateMatrixWorld(true);
    const bboxF = new THREE.Box3().setFromObject(group);
    const centerF = bboxF.getCenter(new THREE.Vector3());
    const topYF = bboxF.max.y;
    const worldLabelPosF = new THREE.Vector3(centerF.x, topYF + 40, centerF.z);
    const localLabelPosF = group.worldToLocal(worldLabelPosF.clone());
    label.position.copy(localLabelPosF);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) { console.warn('[3D] failed to create warehouse fallback label', e); }

  return group;
}
