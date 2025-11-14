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
import { ThreeDataService, PortLayout, PortLayoutMeta } from '../../3d-data.service';
import { FormsModule } from '@angular/forms';
import { ModelLoaderService } from '../models/model-loader.service';
import { createDock } from '../models/dock.model';
import { createContainerYard } from '../models/container-yard.model';
import { createWarehouse } from '../models/warehouse.model';
import { LightingService } from '../lights/lighting.service';
import { CameraControlService } from '../camera-control/camera-control.service';
import {TranslationService} from '../../../../services/translation/translation.service';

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
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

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

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x81979E);

    this.camera = this.cameraControl.createCamera(canvas);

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
        const fallback: PortLayoutMeta = { fileName: 'port_layout_1', displayName: 'port_layout_1' };
        this.availableLayouts = [fallback];
        // Do not auto-select on failure either; still let user choose
        this.selectedLayout = null;
        this.cdr.markForCheck();
      }
    });

    this.startLoop();
    window.addEventListener('resize', this.handleResize);

    canvas.addEventListener('mousemove', this.onMouseMove);
  }

  /**
   * Clean up listeners and GPU resources (renderer) when the component is destroyed.
   */
  ngOnDestroy(): void {
    if (!this.isBrowser) return;

    window.removeEventListener('resize', this.handleResize);
    this.canvasRef?.nativeElement?.removeEventListener('mousemove', this.onMouseMove);
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.renderer.dispose();
  }

  /**
   * Trigger a layout reload when the selected layout changes in the UI.
   */
  onLayoutChange(meta: PortLayoutMeta | null) {
    this.selectedLayout = meta;
    if (meta) this.loadSelectedLayout();
  }

  /**
   * Request the full layout JSON for the currently selected layout and render it.
   */
  private loadSelectedLayout() {
    if (!this.selectedLayout) return;
    this.data.getLayout(this.selectedLayout.fileName).subscribe(layout => this.renderLayout(layout));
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

    const gw = (layout.dimensions.width || 1000) * 1.8;
    const gl = (layout.dimensions.length || 1000) * 1.8;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(gw, gl),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, 0);
    (ground as any).userData.kind = 'ground';
    this.rootGroup.add(ground);

    const all: THREE.Object3D[] = [];
    const docksLoaded: THREE.Object3D[] = [];

    for (const d of layout.docks || []) {
      const obj = await createDock(d, this.models);
      this.rootGroup.add(obj);
      all.push(obj);
      docksLoaded.push(obj);
    }

    if (docksLoaded.length > 0) {
      const dockBox = new THREE.Box3();
      docksLoaded.forEach(d => dockBox.expandByObject(d));

      const size = new THREE.Vector3();
      dockBox.getSize(size);

      const center = new THREE.Vector3();
      dockBox.getCenter(center);

      const waterW = size.x + 40;
      const waterL = size.z + 60;

      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(waterW, waterL),
        new THREE.MeshStandardMaterial({
          color: 0x0a3d62,
          opacity: 0.9,
          transparent: true,
          metalness: 0.02,
          roughness: 0.35
        })
      );

      water.rotation.x = -Math.PI / 2;
      water.position.set(center.x, -0.05, center.z);
      (water as any).userData.kind = 'water';

      this.rootGroup.add(water);
    }

    for (const y of layout.yards || []) {
      const obj = await createContainerYard(y, this.models);
      this.rootGroup.add(obj);
      all.push(obj);
    }

    for (const w of layout.warehouses || []) {
      const obj = await createWarehouse(w, this.models);
      this.rootGroup.add(obj);
      all.push(obj);
    }

    this.fitCamera(all);

    // Expose minimal stats for e2e tests (safe in browser only)
    try {
      const w = (window as any);
      const stats = { objectCount: this.rootGroup.children.length } as any;
      let groundCount = 0, waterCount = 0;
      this.rootGroup.traverse(o => {
        const k = (o as any).userData?.kind;
        if (k === 'ground') groundCount++;
        if (k === 'water') waterCount++;
      });
      stats.groundCount = groundCount;
      stats.waterCount = waterCount;
      w.__sceneStats = stats;
    } catch {}
  }

  /**
   * Position the camera to fit all provided objects inside the view frustum.
   */
  private fitCamera(objs: THREE.Object3D[]) {
    this.cameraControl.fitToObjects(this.camera, objs);
  }

  /**
   * Start the requestAnimationFrame loop that renders the scene every frame.
   * Rendering runs outside Angular's zone to avoid unnecessary change detection.
   */
  private startLoop() {
    this.zone.runOutsideAngular(() => {
      const loop = () => {
        this.animationId = requestAnimationFrame(loop);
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
    this.cameraControl.updateOnResize(this.camera, canvas);
  };

  /**
   * Mouse-move handler used for label hover effects (enlarges the label under the cursor).
   */
  private onMouseMove = (event: MouseEvent) => {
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
      const base = (this.hoveredLabel as any).userData?.baseScale || { x: 360, y: 120 };
      this.hoveredLabel.scale.set(base.x, base.y, 1);
      this.hoveredLabel = null;
    }

    if (hit) {
      this.hoveredLabel = hit;
      const base = (this.hoveredLabel as any).userData?.baseScale || { x: 360, y: 120 };
      this.hoveredLabel.scale.set(base.x * 1.25, base.y * 1.25, 1);
    }
  };

  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    return new THREE.WebGLRenderer({ canvas, antialias: true });
  }
}
