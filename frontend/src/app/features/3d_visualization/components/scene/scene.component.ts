import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  Inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ThreeDataService, PortLayout, PortLayoutMeta } from '../../3d-data.service';
import { FormsModule } from '@angular/forms';
import { ModelLoaderService } from '../models/model-loader.service';
import { createDock } from '../models/dock.model';
import { createContainerYard } from '../models/container-yard.model';
import { createWarehouse } from '../models/warehouse.model';
import { createCrane } from '../models/crane.model';
import { createTruck } from '../models/truck.model';
import { LightingService } from '../lights/lighting.service';
import { CameraControlService } from '../camera-control/camera-control.service';
import {TranslationService} from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { firstValueFrom } from 'rxjs';
import { createVessel } from '../models/vessel.model';

/**
 * Component that sets up a Three.js scene to visualize port layouts in 3D.
 * It includes a canvas for rendering, a camera, lighting, and user interaction
 * for selecting different layouts and hovering over labels.
 */
@Component({
  selector: 'app-scene',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './scene.component.html',
  styleUrls: ['./scene.component.css']
})

/**
 * SceneComponent class that manages the Three.js scene for port layout visualization.
 * It handles initialization, layout loading, rendering, and user interactions.
 */
export class SceneComponent implements OnInit, OnDestroy {

  /**
   * Reference to the canvas element where Three.js will render the scene.
   */
  @ViewChild('canvas', {static: true}) canvasRef!: ElementRef<HTMLCanvasElement>;

  /**
   * Three.js renderer for rendering the scene.
   * @private
   */
  private renderer!: THREE.WebGLRenderer;

  /**
   * Three.js perspective camera for viewing the scene.
   * @private
   */
  private camera!: THREE.PerspectiveCamera;

  /**
   * Three.js scene containing all 3D objects.
   * @private
   */
  private scene!: THREE.Scene;

  /**
   * ID of the requestAnimationFrame loop for rendering.
   * @private
   */
  private animationId: number | null = null;

  /**
   * Root group containing all layout objects.
   * @private
   */
  private rootGroup = new THREE.Group();

  /**
   * Raycaster for detecting mouse interactions with labels.
   * @private
   */
  private raycaster = new THREE.Raycaster();

  /**
   * Normalized mouse coordinates for raycasting.
   * @private
   */
  private mouse = new THREE.Vector2();

  /**
   * Currently hovered label sprite.
   * @private
   */
  private hoveredLabel: THREE.Sprite | null = null;

  /**
   * OrbitControls for camera interaction.
   * @private
   */
  private controls: OrbitControls | null = null;

  /**
   * Cached global overview state (camera position/target/minDistance) to enable a reliable reset.
   * @private
   */
  private overviewState: { position: THREE.Vector3; target: THREE.Vector3; minDistance: number } | null = null;

  /**
   * Flag to track if user is currently dragging with controls.
   * @private
   */
  private controlsDragging = false;

  /**
   * List of available port layout metadata for selection.
   */
  availableLayouts: PortLayoutMeta[] = [];

  /**
   * Currently selected port layout metadata.
   */
  selectedLayout: PortLayoutMeta | null = null;

