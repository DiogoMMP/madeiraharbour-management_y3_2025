// Purpose: Create an instanced solar park optimized for performance with generated panel textures.

import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import {createLabelSprite} from '../../three-helpers';

/**
 * Options required to create the solar park.
 * The dimensions (spanX, thicknessZ) should represent the available area
 * where the panels will be placed.
 */
export type SolarParkOptions = {
  centerX: number;      // Center X position (along the road's span)
  centerZ: number;      // Center Z position (in the middle of the space between roads)
  spanX: number;        // Length of the park along X (e.g., the road length)
  thicknessZ: number;   // Width of the park along Z (e.g., the gap between roads)
  topY: number;         // Surface Y level where the supports start
};

// --- Panel Constants (Dimensions in World Units / Meters) ---
// Note: values may be adjusted to better match scene scale.
const PANEL_LENGTH_X = 100;    // Length of a single panel along the span (X axis)
const PANEL_WIDTH_Z = 80;     // Width of a single panel (Z axis)
const PANEL_THICKNESS_Y = 10; // Thickness of the panel material
const PANEL_TILT_DEG = 25;     // Tilt angle for aesthetics and realism

// --- Spacing and Gap Management ---
const GAP_X = 5; // Space between panels along X (for maintenance)
const GAP_Z = 5.0; // Space between rows along Z (for shadow management)


// --- UTILITY: Function to generate solar cell pattern texture ---
function createSolarCellTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Base background (very dark blue)
  ctx.fillStyle = '#081827';
  ctx.fillRect(0, 0, size, size);

  // Fewer cells per tile so each panel shows distinct cells
  const cellCount = 4; // 4x4 cells per texture tile
  const cellSize = size / cellCount;

  // Colors
  const cellFill = '#0b2a44'; // slightly lighter dark blue for cell interior
  const borderColor = '#B5B8B1'; // grey metal border

  // Padding inside each cell so border is visible
  const pad = Math.max(1, Math.floor(cellSize * 0.08));

  ctx.lineWidth = Math.max(1, Math.floor(cellSize * 0.06));
  ctx.strokeStyle = borderColor;

  for (let y = 0; y < cellCount; y++) {
    for (let x = 0; x < cellCount; x++) {
      const px = Math.round(x * cellSize + pad);
      const py = Math.round(y * cellSize + pad);
      const w = Math.round(cellSize - pad * 2);
      const h = Math.round(cellSize - pad * 2);
      // cell interior
      ctx.fillStyle = cellFill;
      ctx.fillRect(px, py, w, h);
      // metal border
      ctx.strokeStyle = borderColor;
      ctx.strokeRect(px, py, w, h);
    }
  }

  // Small subtle highlight lines to emulate glass reflection
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = Math.max(1, Math.floor(cellSize * 0.02));
  for (let i = 0; i < cellCount; i++) {
    const offset = Math.round((i + 0.25) * cellSize);
    ctx.beginPath(); ctx.moveTo(0, offset); ctx.lineTo(size, offset); ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // Repeat the texture across the entire panel: choose a low repeat so each panel shows few cells
  texture.repeat.set(Math.max(1, Math.round(PANEL_LENGTH_X / 50)), Math.max(1, Math.round(PANEL_WIDTH_Z / 40)));
  texture.needsUpdate = true;
  return texture;
}


/**
 * Creates an instanced solar park for high performance drawing.
 * It calculates the grid of panels based on the provided spanX and thicknessZ.
 */
