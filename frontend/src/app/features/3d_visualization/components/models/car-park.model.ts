import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scales an object uniformly so that it fits within a given footprint.
 */
function scaleToFootprint(obj: THREE.Object3D, targetW: number, targetL: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const sx = size.x ? targetW / size.x : 1;
  const sz = size.z ? targetL / size.z : 1;
  const s = Math.min(sx, sz);
  obj.scale.setScalar(s);
}

/**
 * Create a car park by loading a GLB model `car_park.glb` and scaling it to the footprint
 * provided by the layout entity. Falls back to a simple box when the GLB cannot be loaded.
 */
export async function createCarPark(entity: LayoutEntity, models?: ModelLoaderService): Promise<THREE.Object3D> {
  const path = '/glb/car_park.glb';

  if (models) {
    try {
      const obj = await models.loadModel(path, 1);

      // Tune materials for consistent lighting
      obj.traverse((child: any) => {
        if (!child.isMesh) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!m) continue;
          if (!m.map) m.color.setHex(0xaaaaaa);
          m.metalness = 0.1;
          m.roughness = 0.7;
          m.needsUpdate = true;
        }
      });

      scaleToFootprint(obj, entity.width, entity.length);

      // Align base to entity.y
      const box = new THREE.Box3().setFromObject(obj);
      const minY = box.min.y;
      obj.position.set(entity.x, (entity.y || 0) - minY, entity.z);

      // Ensure car park meshes render after panels (renderOrder 2004)
      try { obj.traverse((n: any) => { if (n.isMesh) { n.renderOrder = 2001; } }); } catch (e) { /* ignore */ }

      // Shadows
      obj.traverse((n: any) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
      if (entity.rotationY !== undefined) obj.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);

      const group = new THREE.Group();
      (group as any).userData = { kind: 'carPark', name: entity.id };
      group.add(obj);

      // add label
      try {
        const label = createLabelSprite(entity.id);
        group.updateMatrixWorld(true);
        const bbox = new THREE.Box3().setFromObject(group);
        const topY = bbox.max.y;
        const center = bbox.getCenter(new THREE.Vector3());
        const worldLabelPos = new THREE.Vector3(center.x, topY + 20, center.z);
        const localLabelPos = group.worldToLocal(worldLabelPos.clone());
        label.position.copy(localLabelPos);
        (label as any).userData.parentObject = group;
        group.add(label);
      } catch (e) { console.warn('[3D] failed to create car park label', e); }

      return group;
    } catch (e) {
      console.warn('[3D] failed to load car park GLB', path, e);
    }
  }

  // fallback: simple box sized to entity.width x entity.height x entity.length
   const geom = new THREE.BoxGeometry(entity.width || 10, entity.height || 6, entity.length || 10);
   const mat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.8 });
   const mesh = new THREE.Mesh(geom, mat);
   try { mesh.renderOrder = 2001; } catch (e) { /* ignore */ }
   mesh.castShadow = true; mesh.receiveShadow = true;
   mesh.position.set(entity.x, (entity.y || 0) + (entity.height || 6) / 2, entity.z);

   const group = new THREE.Group();
   (group as any).userData = { kind: 'carPark', name: entity.id };
   group.add(mesh);

  try {
    const label = createLabelSprite(entity.id);
    group.updateMatrixWorld(true);
    const bboxF = new THREE.Box3().setFromObject(group);
    const topYF = bboxF.max.y;
    const centerF = bboxF.getCenter(new THREE.Vector3());
    const worldLabelPosF = new THREE.Vector3(centerF.x, topYF + 20, centerF.z);
    const localLabelPosF = group.worldToLocal(worldLabelPosF.clone());
    label.position.copy(localLabelPosF);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) { /* ignore */ }

  return group;
}