  /**
   * Constructor that injects necessary services and initializes the component.
   * @param zone - NgZone for running rendering outside Angular's zone.
   * @param data - ThreeDataService for fetching layout data.
   * @param platformId - Platform ID for checking if running in browser.
   * @param cdr - ChangeDetectorRef for triggering change detection.
   * @param models - ModelLoaderService for loading 3D models.
   * @param lighting - LightingService for adding lights to the scene.
   * @param cameraControl - CameraControlService for managing camera behavior.
   */
  constructor(
    private zone: NgZone,
    private data: ThreeDataService,
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef,
    private models: ModelLoaderService,
    private lighting: LightingService,
    private cameraControl: CameraControlService
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  // inject auth via signal inside class (avoid changing constructor signature)
  private auth = inject(AuthService);

  /**
   * Flag indicating if the code is running in a browser environment.
   * @private
   */
  private isBrowser: boolean;

  /**
   * Translation service for internationalization.
   * @private
   */
  private tService = inject(TranslationService);
  t = this.tService;

  /**
   * Initialize renderer, scene, camera and subscribe to layout metadata.
   * When the list of layouts arrives, automatically load the first layout.
   */
  ngOnInit(): void {
    if (!this.isBrowser) return;

    const canvas = this.canvasRef.nativeElement;

    this.renderer = this.createRenderer(canvas);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    // Configure shadows on the renderer
    this.lighting.configureRenderer(this.renderer);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x81979E);

    this.camera = this.cameraControl.createCamera(canvas);

    // Initialize OrbitControls for camera interaction
    const initialFit = this.cameraControl.fitToObjects(this.camera, []);
    this.controls = this.cameraControl.createOrbitControls(
      this.camera,
      this.renderer.domElement,
      {
        target: initialFit?.center || new THREE.Vector3(),
        minDistance: initialFit?.minDistance || 200
      }
    );

    // Track dragging state to pause label hover during interaction
    this.controls.addEventListener('start', () => (this.controlsDragging = true));
    this.controls.addEventListener('end', () => (this.controlsDragging = false));

    this.lighting.addDefaultLights(this.scene);

    this.scene.add(this.rootGroup);

    this.data.listLayouts().subscribe({
      next: metas => {
        this.availableLayouts = metas;
        // Do not auto-select or auto-load; wait for user selection
        this.selectedLayout = null;
        this.cdr.markForCheck();
      },
      error: _ => {
        const fallback: PortLayoutMeta = {fileName: 'port_layout_1', displayName: 'port_layout_1'};
        this.availableLayouts = [fallback];
        // Do not auto-select on failure either; still let user choose
        this.selectedLayout = null;
        this.cdr.markForCheck();
      }
    });

    this.startLoop();
    window.addEventListener('resize', this.handleResize);

    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('click', this.onCanvasClick);
  }

  /**
   * Clean up listeners and GPU resources (renderer) when the component is destroyed.
   */
  ngOnDestroy(): void {
    if (!this.isBrowser) return;

    window.removeEventListener('resize', this.handleResize);
    this.canvasRef?.nativeElement?.removeEventListener('mousemove', this.onMouseMove);
    this.canvasRef?.nativeElement?.removeEventListener('click', this.onCanvasClick);
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.renderer.dispose();
    this.controls?.dispose();
  }

  /**
   * Trigger a layout reload when the selected layout changes in the UI.
   */
  onLayoutChange(meta: PortLayoutMeta | null) {
    this.selectedLayout = meta;
    if (meta) this.loadSelectedLayout();
  }