export function createSolarPark(optsOrEntity: SolarParkOptions | LayoutEntity, models?: ModelLoaderService): THREE.Group {
  // Allow caller to pass either SolarParkOptions or a LayoutEntity from the layout JSON
  let centerX: number, centerZ: number, spanX: number, thicknessZ: number, topY: number;
  let entity: LayoutEntity | undefined; // preserve the entity when provided so it can be used for labels

  if ((optsOrEntity as LayoutEntity).x !== undefined && (optsOrEntity as LayoutEntity).z !== undefined) {
    entity = optsOrEntity as LayoutEntity;
    centerX = entity.x ?? 0;
    centerZ = entity.z ?? 0;
    // Map layout fields width/length/height -> spanX/thicknessZ/topY
    spanX = entity.width ?? 0;
    thicknessZ = entity.length ?? 0;
    topY = entity.y ?? 0;
  } else {
    const opts = optsOrEntity as SolarParkOptions;
    centerX = opts.centerX; centerZ = opts.centerZ; spanX = opts.spanX; thicknessZ = opts.thicknessZ; topY = opts.topY;
  }

  try {
    console.debug('[3D][solar-park] createSolarPark', { centerX, centerZ, spanX, thicknessZ, topY });
  } catch (e) { /* ignore */ }

  // reference optional models parameter to avoid TS unused-parameter warning (reserved for future use)
  if (models) { /* noop - model loading reserved */ }

  const group = new THREE.Group();
  group.userData = { kind: 'solarPark' };

  // Helpers for Instancing
  const tempMatrix = new THREE.Matrix4();
  const rotationAngle = THREE.MathUtils.degToRad(PANEL_TILT_DEG);

  // --- CALCULATE GRID LAYOUT ---
  // Calculates number of panels based on total available area.
  const panelTotalX = PANEL_LENGTH_X + GAP_X;
  const panelTotalZ = PANEL_WIDTH_Z + GAP_Z;

  // Calculate number of columns (along X) and rows (along Z)
  const cols = Math.max(1, Math.floor(spanX / panelTotalX));
  const rows = Math.max(1, Math.floor(thicknessZ / panelTotalZ)); // Use thicknessZ to calculate rows

  const totalInstances = cols * rows;

  // Compute the natural grid width (panels + internal gaps) and a scale factor to stretch/shrink panels in X
  const gridPanelsWidth = cols * PANEL_LENGTH_X + Math.max(0, cols - 1) * GAP_X;
  const gridPanelsLength = rows * PANEL_WIDTH_Z + Math.max(0, rows - 1) * GAP_Z; // Calculate grid length in Z

  const scaleX = gridPanelsWidth > 0 ? spanX / gridPanelsWidth : 1;
  const scaleZ = gridPanelsLength > 0 ? thicknessZ / gridPanelsLength : 1;

  // Starting X computed so the grid is centered on centerX
  const actualPanelLengthX = PANEL_LENGTH_X * scaleX;
  const actualPanelWidthZ = PANEL_WIDTH_Z * scaleZ;

  const actualGapX = GAP_X * scaleX;
  const actualGapZ = GAP_Z * scaleZ;

  const stepX = actualPanelLengthX + actualGapX;
  const stepZ = actualPanelWidthZ + actualGapZ;

  const totalEffectiveWidthX = cols * stepX - actualGapX;
  const totalEffectiveWidthZ = rows * stepZ - actualGapZ;

  const startX = centerX - totalEffectiveWidthX / 2 + stepX / 2;
  const startZ = centerZ - totalEffectiveWidthZ / 2 + stepZ / 2;


  // Safety check for empty geometry
  if (totalInstances === 0) {
    console.warn('[Solar Park] Area too small for panels. Returning empty group.');
    return group;
  }

  // --- MATERIAL SETUP ---

  // Create the Solar Cell pattern texture
  const solarCellTexture = createSolarCellTexture();

  // Panel Material (Dark, reflective, metallic, with cell pattern)
  const panelMat = new THREE.MeshStandardMaterial({
    map: solarCellTexture, // Apply the generated cell pattern
    color: 0xffffff, // Use white base color so map shows true color
    roughness: 0.1,
    metalness: 0.9,
    // Keep panels opaque and write to depth buffer to avoid semi-transparent artifacts
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    side: THREE.FrontSide
  });

  // --- GEOMETRIES ---

  // Panel Geometry (BoxGeometry)
  const panelGeo = new THREE.BoxGeometry(PANEL_LENGTH_X, PANEL_THICKNESS_Y, PANEL_WIDTH_Z);

  // --- INSTANCED MESHES ---

  // CORE OPTIMIZATION: Instanced Mesh for all panels
  const instancedPanels = new THREE.InstancedMesh(panelGeo, panelMat, totalInstances);

  instancedPanels.castShadow = true;
  // Ensure instanced panels both cast and receive shadows
  instancedPanels.receiveShadow = true;

  let instanceIndex = 0;

  // --- POSITIONING LOOP ---
  // Panels positioned slightly above the ground (clearance) without drawing support geometry.
  const PANEL_CLEARANCE = 20; // meters above the topY surface (raised per user request)
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const tx = startX + c * stepX;
      const tz = startZ + r * stepZ;

      // 1. PANEL POSITION & ROTATION
      const panelCenterY = topY + PANEL_THICKNESS_Y / 2 + PANEL_CLEARANCE;
      const pos = new THREE.Vector3(tx, panelCenterY, tz);
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotationAngle, 0, 0, 'YXZ'));
      tempMatrix.compose(pos, quat, new THREE.Vector3(scaleX, 1, scaleZ));
      instancedPanels.setMatrixAt(instanceIndex, tempMatrix);

      instanceIndex++;
    }
  }

  // Finalize InstancedMeshes and add to group
  instancedPanels.instanceMatrix.needsUpdate = true;
  group.add(instancedPanels);

  // Ensure every mesh in this group (including any nested meshes) has shadows enabled
  // This mirrors the pattern used in `warehouse.model.ts` where loaded GLB meshes
  // are traversed and have `castShadow` / `receiveShadow` set.
  group.traverse((n: any) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });

  try {
    // Use the entity id for the label when available, otherwise fall back to a generic text
    const labelText = entity?.id ?? 'Solar Park';
    const label = createLabelSprite(labelText);
    group.updateMatrixWorld(true);
    const bboxF = new THREE.Box3().setFromObject(group);
    const topYF = bboxF.max.y;
    const centerF = bboxF.getCenter(new THREE.Vector3());
    const worldLabelPosF = new THREE.Vector3(centerF.x, topYF + 20, centerF.z);
    const localLabelPosF = group.worldToLocal(worldLabelPosF.clone());
    label.position.copy(localLabelPosF);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) { /* ignore label failures */ }

  return group;
}
