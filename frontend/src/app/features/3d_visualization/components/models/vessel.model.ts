import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Create a vessel using the container_ship GLB when available via ModelLoaderService.
 * Falls back to a simple box-based vessel if the GLB can't be loaded or `models` is not provided.
 */
export async function createVessel(entity: LayoutEntity, models?: ModelLoaderService): Promise<THREE.Object3D> {
  const group = new THREE.Group();

  // Try to load GLB model if a ModelLoaderService is available
  if (models) {
    try {
      // Load the vessel GLB from the public `glb` folder
      // The path is served from the app root, so `/glb/vessel.glb` is correct.
      const ship = await models.loadModel('/glb/vessel.glb', 5.0);

      // Ensure all meshes in the loaded ship can cast and receive shadows
      try {
        ship.traverse((n: any) => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
          }
        });
      } catch {
        // non-critical; fall back to whatever defaults ModelLoaderService applied
      }

      // Center the loaded model inside the group and position the group at the desired coordinates
      ship.position.set(0, 0, 0);
      group.add(ship);

      group.position.set(entity.x || 0, entity.y || 0, entity.z || 0);

      if (entity.rotationY !== undefined) {
        group.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);
      }

      // metadata for interactions
      (group as any).userData = (group as any).userData || {};
      (group as any).userData.kind = 'vessel';
      (group as any).userData.name = entity.id;

      // Add label attached to vessel group positioned above group bbox
      try {
        const label = createLabelSprite(entity.id);
        group.updateMatrixWorld(true);
        const bbox = new THREE.Box3().setFromObject(group);
        const center = bbox.getCenter(new THREE.Vector3());
        const topY = bbox.max.y;
        const worldLabelPos = new THREE.Vector3(center.x, topY + 40, center.z);
        const localLabelPos = group.worldToLocal(worldLabelPos.clone());
        label.position.copy(localLabelPos);
        (label as any).userData.parentObject = group;
        group.add(label);
      } catch (e) { console.warn('[3D] failed to create vessel label', e); }

      return group;
    } catch (err) {
      console.warn('[3D] failed to load vessel GLB, falling back to simple vessel:', err);
      // continue to fallback
    }
  }

  // Fallback simple vessel (hull + superstructure + mast)
  // Previously we multiplied procedural fallback by 10; reduce to half of that (i.e. *5)
  const hullLength = Math.max(30, entity.length || 60) * 5;
  const hullWidth = Math.max(10, entity.width || 40) * 5;
  const hullHeight = Math.max(8, entity.height || 20) * 5;

  const hullGeo = new THREE.BoxGeometry(hullWidth, hullHeight * 0.6, hullLength);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x214f6b, roughness: 0.6 });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  hull.position.set(0, hullHeight * 0.3, 0);

  const supGeo = new THREE.BoxGeometry(hullWidth * 0.4, hullHeight * 0.5, hullLength * 0.25);
  const supMat = new THREE.MeshStandardMaterial({ color: 0xf1f1f1, roughness: 0.8 });
  const sup = new THREE.Mesh(supGeo, supMat);
  sup.position.set(-hullWidth * 0.15, hullHeight * 0.8, -hullLength * 0.15);
  sup.castShadow = true;
  sup.receiveShadow = true;

  const mastGeo = new THREE.CylinderGeometry(0.2, 0.2, hullHeight * 1.2, 6);
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.castShadow = true;
  mast.receiveShadow = true;
  mast.position.set(hullWidth * 0.1, hullHeight * 1.2, hullLength * 0.25);

  group.add(hull, sup, mast);

  if (entity.rotationY !== undefined) {
    group.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);
  }

  group.position.set(entity.x || 0, entity.y || 0, entity.z || 0);

  (group as any).userData = (group as any).userData || {};
  (group as any).userData.kind = 'vessel';
  (group as any).userData.name = entity.id;

  try {
    const label = createLabelSprite(entity.id);
    group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(group);
    const center = bbox.getCenter(new THREE.Vector3());
    const topY = bbox.max.y;
    const worldLabelPos = new THREE.Vector3(center.x, topY + 40, center.z);
    const localLabelPos = group.worldToLocal(worldLabelPos.clone());
    label.position.copy(localLabelPos);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) { console.warn('[3D] failed to create fallback vessel label', e); }

  return group;
}