  /**
   * Reset camera to global overview showing all objects in the scene.
   */
  resetToGlobalView(): void {
    if (!this.controls) return;

    // Prefer stored overview state, if available
    if (this.overviewState) {
      const cfg = this.cameraControl.getConfig();

      // Restore position and target
      this.camera.position.copy(this.overviewState.position);
      this.controls.target.copy(this.overviewState.target);

      // Restore distances and speeds to defaults/global
      this.controls.minDistance = this.overviewState.minDistance;
      this.controls.maxDistance = cfg.orbitControls.maxDistance;
      this.controls.rotateSpeed = cfg.orbitControls.rotateSpeed;
      this.controls.zoomSpeed = cfg.orbitControls.zoomSpeed;

      // Ensure orientation is consistent and apply
      this.camera.lookAt(this.controls.target);
      this.controls.update();
      return;
    }

    // Fallback: compute from current scene if overviewState is not set yet
    const allObjects: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      const kind = (o as any).userData?.kind;
      if (kind && kind !== 'ground' && kind !== 'water' && kind !== 'label') {
        allObjects.push(o);
      }
    });

    if (allObjects.length === 0) return;

    const fitResult = this.cameraControl.fitToObjects(this.camera, allObjects);
    if (fitResult) {
      const cfg = this.cameraControl.getConfig();
      this.controls.target.copy(fitResult.center);
      this.controls.minDistance = fitResult.minDistance;
      this.controls.maxDistance = cfg.orbitControls.maxDistance;
      this.controls.rotateSpeed = cfg.orbitControls.rotateSpeed;
      this.controls.zoomSpeed = cfg.orbitControls.zoomSpeed;
      this.controls.update();

      // Save snapshot now that we have one
      this.overviewState = {
        position: this.camera.position.clone(),
        target: fitResult.center.clone(),
        minDistance: fitResult.minDistance
      };
    }
  }

  /**
   * Request the full layout JSON for the currently selected layout and render it.
   */
  private loadSelectedLayout() {
    if (!this.selectedLayout) return;
    // Fetch static layout first
    this.data.getLayout(this.selectedLayout.fileName).subscribe(async layout => {
      console.log('[3D] Static layout loaded:', {
        cranes: layout.cranes?.length || 0,
        trucks: layout.trucks?.length || 0,
        vessels: layout.vessels?.length || 0
      });

      // Guests and other users can always see the static layout (docks/yards/warehouses).
      // If the current user is authorized to see resource layouts, fetch resources and merge them into the layout
      const role = this.auth.role;
      console.log('[3D] Current user role:', role);

      // Guests should also have access to the full layout resources per request
      if (role === 'LogisticsOperator' || role === 'PortAuthority' || role === 'Guest' || role === 'Admin') {
        console.log('[3D] Role authorized, fetching resources...');
        try {
          const res = await firstValueFrom(this.data.getLayoutResources(this.selectedLayout!.fileName));
          console.log('[3D] resources response:', res);

          if (res && res.cranes && Array.isArray(res.cranes)) {
            console.log('[3D] Merging', res.cranes.length, 'cranes from resources');
            layout.cranes = (layout.cranes || []).concat(res.cranes);
          } else {
            console.warn('[3D] No cranes in resources response');
          }

          if (res && res.trucks && Array.isArray(res.trucks)) {
            console.log('[3D] Merging', res.trucks.length, 'trucks from resources');
            layout.trucks = (layout.trucks || []).concat(res.trucks);
          } else {
            console.warn('[3D] No trucks in resources response');
          }

          // Merge vessels from resources so renderLayout can instantiate them
          if (res && res.vessels && Array.isArray(res.vessels)) {
            console.log('[3D] Merging', res.vessels.length, 'vessels from resources');
            layout.vessels = (layout.vessels || []).concat(res.vessels);
          } else {
            console.warn('[3D] No vessels in resources response');
          }

          console.log('[3D] Layout after merging resources:', {
            cranes: layout.cranes?.length || 0,
            trucks: layout.trucks?.length || 0,
            vessels: layout.vessels?.length || 0
          });
        } catch (err) {
          console.error('[3D] ERROR fetching layout resources:', err);
          console.warn('[3D] failed to fetch layout resources', this.selectedLayout?.fileName, err);
        }
      } else {
        console.warn('[3D] Role not authorized to fetch resources:', role);
      }

      // Render using the (possibly merged) layout object
      this.renderLayout(layout);
    });
  }

  /**
   * Clear previous objects and build the scene for the provided layout JSON.
   * Steps:
   * - Create a ground plane sized relative to the layout dimensions.
   * - Load docks first and compute a single water plane covering the docks area.
   * - Load yards and warehouses.
   * - Frame the camera to include all objects.
   */
  private async renderLayout(layout: PortLayout) {
    this.rootGroup.clear();

    // Log layout contents for debugging purposes
    console.log('[3D DEBUG] Layout received:', {
      cranes: layout.cranes?.length || 0,
      trucks: layout.trucks?.length || 0,
      vessels: layout.vessels?.length || 0,
      yards: layout.yards?.length || 0,
      warehouses: layout.warehouses?.length || 0
    });

    // ===================================================================
    // GROUND CONFIGURATION PARAMETERS
    // ===================================================================

    const gw = (layout.dimensions.width || 1000) * 1.8;
    const gl = (layout.dimensions.length || 1000) * 1.8;

    // 1. GROUND THICKNESS (in 3D units)
    const groundThickness = 20;

    // 2. CUSTOM GROUND SHAPE
    // Define the top-down polygon points that form the ground surface (XZ plane).
    // Coordinates are specified relative to the scene origin (0,0).
    const groundShapePoints = [
      // two parallel strips for docks
      [-gw/2, -gl/2],               // start at bottom-left of main area
      [-gw/2 - 1600, -gl/2],        // extend first strip (1600 units for 2 vessels) - DOCK 1
      [-gw/2 - 1600, -gl/2 - 200],  // lower the first strip (200 units width)
      [-gw/2, -gl/2 - 200],         // back to main area
      [-gw/2, -gl/2 - 700],         // gap between strips (500 units)
      [-gw/2 - 1600, -gl/2 - 700],  // extend second strip (1600 units for 2 vessels) - DOCK 2
      [-gw/2 - 1600, -gl/2 - 900],  // lower the second strip (200 units width)
      [-gw/2, -gl/2 - 900],         // back to main area
      [gw/2, -gl/2 - 900],          // move to right edge
      [gw/2, gl/2],                 // top-right corner
      [-gw/2, gl/2],                // top-left corner
      [-gw/2, -gl/2]                // close polygon
    ];

    // 3. GROUND TEXTURE PATHS
    const groundTexturePaths = {
      // Use absolute paths into the `public/textures` folder so the dev server serves them reliably
      color: '/textures/Ground021_2K-JPG_Color.jpg',
      roughness: '/textures/Ground021_2K-JPG_Roughness.jpg',
      normal: '/textures/Ground021_2K-JPG_NormalGL.jpg'
    };

    // 4. TEXTURE REPEAT FACTOR (bigger -> more repeats)
    const textureRepeatFactor = 100;

    // 5. MATERIAL PROPERTIES
    const groundMaterialProps = {
      roughness: 0.9,
      metalness: 0.0,
      color: 0x888888
    };

    // APPLICATION - CREATE CUSTOM SHAPED GROUND
    let groundMaterial: THREE.MeshStandardMaterial;

    try {
      // Load textures
      const colorTexture = await this.models.getTexture(groundTexturePaths.color);
      const roughnessTexture = await this.models.getTexture(groundTexturePaths.roughness);
      const normalTexture = await this.models.getTexture(groundTexturePaths.normal);

      // Configure wrapping and repeat
      const textures = [colorTexture, roughnessTexture, normalTexture];
      const repeatX = gw / textureRepeatFactor;
      const repeatZ = gl / textureRepeatFactor;

      textures.forEach(tex => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatZ);
        tex.needsUpdate = true;
      });

      groundMaterial = new THREE.MeshStandardMaterial({
        map: colorTexture,
        roughnessMap: roughnessTexture,
        normalMap: normalTexture,
        normalScale: new THREE.Vector2(1, 1),
        roughness: groundMaterialProps.roughness,
        metalness: groundMaterialProps.metalness,
        side: THREE.DoubleSide // Ensure the material is visible from both sides
      });
      console.log('Ground texture loaded successfully');
    } catch (e) {
      console.warn('Failed to load ground texture, using solid color:', e);
      groundMaterial = new THREE.MeshStandardMaterial({
        color: groundMaterialProps.color,
        roughness: groundMaterialProps.roughness,
        metalness: groundMaterialProps.metalness,
        side: THREE.DoubleSide
      });
    }

    // Create custom-shaped ground using Shape and ExtrudeGeometry
    const groundShape = new THREE.Shape();
    groundShape.moveTo(groundShapePoints[0][0], groundShapePoints[0][1]);
    for (let i = 1; i < groundShapePoints.length; i++) {
      groundShape.lineTo(groundShapePoints[i][0], groundShapePoints[i][1]);
    }

    // Insert a rectangular hole between the two dock strips to create a water area.
    // The hole coordinates are computed using the same offsets as the dock strips so
    // the resulting water patch aligns with the intended quay area.
    try {
      const holeMargin = 0; // margin from strip edges when constructing the hole
      const holeLeft = -gw/2 - 1600 + holeMargin; // left X of the hole (local layout units)
      const holeRight = -gw/2 - holeMargin;       // right X of the hole
      const holeTop = -gl/2 - 200 + holeMargin;   // top Z of the hole (closer to first strip)
      const holeBottom = -gl/2 - 700 - holeMargin; // bottom Z of the hole (closer to second strip)

      // Always add the hole for the water area, assuming dimensions are correct
      // if (holeRight - holeLeft > 10 && holeTop - holeBottom < -10) {
      const holePath = new THREE.Path();
      holePath.moveTo(holeLeft, holeTop);
      holePath.lineTo(holeRight, holeTop);
      holePath.lineTo(holeRight, holeBottom);
      holePath.lineTo(holeLeft, holeBottom);
      groundShape.holes = groundShape.holes || [];
      groundShape.holes.push(holePath);
      console.log('[3D] ✓ Added ground hole for central water at', {holeLeft, holeRight, holeTop, holeBottom});
      // }
    } catch (e) {
      console.warn('[3D] Failed to add central water hole to ground shape', e);
    }

    const extrudeSettings = {
      depth: groundThickness,
      bevelEnabled: false
    };

    const groundGeometry = new THREE.ExtrudeGeometry(groundShape, extrudeSettings);

    // Rotate geometry to lie on the horizontal XZ plane
    groundGeometry.rotateX(-Math.PI / 2);

    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.position.set(0, -groundThickness, 0); // Position so top sits at Y=0
    ground.receiveShadow = true;
    ground.castShadow = true;
    (ground as any).userData.kind = 'ground';
    this.rootGroup.add(ground);

    console.log('Ground mesh added to scene with custom shape');

    // Add water only in holes inside the ground shape (if any holes are defined).
    // If the ground shape contains hole paths, create a water mesh matching each hole.
    try {
      if (groundShape.holes && groundShape.holes.length > 0) {
        const waterMaterialBase = new THREE.MeshStandardMaterial({
          color: 0x0077be,
          opacity: 0.85,
          transparent: true,
          metalness: 0.1,
          roughness: 0.3,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: 1,
          side: THREE.DoubleSide
        });

        let holeIndex = 0;
        for (const holePath of groundShape.holes) {
          const pts = holePath.getPoints();
          if (!pts || pts.length < 3) {
            holeIndex++;
            continue;
          }

          // Build a shape geometry for the hole and orient it to lie on the XZ plane
          const holeShape = new THREE.Shape(pts as any);
          const holeGeo = new THREE.ShapeGeometry(holeShape);
          holeGeo.rotateX(-Math.PI / 2);

          const waterMesh = new THREE.Mesh(holeGeo, waterMaterialBase.clone());
          // Position water slightly below the ground top to avoid z-fighting while keeping it visible
          waterMesh.position.set(0, -0.1, 0);
          waterMesh.renderOrder = 999; // ensure water renders after ground where necessary
          waterMesh.receiveShadow = true;
          (waterMesh as any).userData = { kind: 'water', holeIndex };
          this.rootGroup.add(waterMesh);

          holeIndex++;
        }

        console.log('[3D] ✓ Water added for ground holes:', groundShape.holes.length);
      } else {
        console.log('[3D] No ground holes found — no water meshes added.');
      }
    } catch (e) {
      console.warn('[3D] failed to create water-for-holes', e);
    }

    const all: THREE.Object3D[] = [];

    // ===================================================================
    // DOCK CREATION
    // ===================================================================
    // Prefer docks provided by the loaded layout (HTTP resources). Instantiate
    // each dock using the GLB-based factory `createDock`.

    if (layout.docks && layout.docks.length > 0) {
      for (const d of layout.docks) {
        try {
          const dockObj = await createDock(d as any, this.models);
          this.rootGroup.add(dockObj);
          all.push(dockObj);
          console.log('[3D] ✓ Dock created from layout:', (d as any).id || (d as any).name || 'unknown');
        } catch (e) {
          console.warn('[3D] ✗ failed to create dock from layout', (d as any).id, e);
        }
      }
    } else {
      // No procedural fallback: this scene expects docks to come from layout resources.
      console.warn('[3D] No layout.docks found — no docks will be created.');
    }

    // Add cranes defined in the layout (placed near docks / yards)
    console.log('[3D] Starting to load cranes, count:', layout.cranes?.length || 0);
    for (const c of layout.cranes || []) {
      try {
        console.log('[3D] Loading crane:', c.id, 'at', c.x, c.y, c.z);
        const obj = await createCrane(c, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
        console.log('[3D] ✓ Crane loaded successfully:', c.id);
      } catch (e) {
        console.warn('[3D] ✗ failed to load crane model for', c.id, e);
      }
    }
    console.log('[3D] Finished loading cranes. Total objects in all:', all.length);

    // Add trucks defined in the layout
    console.log('[3D] Starting to load trucks, count:', layout.trucks?.length || 0);
    for (const t of layout.trucks || []) {
      try {
        console.log('[3D] Loading truck:', t.id, 'at', t.x, t.y, t.z);
        const obj = await createTruck(t, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
        console.log('[3D] ✓ Truck loaded successfully:', t.id);
      } catch (e) {
        console.warn('[3D] ✗ failed to load truck model for', t.id, e);
      }
    }
    console.log('[3D] Finished loading trucks. Total objects in all:', all.length);

    // Add vessels defined in the layout
    for (const v of layout.vessels || []) {
      try {
        const obj = await createVessel(v, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
      } catch (e) {
        console.warn('[3D] failed to load vessel model for', v.id, e);
      }
    }

    for (const y of layout.yards || []) {
      const obj = await createContainerYard(y, this.models);
      (obj as any).userData.kind = 'containerYard';
      (obj as any).userData.name = y.id;
      this.rootGroup.add(obj);
      all.push(obj);
    }

    for (const w of layout.warehouses || []) {
      const obj = await createWarehouse(w, this.models);
      (obj as any).userData.kind = 'warehouse';
      (obj as any).userData.name = w.id;
      this.rootGroup.add(obj);
      all.push(obj);
    }

    const fitResult = this.fitCamera(all);
    if (fitResult && this.controls) {
      this.controls.target.copy(fitResult.center);
      this.controls.minDistance = fitResult.minDistance;
      this.controls.update();

      // Save an overview snapshot to use when resetting the view later
      this.overviewState = {
        position: this.camera.position.clone(),
        target: fitResult.center.clone(),
        minDistance: fitResult.minDistance
      };
    }

    // Note: resources are fetched and merged before calling renderLayout in `loadSelectedLayout`.
    // Do not load resources here to avoid double-fetching and ensure authorization check happens once.

    // Expose minimal stats for e2e tests (safe in browser only)
    try {
      const w = (window as any);
      const stats = {objectCount: this.rootGroup.children.length} as any;
      let groundCount = 0, waterCount = 0;
      this.rootGroup.traverse(o => {
        const k = (o as any).userData?.kind;
        if (k === 'ground') groundCount++;
        if (k === 'water') waterCount++;
      });
      stats.groundCount = groundCount;
      stats.waterCount = waterCount;
      w.__sceneStats = stats;
    } catch {
    }
  }

  /**
   * Position the camera to fit all provided objects inside the view frustum.
   * Returns the center point and recommended minDistance.
   */
  private fitCamera(objs: THREE.Object3D[]): { center: THREE.Vector3; minDistance: number } | null {
    return this.cameraControl.fitToObjects(this.camera, objs);
  }

  /**
   * Start the requestAnimationFrame loop that renders the scene every frame.
   */
  private startLoop() {
    this.zone.runOutsideAngular(() => {
      const loop = () => {
        this.animationId = requestAnimationFrame(loop);
        // Update controls for damping
        this.controls?.update();

        // Free camera - no position constraints
        // this.cameraControl.enforceCameraConstraints(this.camera, -1000);

        this.renderer.render(this.scene, this.camera);
      };
      loop();
    });
  }
  /**
   * Resize handler that updates renderer size and camera projection.
   */
  private handleResize = () => {
    const canvas = this.renderer.domElement;
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  };

  /**
   * Mouse-move handler used for label hover effects (enlarges the label under the cursor).
   * Pauses during camera control dragging to avoid conflicts.
   */
  private onMouseMove = (event: MouseEvent) => {
    if (this.controlsDragging) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    const labels: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      if ((o as any).userData?.isLabel) labels.push(o);
    });

    const intersects = this.raycaster.intersectObjects(labels, false);
    const hit = (intersects[0]?.object as THREE.Sprite) || null;

    if (this.hoveredLabel && this.hoveredLabel !== hit) {
      const base = (this.hoveredLabel as any).userData?.baseScale || {x: 360, y: 120};
      this.hoveredLabel.scale.set(base.x, base.y, 1);
      this.hoveredLabel = null;
    }

    if (hit) {
      this.hoveredLabel = hit;
      const base = (this.hoveredLabel as any).userData?.baseScale || {x: 360, y: 120};
      this.hoveredLabel.scale.set(base.x * 1.25, base.y * 1.25, 1);
    }
  };

  /**
   * Click handler for selecting and focusing on objects.
   */
  private onCanvasClick = (event: MouseEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // First, check if we clicked on a label
    const labels: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      if ((o as any).userData?.isLabel) {
        labels.push(o);
      }
    });

    const labelIntersects = this.raycaster.intersectObjects(labels, false);
    if (labelIntersects.length > 0) {
      // Clicked on a label - find its parent object
      const clickedLabel = labelIntersects[0].object;
      const parentObject = (clickedLabel as any).userData?.parentObject;

      if (parentObject && this.controls) {
        const objectType = (parentObject as any).userData?.['kind'] || 'default';
        console.log(`Focusing on ${objectType} via label:`, (parentObject as any).userData?.['name'] || 'unnamed');

        // Focus camera on the parent object
        this.cameraControl.focusOnObject(
          this.camera,
          this.controls,
          parentObject,
          objectType
        );
        return;
      }
    }

    // If no label clicked, check for direct object clicks (exclude ground and water)
    const clickableObjects: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      const kind = (o as any).userData?.kind;
      if (kind && kind !== 'ground' && kind !== 'water') {
        clickableObjects.push(o);
      }
    });

    const intersects = this.raycaster.intersectObjects(clickableObjects, true);

    if (intersects.length > 0) {
      // Find the parent object with userData.kind
      let selectedObject: THREE.Object3D | null = intersects[0].object;
      while (selectedObject && !(selectedObject as any).userData?.kind) {
        selectedObject = selectedObject.parent;
      }

      if (selectedObject && (selectedObject as any).userData?.kind && this.controls) {
        const objectType = (selectedObject as any).userData['kind'];
        console.log(`Focusing on ${objectType}:`, (selectedObject as any).userData['name'] || 'unnamed');

        // Focus camera on the selected object with type-specific settings
        this.cameraControl.focusOnObject(
          this.camera,
          this.controls,
          selectedObject,
          objectType
        );
      }
    }
  };

  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    return new THREE.WebGLRenderer({canvas, antialias: true});
  }
}
