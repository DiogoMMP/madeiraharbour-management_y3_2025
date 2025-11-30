import * as THREE from 'three';
import { LayoutEntity } from '../../3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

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

  // No ground plane - containers sit directly on the main scene ground

  if (models) {
    // Instead of loading an external GLB, create three uniform stacks of colored
    // parallelepiped (boxes) centered in the yard. This produces a simple visual
    // representation without external assets.
    // Determine footprint for each stack and number of layers from the yard size.
    try {
      // Note: originally we computed a `layers` value from yard height but the
      // islandsConfig below defines fixed layers per island; remove unused var.

      const colors = [0xff6b6b, 0x4dabf7, 0xffc857, 0x9b5de5, 0x00bb8f];

      // Real container dimensions (meters) — width x length x height
      const CONTAINER_WIDTH = 2.34;   // m (across X)
      const CONTAINER_HEIGHT = 2.39;  // m (vertical)
      const CONTAINER_LENGTH_20 = 5.88; // m (20ft-ish)
      const CONTAINER_LENGTH_40 = 12.00; // m (40ft-ish)

      // Load textures once and reuse for all container materials.
      // Textures are placed under the `public/textures/Containers` folder.
      const loader = new THREE.TextureLoader();
      const colorTex = loader.load('/textures/Containers/Concrete045_2K-JPG_Color.jpg');
      const normalTex = loader.load('/textures/Containers/Concrete045_2K-JPG_NormalGL.jpg');
      const roughnessTex = loader.load('/textures/Containers/Concrete045_2K-JPG_Roughness.jpg');
      const aoTex = loader.load('/textures/Containers/Concrete045_2K-JPG_AmbientOcclusion.jpg');
      const dispTex = loader.load('/textures/Containers/Concrete045_2K-JPG_Displacement.jpg');

      // Configure wrapping/repeat so the texture tiles correctly on container faces.
      [colorTex, normalTex, roughnessTex, aoTex, dispTex].forEach(t => {
        if (t) {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          // A modest repeat so the texture pattern scales nicely on visual-scale boxes
          t.repeat.set(1, 1);
          // We don't have access to the renderer instance here; use a safe default
          // anisotropy value. If a renderer reference is available elsewhere it
          // can override materials later.
          t.anisotropy = Math.min(16, 8);
        }
      });

      const cluster = new THREE.Group();

      // Visual scale for container meshes (keeps geometry constant on screen)
      // Significantly increased so containers appear much larger visually.
      const VISUAL_SCALE = 6.0;

      // Compute a placement grid that fills most of the yard footprint, taking
      // into account the visual size of the meshes so they don't overlap.
      const footprintW = Math.max(1e-3, entity.width * 0.9);
      const footprintL = Math.max(1e-3, entity.length * 0.9);

      const containerW = CONTAINER_WIDTH;
      const containerL20 = CONTAINER_LENGTH_20;

      // Effective (visual) sizes used for spacing calculations
      const effW = containerW * VISUAL_SCALE;
      const effL = containerL20 * VISUAL_SCALE;
      const desiredGap = Math.max(effW * 0.25, entity.width * 0.02);

      // Compute columns and rows based on visual size + desired gap
      // SAFETY LIMITS: Cap to prevent excessive geometry
      const MAX_COLS = 20;
      const MAX_ROWS = 20;
      const MAX_STACK_LAYERS = 5;

      const cols = Math.min(Math.max(1, Math.floor(footprintW / (effW + desiredGap))), MAX_COLS);
      const rows = Math.min(Math.max(1, Math.floor(footprintL / (effL + desiredGap))), MAX_ROWS);

      // actual spacing to center the grid (this will be at least effW/effL)
      const spacingX = footprintW / cols;
      const spacingZ = footprintL / rows;
      const startX = -footprintW / 2 + spacingX / 2;
      const startZ = -footprintL / 2 + spacingZ / 2;

      const stackLayers = Math.min(3, MAX_STACK_LAYERS);

      // Calculate total containers to warn if excessive
      const totalContainers = cols * rows * stackLayers;
      console.log(`[Container Yard] Creating ${cols}x${rows}x${stackLayers} = ${totalContainers} containers`);

      if (totalContainers > 500) {
        console.warn(`[Container Yard] High container count: ${totalContainers}. Performance may be affected.`);
      }

      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const islandGroup = new THREE.Group();
          const islandCenterX = startX + ix * spacingX;
          const islandCenterZ = startZ + iz * spacingZ;

          // create a stack at this grid point
          for (let h = 0; h < stackLayers; h++) {
            // Increase segments for displacement mapping to work (more vertices = better relief)
            const geo = new THREE.BoxGeometry(
              containerW * VISUAL_SCALE,
              CONTAINER_HEIGHT * VISUAL_SCALE,
              containerL20 * VISUAL_SCALE,
              8,  // width segments
              4,  // height segments
              24  // depth segments (along length for corrugation effect)
            );

            // Add uv2 attribute for ambient occlusion map
            if (!geo.attributes['uv2']) {
              geo.setAttribute('uv2', new THREE.BufferAttribute((geo.attributes['uv'] as THREE.BufferAttribute).array, 2));
            }

            const tint = new THREE.Color(colors[(ix + iz + h) % colors.length]);

            // Create a textured material with displacement for relief (relevo)
            const mat = new THREE.MeshStandardMaterial({
              map: colorTex,
              normalMap: normalTex,
              roughnessMap: roughnessTex,
              aoMap: aoTex,
              displacementMap: dispTex,
              displacementScale: 0.3,  // subtle relief depth
              displacementBias: -0.12, // push inward (para dentro)
              roughness: 1.0,
              metalness: 0.0,
              color: tint,
              normalScale: new THREE.Vector2(1.2, 1.2), // enhance normal map effect
              // enable double sided to avoid missing faces if normals get flipped
              side: THREE.DoubleSide
            });

            const box = new THREE.Mesh(geo, mat);
            box.castShadow = true;
            box.receiveShadow = true;

            const xPos = islandCenterX;
            const zPos = islandCenterZ;
            // Start from ground (Y=0) and stack upward - each box is centered at its position
            // So first container center is at height/2, second at height/2 + height + gap, etc.
            const containerHeight = CONTAINER_HEIGHT * VISUAL_SCALE;
            const yPos = containerHeight / 2 + h * (containerHeight + 0.2);
            box.position.set(xPos, yPos, zPos);
            islandGroup.add(box);
          }

          cluster.add(islandGroup);
        }
      }

      // Compute cluster bounding box (in the cluster's local units — meters)
      // and derive a uniform scale so the cluster fits the yard footprint
      // while preserving real proportions. Apply a modest visibility boost
      // and a small minimum scale so containers are not tiny.
      const bbox = new THREE.Box3().setFromObject(cluster);
      const clusterSize = new THREE.Vector3();
      bbox.getSize(clusterSize);

      // target footprint in scene units (using entity values)
      const targetW = Math.max(1e-3, entity.width * 0.9);
      const targetL = Math.max(1e-3, entity.length * 0.9);

      // compute scale candidate (avoid division by zero)
      const scaleX = clusterSize.x > 0 ? targetW / clusterSize.x : 1;
      const scaleZ = clusterSize.z > 0 ? targetL / clusterSize.z : 1;
      let uniformScale = Math.min(scaleX, scaleZ);

      // Enforce a practical minimum scale (very small) to avoid zero or near-zero
      // scaling. This scale will be applied to positions only — not to geometry.
      const MIN_SCALE = 0.03; // experiment-friendly minimum
      uniformScale = Math.max(uniformScale, MIN_SCALE);

      // Do NOT scale geometry: if uniformScale < 1, compress positions (x/z)
      // of each mesh so layout fits while meshes keep VISUAL_SCALE.
      if (uniformScale < 1) {
        cluster.traverse((node: any) => {
          if (node.isMesh) {
            node.position.x *= uniformScale;
            node.position.z *= uniformScale;
          }
        });
      }

      // Recompute bbox after position adjustments and center cluster on yard
      const bbox2 = new THREE.Box3().setFromObject(cluster);
      const center2 = new THREE.Vector3();
      bbox2.getCenter(center2);

      // Position cluster at entity location (entity.y is typically 0 for ground level)
      // Containers are already built from Y=0 upward, so no need for minY adjustment
      cluster.position.set(entity.x - center2.x, entity.y, entity.z - center2.z);
      group.add(cluster);

      try {
        const label = createLabelSprite(entity.id);
        group.updateMatrixWorld(true);
        const bbox3 = new THREE.Box3().setFromObject(group);
        const center3 = bbox3.getCenter(new THREE.Vector3());
        const topY3 = bbox3.max.y;
        const worldLabelPos3 = new THREE.Vector3(center3.x, topY3 + 40, center3.z);
        const localLabelPos3 = group.worldToLocal(worldLabelPos3.clone());
        label.position.copy(localLabelPos3);
        (label as any).userData.parentObject = group;
        group.add(label);
      } catch (e) { console.warn('[3D] failed to create yard label', e); }
      return group;
    } catch (e) {
      // fall through to geometry fallback below
      // (keep empty so we still produce fallback if something unexpected happens)
    }
  }

  // Fallback geometry when GLB cannot be loaded
  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(entity.width, entity.height, entity.length),
    new THREE.MeshStandardMaterial({ color: 0x228b22 })
  );
  fallback.castShadow = true; fallback.receiveShadow = true;
  // Position fallback box on ground - base at entity.y
  fallback.position.set(entity.x, entity.y + entity.height / 2, entity.z);
  group.add(fallback);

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
  } catch (e) { console.warn('[3D] failed to create yard fallback label', e); }
  return group;
}
