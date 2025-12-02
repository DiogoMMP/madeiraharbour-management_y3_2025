// Purpose: Utility functions to create road bands with markings and optional trees.

import * as THREE from 'three';

export type RoadOptions = {
  centerX: number; // center along X (span)
  centerZ: number; // center along Z (position)
  // optional: if omitted the model will use defaults below
  spanX?: number; // how far the road spans along X (width of road in X)
  thicknessZ?: number; // thickness of road band along Z
  topY: number; // surface Y where road top should sit
  addTrees?: boolean; // whether to add trees along edges
  treeSpacing?: number; // distance between trees along spanX
};

// --- Default road size constants (tweak here to change all roads) ---
export const DEFAULT_ROAD_SPAN_X = 200; // default road span along X when not provided
export const DEFAULT_ROAD_THICKNESS_Z = 200; // default road band thickness along Z when not provided

// Fraction of road span used by the center marking (1.0 = full length)
const ROAD_MARK_LENGTH_FACTOR = 1.0;

// --- Tree size constants (tweak these numbers as appropriate) ---
// Trunk height (meters)
const TREE_TRUNK_HEIGHT = 50;
// Trunk radius (width/depth of trunk box)
const TREE_TRUNK_RADIUS = 5;
// Leaves represented by a single Dodecahedron per tree. Radius (meters) of the dodecahedron.
const TREE_LEAF_DODECA_RADIUS = 15;
// Leaf material detail (optional). Keep as 0 for default.
const TREE_LEAF_DODECA_DETAIL = 0;

/**
 * Create a road band group: road block, center continuous marking and optional trees at edges.
 * Uses THREE.InstancedMesh for trees for high performance.
 */
export function createRoadBand(opts: RoadOptions): THREE.Group {
  const { centerX, centerZ, spanX, thicknessZ, topY, addTrees = true, treeSpacing } = opts;
  // fall back to defaults if caller didn't provide sizes
  const usedSpanX = typeof spanX === 'number' ? spanX : DEFAULT_ROAD_SPAN_X;
  const usedThicknessZ = typeof thicknessZ === 'number' ? thicknessZ : DEFAULT_ROAD_THICKNESS_Z;
  const group = new THREE.Group();
  group.userData = { kind: 'roadBand' };

  // Helper objects for InstancedMesh calculations
  const tempMatrix = new THREE.Matrix4();
  const ROAD_THICKNESS_Y = 0.12; // small thickness so road has some volume
  // Small Y-offset applied to all road primitives to avoid z-fighting with ground/water
  const ROAD_Y_OFFSET = 0.001; // increase slightly if z-fighting occurs

  // --- 1. ROAD MESH ---
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.45, metalness: 0.03 });
  roadMat.polygonOffset = true;
  roadMat.polygonOffsetFactor = 1;
  roadMat.polygonOffsetUnits = 1;
  // Ensure road writes depth/test so it's visible above planes that disable depthWrite
  try { (roadMat as any).depthWrite = true; (roadMat as any).depthTest = false; (roadMat as any).transparent = false; } catch {}
  const roadGeo = new THREE.BoxGeometry(usedSpanX, ROAD_THICKNESS_Y, usedThicknessZ);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(centerX, topY + ROAD_THICKNESS_Y / 2 + ROAD_Y_OFFSET, centerZ);
  // Force road to render last so it's not visually covered by transparent geometry
  roadMesh.renderOrder = 2000;
  try { roadMesh.visible = true; } catch {}
  (roadMesh as any).userData = { kind: 'road' };
  group.add(roadMesh);

  // --- 2. CENTER MARKING ---
  const markMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  try { (markMat as any).depthTest = false; (markMat as any).depthWrite = false; } catch {}
  const markThicknessZ = Math.max(0.2, Math.min(2.0, usedThicknessZ * 0.5));
  const markHeight = 0.04;
  const centerGeo = new THREE.BoxGeometry(usedSpanX * ROAD_MARK_LENGTH_FACTOR, markHeight, markThicknessZ);
  const centerLine = new THREE.Mesh(centerGeo, markMat);
  // Slightly raise the marking above the road surface and apply the same Y-offset
  centerLine.position.set(centerX, topY + ROAD_THICKNESS_Y / 2 + markHeight / 2 + 0.005 + ROAD_Y_OFFSET, centerZ);
  // Make sure the marking draws above the road
  centerLine.renderOrder = 2001;
  (centerLine as any).userData = { kind: 'roadMarking' };
  group.add(centerLine);

  // --- 3. TREES (INSTANCED OPTIMIZATION) ---
  if (addTrees) {
    const spacing = treeSpacing && treeSpacing > 0 ? treeSpacing : Math.max(8, Math.floor(usedSpanX / 10));
    const count = Math.max(1, Math.floor(usedSpanX / spacing));
    const startX = centerX - usedSpanX / 2 + usedSpanX / (count * 2);

    // Total number of trees (2 sides * count per side)
    const totalTrees = count * 2;

    // Define Geometries/Materials once
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1e, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e7d2a, roughness: 0.8 });

    // Ensure tree materials draw on top so trees remain visible when between camera and road
    try { (trunkMat as any).depthTest = false; (trunkMat as any).depthWrite = false; } catch {}
    try { (leafMat as any).depthTest = false; (leafMat as any).depthWrite = false; } catch {}

    const trunkHeight = TREE_TRUNK_HEIGHT;
    const trunkGeo = new THREE.CylinderGeometry(TREE_TRUNK_RADIUS, TREE_TRUNK_RADIUS, trunkHeight, 12);
    const dodeGeo = new THREE.DodecahedronGeometry(TREE_LEAF_DODECA_RADIUS, TREE_LEAF_DODECA_DETAIL);

    // CORE OPTIMIZATION: Instanced Meshes
    const instancedTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
    const instancedCanopies = new THREE.InstancedMesh(dodeGeo, leafMat, totalTrees);

    // Configuration: enable shadows and normal depth behavior so trees render correctly
    instancedTrunks.receiveShadow = true; instancedTrunks.castShadow = true;
    instancedCanopies.receiveShadow = true; instancedCanopies.castShadow = true;
    (instancedTrunks as any).userData = { kind: 'treeTrunkInstanced' };
    (instancedCanopies as any).userData = { kind: 'treeCanopyInstanced' };

    let instanceIndex = 0;

    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < count; i++) {
        const tx = startX + i * (usedSpanX / count);
        const tz = centerZ + side * (usedThicknessZ / 2 + 0.6); // slightly outside road band

        // 1. TRUNK POSITION
        const trunkCenterY = topY + trunkHeight / 2 + ROAD_Y_OFFSET;
        tempMatrix.makeTranslation(tx, trunkCenterY, tz);
        instancedTrunks.setMatrixAt(instanceIndex, tempMatrix);
        instancedTrunks.renderOrder = 2002;

        // 2. CANOPY POSITION
        const canopyCenterY = topY + trunkHeight + TREE_LEAF_DODECA_RADIUS * 0.2 + ROAD_Y_OFFSET;
        tempMatrix.makeTranslation(tx, canopyCenterY, tz);
        instancedCanopies.setMatrixAt(instanceIndex, tempMatrix);
        instancedCanopies.renderOrder = 2002;

        instanceIndex++;
      }
    }

    // Finalize InstancedMeshes and add to group
    instancedTrunks.instanceMatrix.needsUpdate = true;
    instancedCanopies.instanceMatrix.needsUpdate = true;

    group.add(instancedTrunks);
    group.add(instancedCanopies);

    // Color variability can be added here by setting per-instance colors on instancedCanopies
  }

  return group;
}
