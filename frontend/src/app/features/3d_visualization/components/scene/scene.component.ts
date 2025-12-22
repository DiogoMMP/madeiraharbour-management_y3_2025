import {   Component,   ElementRef,   NgZone,   OnDestroy,   OnInit,   AfterViewInit,   ViewChild,   Inject,   PLATFORM_ID,   ChangeDetectorRef,   inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ThreeDataService, PortLayout, PortLayoutMeta } from '../../services/3d-data.service';
import { FormsModule } from '@angular/forms';
import { ModelLoaderService } from '../models/model-loader.service';
import { createDock } from '../models/dock.model';
import { createContainerYard } from '../models/container-yard.model';
import { createWarehouse } from '../models/warehouse.model';
import { createCrane } from '../models/crane.model';
import { createTruck } from '../models/truck.model';
import { createSolarPark } from '../models/solar-park.model';
import { LightingService } from '../lights/lighting.service';
import { CameraControlService } from '../camera-control/camera-control.service';
import {TranslationService} from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { firstValueFrom } from 'rxjs';
import { createVessel } from '../models/vessel.model';
import { createMobileCrane } from '../models/mobile-crane.model';
import { createGround } from '../models/factories/ground.factory';
import { createWater } from '../models/factories/water.factory';
import {createCarPark} from '../models/car-park.model';
import GUI from 'lil-gui';
import {ObjectPickerService} from '../object-picker/object-picker.service';
import {OperationalStatusMeta} from '../operational-status/operational-status.interfaces';
import { OperationalStatusService } from '../../services/operational-status.service';
import { fetchAllowedIdsCache, shouldIncludeEntity as osShouldIncludeEntity, fetchInfoEntries } from '../operational-status/operational-status';
import { ColorVesselStatus } from '../color-vessel-status/color-vessel-status';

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
export class SceneComponent implements OnInit, AfterViewInit, OnDestroy {
  // ColorVesselStatus helper that polls backend and colours vessels
  private colorVesselStatus?: ColorVesselStatus;
  // DOM hover tooltip state for vessel operational status
  hoverTooltipVisible = false;
  hoverTooltipText = '';
  hoverTooltipX = 0;
  hoverTooltipY = 0;

  /**
   * Reference to the canvas element where Three.js will render the scene.
   */
  @ViewChild('canvas', {static: true}) canvasRef!: ElementRef<HTMLCanvasElement>;
  // Template-provided GUI container (kept inside canvas area)
  @ViewChild('guiContainer', {static: false}) guiContainerRef!: ElementRef<HTMLDivElement>;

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
   * Array of water materials for animating normal map offset (waves).
   * @private
   */
  private waterMaterials: THREE.MeshStandardMaterial[] = [];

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
   * Currently visible label (only shown after a click). We ensure only one label
   * is visible at a time — clicking an object will show its label, clicking
   * elsewhere hides it.
   */
  private visibleLabel: THREE.Sprite | null = null;

  /** Currently focused top-level object (when a label is visible) */
  private focusedObject: THREE.Object3D | null = null;

  /**
   * Spotlight that points from camera to selected object
   * @private
   */
  private selectionSpotlight: THREE.SpotLight | null = null;

  /**
   * Array to store all scene lights for dimming/restoring
   * @private
   */
  private sceneLights: THREE.Light[] = [];

  /**
   * Map to store original light intensities
   * @private
   */
  private originalLightIntensities = new Map<THREE.Light, number>();

  /**
   * Flag to track if ambient lighting is currently dimmed
   * @private
   */
  private isAmbientDimmed = false;

  /**
   * OrbitControls for camera interaction.
   * @private
   */
  private controls: OrbitControls | null = null;

  /**
   * GUI instance for command controls.
   * @private
   */
  private gui: GUI | null = null;

  /**
   * Flag indicating if the GUI is ready.
   */
  guiReady = false;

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
   * List of available operational status metadata for selection.
   */
  availableOperationalStatus: OperationalStatusMeta[] = [];

  /**
   * Currently selected port layout metadata.
   */
  selectedLayout: PortLayoutMeta | null = null;

  /**
   * Currently selected operational status metadata.
   */
  selectedOperationalStatus: OperationalStatusMeta | null = null;

  /**
   * Info GUI controller reference for showing/hiding the Info button.
   * @private
   */
  private infoGuiController: any = null;
  infoPopupVisible = false;
  infoTitle = '';
  infoEntries: { keyLabel: string; valueLabel: string }[] = [];

  /**
   * Sets the visibility of the Info button in the GUI.
   * @param visible - Whether the Info button should be visible.
   * @private
   */
  private setInfoButtonVisible(visible: boolean) {
    try {
      if (!this.infoGuiController) return;
      const el = (this.infoGuiController.domElement as HTMLElement) || null;
      if (!el) return;
      el.style.display = visible ? '' : 'none';
    } catch (e) {
      // ignore
    }
  }

  /**
   * Cache of allowed IDs per section for filtering entities based on operational status.
   * @private
   */
  private allowedIdsCache: { [section: string]: Set<string> } | null = null;

  /**
   * Determines if an entity of a given kind and ID should be included based on the allowed IDs cache.
   * @param kind - The kind of entity (e.g., 'dock', 'vessel').
   * @param id - The ID of the entity.
   * @private
   */
  private shouldIncludeEntity(kind: string, id?: string | null): boolean {
    try { return osShouldIncludeEntity(this.allowedIdsCache, kind, id); } catch { return false; }
  }

  /**
   * Handler for when the Info button is clicked in the GUI.
   * @private
   */
  private onInfoButtonClicked() {
    try {
      const obj = this.focusedObject;
      if (!obj) return;
      // Disallow info for carparks and solarparks
      try {
        const kindRaw = (obj as any).userData?.kind || '';
        const kind = String(kindRaw || '').toLowerCase();
        if (kind.includes('carpark') || kind.includes('solarpark')) return;
      } catch {}
      const ud = (obj as any).userData || {};
      const id = ud.id || ud.name || ud.entityId || (obj as any).name;
      if (!id) return;

      const role = this.auth.role;
      const privileged = role === 'PortAuthority' || role === 'LogisticsOperator' || role === 'Admin';
      const file = this.selectedOperationalStatus?.fileName || (this.selectedOperationalStatus as any)?.fileName || (this.selectedOperationalStatus as any) || null;
      // Use helper that returns translated entries
      (async () => {
        try {
          const info = await fetchInfoEntries(this.operationalStatusService, this.tService, file, String(id), privileged);
          if (info && info.entries && info.entries.length > 0) {
            this.infoTitle = String(ud.name || ud.id || id || info.title || 'Info');
            this.infoEntries = info.entries;
            this.infoPopupVisible = true;
            try { this.cdr.markForCheck(); } catch {}
            return;
          }
        } catch (e) {
          // ignore and fallback to userData below
        }

        // fallback: use userData fields if remote fetch failed or returned empty
        const entriesFallback: { keyLabel: string; valueLabel: string }[] = [];
        Object.keys(ud || {}).forEach(k => entriesFallback.push({ keyLabel: this.t.translate(k) || k, valueLabel: this.t.translate(String(ud[k])) || String(ud[k]) }));
        this.infoTitle = String(ud.name || ud.id || id || 'Info');
        this.infoEntries = entriesFallback;
        this.infoPopupVisible = true;
        try { this.cdr.markForCheck(); } catch {}
      })();
    } catch (e) {
      console.warn('[3D] onInfoButtonClicked error', e);
    }
  }

  /**
   * Constructor that injects necessary services and initializes the component.
   * @param zone - NgZone for running rendering outside Angular's zone.
   * @param data - ThreeDataService for fetching layout data.
   * @param platformId - Platform ID for checking if running in browser.
   * @param cdr - ChangeDetectorRef for triggering change detection.
   * @param models - ModelLoaderService for loading 3D models.
   * @param lighting - LightingService for adding lights to the scene.
   * @param cameraControl - CameraControlService for managing camera behavior.
   * @param operationalStatusService - OperationalStatusService for fetching operational status data.
   */
  constructor(
    private zone: NgZone,
    private data: ThreeDataService,
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef,
    private models: ModelLoaderService,
    private lighting: LightingService,
    private cameraControl: CameraControlService,
    private operationalStatusService: OperationalStatusService
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  // inject auth via signal inside class (avoid changing constructor signature)
  private auth = inject(AuthService);

  /**
   * Object picker service for handling selection and highlighting
   * @private
   */
  private objectPicker = inject(ObjectPickerService);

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
   * Whether the operational status legend should be shown in the scene overlay.
   * Centralises role-based logic here so the template stays simple.
   */
  get showStatusLegend(): boolean {
    try {
      const role = (this.auth as any)?.role;
      return role === 'Admin' || role === 'LogisticsOperator';
    } catch {
      return false;
    }
  }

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

    // Add default lights and store references for dimming
    this.sceneLights = this.lighting.addDefaultLights(this.scene);
    // Store original intensities
    this.sceneLights.forEach(light => {
      this.originalLightIntensities.set(light, light.intensity);
    });
    console.log('💡 [3D] Stored', this.sceneLights.length, 'scene lights for intensity control');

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

    // availableOperationalStatus will be populated when the user selects a layout

    this.startLoop();
    window.addEventListener('resize', this.handleResize);

    canvas.addEventListener('mousemove', this.onMouseMove);
    // Fallback: track pointer globally so tooltip works even if GUI overlay intercepts canvas events
    window.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('click', this.onCanvasClick);
    // Hide tooltip when cursor leaves the canvas
    canvas.addEventListener('mouseleave', this.onCanvasMouseLeave);
    // Also listen for pointerdown (left button) to improve reliability with OrbitControls
    // Use capture so we receive pointerdown before OrbitControls handlers
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown, {capture: true});
    console.debug('[3D] canvas listeners registered');

    // Keyboard: press Ctrl+R to reload the currently selected layout (unless typing in an input)
    window.addEventListener('keydown', this.onKeyDown);
    // Listen for fullscreen changes to resize renderer/camera accordingly
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    // Safari prefix
    (document as any).addEventListener && (document as any).addEventListener('webkitfullscreenchange', this.onFullscreenChange);
  }

  /**
   * AfterViewInit lifecycle hook to ensure ViewChild references are resolved.
   */
  ngAfterViewInit(): void {
    try {
      // Access the native element defensively so Angular resolves ViewChild
      void (this.guiContainerRef?.nativeElement);
    } catch {
      // ignore
    }
  }

  /**
   * Clean up listeners and GPU resources (renderer) when the component is destroyed.
   */
  ngOnDestroy(): void {
    if (!this.isBrowser) return;

    window.removeEventListener('resize', this.handleResize);
    this.canvasRef?.nativeElement?.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.canvasRef?.nativeElement?.removeEventListener('click', this.onCanvasClick);
    this.canvasRef?.nativeElement?.removeEventListener('mouseleave', this.onCanvasMouseLeave);
    this.canvasRef?.nativeElement?.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    (document as any).removeEventListener && (document as any).removeEventListener('webkitfullscreenchange', this.onFullscreenChange);
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.renderer.dispose();

    // Dispose orbit controls
    try {
      this.controls?.dispose();
    } catch {
    }

    // Destroy GUI if present
    try {
      this.gui?.destroy();
    } catch {
    }

    // Remove selection spotlight if present (also restores lighting)
    try {
      this.removeSelectionSpotlight();
    } catch {
    }

    // Ensure ambient lighting is restored even if spotlight removal failed
    try {
      this.restoreAmbientLighting();
    } catch {
    }

    // Stop vessel status polling if running
    try { this.colorVesselStatus?.stop(); } catch {}
  }

  // ===================================================================
  // GUI AND COMMAND HELPERS
  // ===================================================================

  /**
   * Create GUI commands using lil-gui library.
   * @param container - Optional HTML container element for the GUI.
   * @private
   */
  private createGuiCommands(container?: HTMLElement) {
    // Guard: only in browser
    if (!this.isBrowser) return;
    try {
      // Instantiate lil-gui with explicit container (prefer template container)
      this.gui = new GUI({title: this.t.translate('PORT_VISUALIZATION.COMMANDS'), container: container ?? undefined});

      // Reload layout
      const reloadCtrl = this.gui.add({reload: () => this.reloadLayout()}, 'reload').name(this.t.translate('PORT_VISUALIZATION.RELOAD_LAYOUT'));
      try { (reloadCtrl.domElement as HTMLElement).title = 'Re-fetch and re-render the selected layout (U also triggers this)'; } catch {}

      // Reset camera to global view
      const resetCtrl = this.gui.add({resetView: () => this.resetToGlobalView()}, 'resetView').name(this.t.translate('PORT_VISUALIZATION.RESET_VIEW'));
      try { (resetCtrl.domElement as HTMLElement).title = 'Reset camera to global overview of the scene and restore controls (R Key also triggers this)'; } catch {}

      // Fullscreen
      const fsCtrl = this.gui.add({fullscreen: () => this.toggleFullscreen()}, 'fullscreen').name(this.t.translate('PORT_VISUALIZATION.TOGGLE_FULLSCREEN'));
      try { (fsCtrl.domElement as HTMLElement).title = 'Toggle fullscreen for the canvas area (F Key also triggers this)'; } catch {}

      // Zoom-In
      const ziCtrl = this.gui.add({ zoomIn: () => this.zoomIn() }, 'zoomIn').name(this.t.translate('PORT_VISUALIZATION.ZOOM_IN'));
      try { (ziCtrl.domElement as HTMLElement).title = 'Zoom in the camera view (+ also triggers this)'; } catch {}

      // Zoom-out
      const zoCtrl = this.gui.add({ zoomOut: () => this.zoomOut() }, 'zoomOut').name(this.t.translate('PORT_VISUALIZATION.ZOOM_OUT'));
      try { (zoCtrl.domElement as HTMLElement).title = 'Zoom out the camera view (- also triggers this)'; } catch {}

      // Toggle Info Panel

      // Screenshot
      const snapCtrl = this.gui.add({screenshot: () => this.takeScreenshot()}, 'screenshot').name(this.t.translate('PORT_VISUALIZATION.SCREENSHOT'));
      try {
        (snapCtrl.domElement as HTMLElement).title = 'Capture a PNG screenshot of the current canvas view (S Key also triggers this)';
      } catch {
      }

      // Info button (I) - hidden until an object is selected
      const infoCtrl = this.gui.add({info: () => this.onInfoButtonClicked()}, 'info').name(this.t.translate('PORT_VISUALIZATION.TOGGLE_INFO_PANEL'));
      try {
        try { (infoCtrl.domElement as HTMLElement).style.display = 'none'; } catch {}
        this.infoGuiController = infoCtrl;
      } catch (e) { }

    } catch (e) {
      console.warn('[3D] createGuiCommands failed', e);
    }
  }

  /**
   * Toggle fullscreen mode for the canvas and GUI container.
   * @private
   */
  private async toggleFullscreen() {
    if (!this.isBrowser) return;
    try {
      // Use a common container that wraps both canvas and GUI overlay so GUI remains visible in fullscreen
      const container = this.getFullscreenContainer();
      if (!container) return;

      if (!document.fullscreenElement) {
        if (typeof container.requestFullscreen === 'function') {
          await container.requestFullscreen();
        } else if ((container as any).webkitRequestFullScreen) {
          // Safari
          (container as any).webkitRequestFullScreen();
        }
        // After entering fullscreen, ensure renderer/camera are resized and a frame is rendered
        try { this.onFullscreenChange(); } catch {}
      } else {
        if (typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          (document as any).webkitExitFullscreen();
        }
        // After exiting fullscreen, ensure renderer/camera are resized back and a frame is rendered
        try { this.onFullscreenChange(); } catch {}
      }
    } catch (e) {
      console.warn('[3D] toggleFullscreen failed', e);
    }
  }

  /**
   * Get the common container element that wraps both canvas and GUI for fullscreen toggling.
   * @private
   */
  private getFullscreenContainer(): HTMLElement | undefined {
    try {
      const canvasEl = this.canvasRef?.nativeElement as HTMLElement | undefined;
      const guiEl = this.guiContainerRef?.nativeElement as HTMLElement | undefined;
      if (!canvasEl) return undefined;
      if (!guiEl) return canvasEl.parentElement || canvasEl;

      const ancestors = new Set<HTMLElement>();
      let a: HTMLElement | null = canvasEl;
      while (a) { ancestors.add(a); a = a.parentElement; }
      let b: HTMLElement | null = guiEl;
      while (b) {
        if (ancestors.has(b)) return b;
        b = b.parentElement;
      }
      return canvasEl.parentElement || canvasEl;
    } catch {
      return this.canvasRef?.nativeElement as HTMLElement | undefined;
    }
  }

  /**
   * Public helper to initialize GUI using the template-provided container
   */
  initGuiFromTemplate() {
    try {
      const container = (this.guiContainerRef && this.guiContainerRef.nativeElement) ? this.guiContainerRef.nativeElement : undefined;
      this.createGuiCommands(container);
      // Leave sizing/position to CSS; do not register scroll listeners.
    } catch (e) {
      console.warn('[3D] initGuiFromTemplate failed', e);
    }
  }

  /**
   * Capture a screenshot of the current canvas view and trigger a download.
   * @private
   */
  private takeScreenshot() {
    try {
      if (!this.renderer) return;
      // Ensure the latest frame is rendered into the drawing buffer before capture
      try { this.renderer.render(this.scene, this.camera); } catch {}
      const dataUrl = this.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'scene-screenshot.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try {
          document.body.removeChild(a);
        } catch (e) {
        }
      }, 100);
    } catch (e) {
      console.warn('[3D] screenshot failed', e);
    }
  }

  /**
   * Keyboard event handler for global shortcuts.
   * @param ev - KeyboardEvent object.
   * @private
   */
  private onKeyDown = (ev: KeyboardEvent) => {
    try {
      // ignore if focus is in an input/textarea/contentEditable element
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
      const key = (ev.key || '').toLowerCase();

      // 1) R -> reload selected layout
      if (key === 'u') {
        ev.preventDefault?.();
        this.reloadLayout();
        return;
      }

      // 2) R -> reset to global view
      if (key === 'r') {
        ev.preventDefault?.();
        this.resetToGlobalView();
        return;
      }

      // 3) S -> screenshot
      if (key === 's') {
        ev.preventDefault?.();
        this.takeScreenshot();
        return;
      }

      // 4) F -> toggle fullscreen
      if (key === 'f') {
        ev.preventDefault?.();
        this.toggleFullscreen();
        return;
      }

      // 5) + -> zoom in
      if (ev.key === '+') {
        ev.preventDefault?.();
        this.zoomIn();
        return;
      }

      // 6) - -> zoom out
      if (ev.key === '-') {
        ev.preventDefault?.();
        this.zoomOut();
        return;
      }

      // 7) I -> toggle info panel
      if (key === 'i') {
        ev.preventDefault?.();
        try { this.tryOpenInfoOnCurrentTarget(); } catch {}
        return;
      }

    } catch (e) { /* ignore */ }
  };

  /**
   * Trigger a layout reload when the selected layout changes in the UI.
   */
  onLayoutChange(meta: PortLayoutMeta | null) {
    this.selectedLayout = meta;
    // Clear previous operational status selection and cached data when layout changes
    this.availableOperationalStatus = [];
    // do not auto-select operational status: user must pick one before loading layout
    this.selectedOperationalStatus = null;
    // clear any previous allowed-ids filter and scene so nothing is shown until status is selected
    try { this.allowedIdsCache = null; } catch {}
    try { this.rootGroup.clear(); } catch {}
    this.cdr.markForCheck();

    if (meta) {
      // Request operational status file list scoped to selected layout. Do NOT load the layout yet.
      try {
        const layoutName = (meta.displayName && meta.displayName.trim()) ? meta.displayName.trim() : (meta.fileName || '');
        this.operationalStatusService.listOperationalStatus(layoutName).subscribe({
          next: (metas: OperationalStatusMeta[]) => {
            this.availableOperationalStatus = metas || [];
            this.cdr.markForCheck();
          },
          error: (err: any) => {
            console.warn('[3D] failed to list operational status files for layout', meta.fileName, err);
            this.availableOperationalStatus = [];
            this.cdr.markForCheck();
          }
        });
      } catch (e) {
        console.warn('[3D] listOperationalStatus failed', e);
      }
    }
  }

  /**
   this.selectedOperationalStatus = meta;
   * @param meta Selected operational status metadata
   */
  onOperationalStatusChange(meta: OperationalStatusMeta | null) {
    // Keep the full meta object and trigger layout load only when a layout is selected as well.
    this.selectedOperationalStatus = meta;
    this.cdr.markForCheck();
    try {
      if (this.selectedLayout && this.selectedOperationalStatus) {
        // Now we have both the layout and the status file selected -> load the layout and apply filtering
        this.loadSelectedLayout();
      } else {
        // nothing to load yet; ensure scene is empty
        try { this.rootGroup.clear(); } catch {}
      }
    } catch (e) {
      console.warn('[3D] onOperationalStatusChange error', e);
    }
  }

  /**
   * Public method bound to the UI button to re-fetch the selected layout from backend
   * and re-render the scene. Safe no-op if no layout selected.
   */
  reloadLayout() {
    if (!this.selectedLayout) {
      console.debug('[3D] reloadLayout called but no layout selected');
      return;
    }
    console.debug('[3D] reloadLayout triggered for', this.selectedLayout.fileName);
    // Clear visible label/focus and previous objects, then re-request layout
    this.clearVisibleLabel();
    // call same flow that handles selection
    this.loadSelectedLayout();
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
      this.clearVisibleLabel();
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

    // Adjust directional light position and shadow camera to tightly cover the scene
    try {
      const bbox = new THREE.Box3().setFromObject(this.rootGroup);
      if (!bbox.isEmpty()) {
        const center = bbox.getCenter(new THREE.Vector3());
        const size = bbox.getSize(new THREE.Vector3());
        const radius = Math.max(size.x, size.z, 100);
        const offset = radius * 1.2;

        // Find the first directional light in the scene
        let keyLight: THREE.DirectionalLight | undefined;
        this.scene.traverse(o => {
          if ((o as any).isDirectionalLight) keyLight = o as THREE.DirectionalLight;
        });
        if (keyLight) {
          // Position the light so it illuminates the center from above/side
          keyLight.position.set(center.x + offset, center.y + size.y + offset, center.z + offset);
          // Ensure the light targets the scene center so shadows point inward
          try {
            keyLight.target.position.copy(center);
            this.scene.add(keyLight.target);
          } catch {
          }

          // Tighten shadow camera bounds based on scene size for better resolution
          const b = Math.max(500, radius * 1.1);
          try {
            const cam = keyLight.shadow.camera as THREE.OrthographicCamera;
            cam.left = -b;
            cam.right = b;
            cam.top = b;
            cam.bottom = -b;
            keyLight.shadow.camera.near = 0.5;
            keyLight.shadow.camera.far = 5000;
            keyLight.shadow.mapSize.set(2048, 2048);
            keyLight.shadow.bias = -0.0005;
            keyLight.shadow.normalBias = 0.02;
            keyLight.shadow.camera.updateProjectionMatrix();
          } catch (e) { /* ignore if shadow camera not orthographic or not available */
          }

          // Add helpers to visualize the directional light and its shadow frustum (debug only)
          try {
            const dh = new THREE.DirectionalLightHelper(keyLight, Math.max(25, radius * 0.15));
            const ch = new THREE.CameraHelper(keyLight.shadow.camera);
            // Remove existing helpers to avoid duplicates
            this.scene.traverse(n => {
              if ((n as any).isDirectionalLightHelper || (n as any).isCameraHelper) {
                try {
                  this.scene.remove(n);
                } catch {
                }
              }
            });
            this.scene.add(dh);
            this.scene.add(ch);
          } catch (e) { /* ignore helper creation failures */
          }
        }
      }
    } catch (e) {
      console.warn('[3D] failed to position directional light for shadows', e);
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

      // Fetch ids filter from operational status file (if selected) and populate allowedIdsCache
      try {
        this.allowedIdsCache = null;
        const file = this.selectedOperationalStatus?.fileName || (this.selectedOperationalStatus as any) || null;
        if (file) {
          try {
            this.allowedIdsCache = await fetchAllowedIdsCache(this.operationalStatusService, file);
            console.debug('[3D] allowedIdsCache populated for file', file, Object.keys(this.allowedIdsCache || {}));
          } catch (e) {
            console.warn('[3D] failed to fetch operational status ids for file', file, e);
            this.allowedIdsCache = null;
          }
        }
      } catch (e) {
        console.warn('[3D] allowed ids fetch failed', e);
        this.allowedIdsCache = null;
      }

      // Render using the (possibly merged) layout object
      await this.renderLayout(layout);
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
    this.waterMaterials = []; // clear water materials for new layout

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

    // APPLICATION - CREATE CUSTOM SHAPED GROUND

    // Use factory functions to create ground and water so the logic is maintained in one place
    try {
      const extension = (layout as any).groundExtension || (layout as any).groundExt || undefined;
      const groundGroup = await createGround(gw, gl, null, this.models, extension as any);
      this.rootGroup.add(groundGroup);
      console.log('[3D] Ground created via factory and added to scene');
    } catch (e) {
      console.warn('[3D] failed to create ground via factory', e);
    }

    try {
      const oceanMesh = await createWater(gw, gl, this.models);
      this.rootGroup.add(oceanMesh);
      try {
        const mat = (oceanMesh as any).material as THREE.MeshStandardMaterial | undefined;
        if (mat && this.waterMaterials.length < 50) this.waterMaterials.push(mat);
      } catch (e) { /* ignore */
      }
      console.log('[3D] Ocean created via factory and added to scene');
    } catch (e) {
      console.warn('[3D] failed to create ocean via factory', e);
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
          const id = (d as any).id || (d as any).name || null;
          if (!this.shouldIncludeEntity('docks', id)) continue;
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
        const id = (c as any).id || (c as any).name || null;
        if (!this.shouldIncludeEntity('cranes', id)) continue;
        console.log('[3D] Loading crane:', c.id, 'at', c.x, c.y, c.z);
        // If a specific model is provided and matches Mobile Crane, use that factory
        let obj: THREE.Object3D;
        const modelName = (c as any).model;
        if (modelName && typeof modelName === 'string' && modelName.toLowerCase().includes('mobile')) {
          obj = await this.createMobileCraneObj(c);
        } else {
          obj = await this.createHarborCraneObj(c);
        }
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
        const id = (t as any).id || (t as any).name || null;
        if (!this.shouldIncludeEntity('trucks', id)) continue;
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
        const id = (v as any).id || (v as any).name || null;
        if (!this.shouldIncludeEntity('vessels', id)) continue;
        const obj = await createVessel(v, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
      } catch (e) {
        console.warn('[3D] failed to load vessel model for', v.id, e);
      }
    }

    for (const y of layout.yards || []) {
      try {
        const id = (y as any).id || (y as any).name || null;
        if (!this.shouldIncludeEntity('yards', id)) continue;
      } catch {}
      const obj = await createContainerYard(y, this.models);
      (obj as any).userData.kind = 'containerYard';
      (obj as any).userData.name = y.id;
      this.rootGroup.add(obj);
      all.push(obj);
    }

    for (const w of layout.warehouses || []) {
      try {
        const id = (w as any).id || (w as any).name || null;
        if (!this.shouldIncludeEntity('warehouses', id)) continue;
      } catch {}
      const obj = await createWarehouse(w, this.models);
      (obj as any).userData.kind = 'warehouse';
      (obj as any).userData.name = w.id;
      this.rootGroup.add(obj);
      all.push(obj);
    }

    // Add solar parks and car parks if present in the layout
    // Add solar parks defined in the layout
    for (const sp of layout.solarParks || []) {
      try {
        const id = (sp as any).id || (sp as any).name || null;
        if (!this.shouldIncludeEntity('solarparks', id)) continue;
        const obj = createSolarPark(sp, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
      } catch (e) {
        console.warn('[3D] failed to load solar park model for', sp.id, e);
      }
    }

    for (const sp of layout.carParks || []) {
      try {
        const id = (sp as any).id || (sp as any).name || null;
        if (!this.shouldIncludeEntity('carparks', id)) continue;
        const obj = await createCarPark(sp, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
      } catch (e) {
        console.warn('[3D] failed to load car park model for', sp.id, e);
      }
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

    // Adjust directional light position and shadow camera to tightly cover the scene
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

    // Initialize GUI once after the layout and all objects are created so the
    // menu only appears when the scene is fully built and ready.
    try {
      if (!this.gui && this.isBrowser) {
        // Initialize GUI now that the scene and layout are built and the template container exists
        try {
          this.initGuiFromTemplate();
          // small delay to ensure DOM updates have applied (safe microtask)
          Promise.resolve().then(() => {
            this.guiReady = true;
            try { this.cdr.markForCheck(); } catch { }
          });
        } catch (e) { console.warn('[3D] gui init after renderLayout failed', e); }
      }
    } catch (e) { /* ignore */ }

    // Start or restart the vessel status polling if the current user is privileged and an operational status file is selected.
    try {
      try { this.colorVesselStatus?.stop(); } catch {}
      const role = this.auth.role;
      const privileged = role === 'Admin' || role === 'LogisticsOperator';
      const file = this.selectedOperationalStatus?.fileName || null;
      if (privileged && file) {
        try {
          this.colorVesselStatus = new ColorVesselStatus(this.rootGroup as any, this.operationalStatusService, file, 45000);
          this.colorVesselStatus.start();
        } catch (e) {
          console.warn('[3D] failed to start ColorVesselStatus', e);
        }
      }
    } catch (e) { /* ignore */ }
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

        // Update orbit controls
        this.controls?.update();

        // Ensure focused object's label remains visible (defensive against accidental hides)
        try {
          this.ensureFocusedLabelVisible();
        } catch (e) { /* ignore */
        }

        // Update selection spotlight position to follow camera
        try {
          this.updateSelectionSpotlight();
        } catch (e) { /* ignore */
        }

        // Animate water waves by shifting normal map offset over time
        // SAFETY: Add error handling and null checks
        try {
          if (this.waterMaterials && this.waterMaterials.length > 0 && this.waterMaterials.length < 100) {
            const waveSpeed = 0.02; // speed of wave movement
            const time = performance.now() * 0.0001; // slow time factor
            this.waterMaterials.forEach(mat => {
              if (mat && mat.normalMap && mat.normalMap.offset) {
                mat.normalMap.offset.x = Math.sin(time * waveSpeed) * 0.05;
                mat.normalMap.offset.y = time * waveSpeed * 0.5; // continuous flow
              }
            });
          }
        } catch (e) {
          // Silently catch animation errors to prevent render loop crash
          console.warn('[3D] Water animation error:', e);
        }

        this.renderer.render(this.scene, this.camera);
      };
      loop();
    });
  }

  /**
   * Ensure the focused object's label sprite remains visible. If the focused
   * object has no label, clear the focus to avoid stale locks.
   */
  private ensureFocusedLabelVisible() {
    if (!this.focusedObject) return;
    try {
      // Traverse and pick the first object that claims to be a label. Use
      // a wider Object3D type during traversal to avoid narrow-type inference
      // issues; cast to Sprite only when we need to access sprite properties.
      let foundObj: THREE.Object3D | null = null;
      this.focusedObject.traverse(o => {
        if (!foundObj && (o as any).userData?.isLabel) foundObj = o;
      });
      if (foundObj && (foundObj as any).isSprite) {
        const sprite = foundObj as THREE.Sprite;
        try {
          if (!sprite.visible) sprite.visible = true;
        } catch {
        }
        this.visibleLabel = sprite;
      } else {
        // no label present on focused object -> clear focus
        this.focusedObject = null;
        this.visibleLabel = null;
      }
    } catch (e) {
      // swallow errors
    }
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
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Label hover scaling remains unchanged
    const labels: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => { if ((o as any).userData?.isLabel) labels.push(o); });
    const intersectsLabels = this.raycaster.intersectObjects(labels, false);
    const hitLabel = (intersectsLabels[0]?.object as THREE.Sprite) || null;
    if (this.hoveredLabel && this.hoveredLabel !== hitLabel) {
      const base = (this.hoveredLabel as any).userData?.baseScale || {x: 360, y: 120};
      this.hoveredLabel.scale.set(base.x, base.y, 1);
      this.hoveredLabel = null;
    }
    if (hitLabel) {
      this.hoveredLabel = hitLabel;
      const base = (this.hoveredLabel as any).userData?.baseScale || {x: 360, y: 120};
      this.hoveredLabel.scale.set(base.x * 1.25, base.y * 1.25, 1);
    }

    // Tooltip: independent of selection/focus. Raycast against all descendants, find nearest vessel ancestor.
    try {
      const role = this.auth.role;
      const privileged = role === 'Admin' || role === 'LogisticsOperator';
      if (privileged) {
        // Build list of all objects to test
        const allObjects: THREE.Object3D[] = [];
        this.rootGroup.traverse(o => allObjects.push(o));
        const hits = this.raycaster.intersectObjects(allObjects, true);
        if (hits && hits.length > 0) {
          // Climb to vessel ancestor
          let node: THREE.Object3D | null = hits[0].object as THREE.Object3D;
          while (node && node.parent) {
            const kindRaw = (node as any).userData?.kind || '';
            const kind = String(kindRaw || '').toLowerCase();
            if (kind === 'vessel') break;
            node = node.parent;
          }
          const vessel = node;
          if (vessel && String((vessel as any).userData?.kind || '').toLowerCase() === 'vessel') {
            // Support multiple shapes that may come from different services/controllers
            let statusToken: string | undefined = undefined;
            try {
              const ud = (vessel as any).userData || {};
              // common simple case: string token directly
              if (typeof ud.operationalStatus === 'string') statusToken = ud.operationalStatus;
              // controller might store an object { operationalStatus: 'TOKEN' }
              else if (ud.operationalStatus && typeof ud.operationalStatus === 'object' && typeof ud.operationalStatus.operationalStatus === 'string') statusToken = ud.operationalStatus.operationalStatus;
              // fallback names
              else if (typeof ud.status === 'string') statusToken = ud.status;
              else if (typeof ud.operational === 'string') statusToken = ud.operational;
              else if (typeof ud.operational_status === 'string') statusToken = ud.operational_status;
            } catch (e) { statusToken = undefined; }
            console.debug('[3D] hover detected vessel', (vessel as any).name || (vessel as any).userData?.id || '(unnamed)', 'statusToken=', statusToken);
            if (statusToken) {
              const translated = this.t.translate(statusToken) || statusToken;
              const rect2 = this.renderer.domElement.getBoundingClientRect();
              this.zone.run(() => {
                this.hoverTooltipText = translated;
                this.hoverTooltipX = event.clientX - rect2.left + 12;
                this.hoverTooltipY = event.clientY - rect2.top - 12;
                this.hoverTooltipVisible = true;
                try { this.cdr.detectChanges(); } catch {}
              });
            } else {
              this.zone.run(() => { this.hoverTooltipVisible = false; });
              try { this.cdr.detectChanges(); } catch {}
            }
          } else {
            this.zone.run(() => { this.hoverTooltipVisible = false; });
          }
        } else {
          this.zone.run(() => { this.hoverTooltipVisible = false; });
        }
      } else {
        this.zone.run(() => { this.hoverTooltipVisible = false; });
      }
    } catch {
      this.zone.run(() => { this.hoverTooltipVisible = false; });
    }

    // Object hover highlighting only when no object is focused
    if (!this.isAnyLabelVisible()) {
      const allowedKinds = new Set(['containerYard', 'yard', 'dock', 'warehouse', 'crane', 'truck', 'vessel', 'solarPark', 'carPark']);
      const clickableObjects: THREE.Object3D[] = [];
      for (const child of this.rootGroup.children) {
        const ud = (child as any).userData || {};
        const kind = ud.kind as string | undefined;
        let containsLabel = false;
        try { child.traverse(o => { if ((o as any).userData?.isLabel) containsLabel = true; }); } catch {}
        if (ud.selectable === true || containsLabel || (kind && allowedKinds.has(kind))) clickableObjects.push(child);
      }
      const objectIntersects = this.raycaster.intersectObjects(clickableObjects, true);
      if (objectIntersects.length > 0) {
        let hoveredObject: THREE.Object3D | null = objectIntersects[0].object as THREE.Object3D;
        while (hoveredObject && !clickableObjects.includes(hoveredObject) && hoveredObject.parent) hoveredObject = hoveredObject.parent;
        if (hoveredObject && clickableObjects.includes(hoveredObject)) {
          try { this.objectPicker.hoverObject(hoveredObject); } catch {}
        } else {
          try { this.objectPicker.clearHover(); } catch {}
        }
      } else {
        try { this.objectPicker.clearHover(); } catch {}
      }
    } else {
      try { this.objectPicker.clearHover(); } catch {}
    }
  };

  /**
   * Click handler for selecting and focusing on objects.
   */
  private onCanvasClick = (event: MouseEvent) => {
    // If the click happened inside the GUI container, don't run the scene selection logic
    try { if (this.isEventInsideGui(event)) return; } catch { }
    // Clicking should not keep hover tooltip visible; hide it immediately
    try { this.zone.run(() => { this.hoverTooltipVisible = false; }); } catch {}

    // If an object is already focused (label visible), ignore clicks to prevent deselection
    // User must reset view first to deselect
    if (this.isAnyLabelVisible()) {
      console.debug('[3D] Click ignored: object is focused, click disabled');
      return;
    }

    console.debug('[3D] onCanvasClick start', {clientX: event.clientX, clientY: event.clientY});
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Raycast against selectable top-level objects
    const clickableObjects: THREE.Object3D[] = [];
    // All port facilities and operational resources
    const allowedKinds = new Set(['containerYard', 'yard', 'dock', 'warehouse', 'crane', 'truck', 'vessel', 'solarPark', 'carPark']);
    for (const child of this.rootGroup.children) {
      const ud = (child as any).userData || {};
      const kind = ud.kind as string | undefined;

      if (ud.selectable === true || (kind && allowedKinds.has(kind))) {
        clickableObjects.push(child);
      }
    }

    const sampleKinds = clickableObjects.slice(0, 5).map(o => (o as any).userData?.kind || (o as any).name || o.type);
    console.debug('[3D] clickableObjects count', clickableObjects.length, 'sampleKinds', sampleKinds);
    const intersects = this.raycaster.intersectObjects(clickableObjects, true);

    if (!intersects || intersects.length === 0) {
      // Clicked empty space - hide any visible label
      this.clearVisibleLabel();
      return;
    }

    // Proximity check (screen-space)
    const nearest = intersects[0];
    try {
      const rect2 = this.renderer.domElement.getBoundingClientRect();
      const p = nearest.point.clone().project(this.camera);
      const px = rect2.left + (p.x * 0.5 + 0.5) * rect2.width;
      const py = rect2.top + (-p.y * 0.5 + 0.5) * rect2.height;
      const dx = px - event.clientX;
      const dy = py - event.clientY;
      const pixelDist = Math.sqrt(dx * dx + dy * dy);
      const PIXEL_THRESHOLD = 12;
      if (pixelDist > PIXEL_THRESHOLD) {
        // ignore accidental distant hits
        return;
      }
    } catch (e) {
      // ignore and continue
    }

    // Walk up to top-level selectable object
    let selectedObject: THREE.Object3D | null = intersects[0].object as THREE.Object3D | null;
    while (selectedObject && !clickableObjects.includes(selectedObject) && selectedObject.parent) {
      selectedObject = selectedObject.parent;
    }

    if (!selectedObject || !(selectedObject as any).userData?.kind || !clickableObjects.includes(selectedObject) || !this.controls) {
      // No valid selection -> hide labels and return
      this.clearVisibleLabel();
      return;
    }

    const objectType = (selectedObject as any).userData['kind'];

    // Bounding sphere / screen-bounds acceptance checks
    try {
      const firstIntersectDistance = intersects[0].distance ?? Infinity;
      const bboxForSphere = new THREE.Box3().setFromObject(selectedObject);
      const sphereForHit = new THREE.Sphere();
      bboxForSphere.getBoundingSphere(sphereForHit);
      const hitPointOnSphere = this.raycaster.ray.intersectSphere(sphereForHit, new THREE.Vector3());
      if (!hitPointOnSphere) {
        return;
      }
      const sphereDist = hitPointOnSphere.distanceTo(this.camera.position);
      const EPS = 1e-3;
      if (sphereDist > firstIntersectDistance + EPS) {
        return;
      }

      const bbox = new THREE.Box3().setFromObject(selectedObject);
      if (!bbox.isEmpty()) {
        const points = [
          new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.min.z),
          new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.max.z),
          new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.min.z),
          new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.max.z),
          new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.min.z),
          new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.max.z),
          new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.min.z),
          new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.max.z)
        ];

        const ndcXs: number[] = [];
        const ndcYs: number[] = [];
        for (const p of points) {
          const proj = p.clone().project(this.camera);
          ndcXs.push(proj.x);
          ndcYs.push(proj.y);
        }
        const minX = Math.min(...ndcXs);
        const maxX = Math.max(...ndcXs);
        const minY = Math.min(...ndcYs);
        const maxY = Math.max(...ndcYs);

        const margin = 0.01;
        if (this.mouse.x >= (minX - margin) && this.mouse.x <= (maxX + margin) &&
          this.mouse.y >= (minY - margin) && this.mouse.y <= (maxY + margin)) {
          // Accept selection: focus and show label
          // Focus immediately on click and show label
          console.debug('[3D] focus candidate accepted for', (selectedObject as any).userData?.name || objectType);
          this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType);
          this.showLabelForObject(selectedObject);
        } else {
          // Click outside projected bounds - ignore
          return;
        }
      } else {
        // Empty bbox: fallback to focusing and showing label
        // Focus immediately on click and show label (empty bbox fallback)
        console.debug('[3D] empty bbox fallback focus for', (selectedObject as any).userData?.name || objectType);
        this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType);
        this.showLabelForObject(selectedObject);
      }
    } catch (e) {
      // On error, fallback to focus and try to show label
      try {
        console.debug('[3D] focus fallback after exception for', (selectedObject as any).userData?.name || objectType, e);
        this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType);
        this.showLabelForObject(selectedObject);
      } catch {
      }
    }
  };

  /**
   * Set the currently visible label sprite, hiding any previously visible label.
   * @param sprite The sprite to set as visible label.
   * @private
   */
  private setVisibleLabel(sprite: THREE.Sprite | null) {
    // set visibleLabel while ensuring others are hidden
    if (this.visibleLabel && this.visibleLabel !== sprite) {
      try {
        this.visibleLabel.visible = false;
      } catch {
      }
    }
    this.visibleLabel = sprite;
    try {
      // keep focusedObject in sync with the visible label's parent so focus-locks persist
      if (sprite) {
        const parentObj = (sprite as any).userData?.parentObject as THREE.Object3D | undefined;
        if (parentObj) this.focusedObject = parentObj;
      } else {
        this.focusedObject = null;
      }
    } catch (e) {
      // ignore
    }
  }

  /**
   * Clear the currently visible label sprite, if any.
   * @private
   */
  private clearVisibleLabel() {
    if (this.visibleLabel) {
      try {
        this.visibleLabel.visible = false;
      } catch {
      }
      this.visibleLabel = null;
    }
    // clear focusedObject when label is cleared
    this.focusedObject = null;

    // Remove selection spotlight
    this.removeSelectionSpotlight();

    // Clear highlighting when deselecting
    try {
      this.objectPicker.clearSelection();
    } catch (e) {
      // ignore
    }

    // hide info GUI when nothing selected
    try { this.setInfoButtonVisible(false); } catch {}
  }

  /**
   * Show the label for the specified object, if it has one.
   * @param obj The object to show the label for.
   * @private
   */
  private showLabelForObject(obj: THREE.Object3D) {
    // Search descendants for a label sprite and show the first found.
    let found: THREE.Sprite | null = null;
    obj.traverse(o => {
      if (!found && (o as any).userData?.isLabel && (o as THREE.Sprite).isSprite) {
        found = o as THREE.Sprite;
      }
    });
    if (found) {
      // Hide previous label and clear previous highlighting
      // Hide hover tooltip when focusing an object so it doesn't stick behind the label
      try { this.zone.run(() => { this.hoverTooltipVisible = false; }); } catch {}
      try { this.cdr.detectChanges(); } catch {}
      if (this.visibleLabel && this.visibleLabel !== found) {
        try {
          this.visibleLabel.visible = false;
          // Clear previous selection when switching to new object
          this.objectPicker.clearSelection();
        } catch {
        }
      }

      // Show new label
      (found as THREE.Sprite).visible = true;
      this.setVisibleLabel(found as THREE.Sprite);

      // show info GUI when an object is focused
      try {
        // only show the Info button for allowed types (not carparks/solarparks)
        const kindRaw = (obj as any).userData?.kind || '';
        const kind = String(kindRaw || '').toLowerCase();
        if (kind.includes('carpark') || kind.includes('solarpark')) {
          this.setInfoButtonVisible(false);
        } else {
          this.setInfoButtonVisible(true);
        }
      } catch {}

      // Clear hover immediately when focusing
      try {
        this.objectPicker.clearHover();
      } catch (e) {
        // ignore
      }

      // Apply selection highlighting to focused object
      try {
        this.objectPicker.selectObject(obj, 'emissive');
      } catch (e) {
        // ignore highlighting errors
      }

      // Create spotlight pointing from camera to selected object
      this.createSelectionSpotlight(obj);
    } else {
      // If object has no label, clear any existing visible label
      this.clearVisibleLabel();
    }
  }

  /**
   * Create or update a spotlight that points from the camera to the selected object.
   * @param obj The selected object to point the spotlight at.
   * @private
   */
  private createSelectionSpotlight(obj: THREE.Object3D) {
    try {
      // Remove existing spotlight if present
      this.removeSelectionSpotlight();

      // Dim ambient lighting for dramatic effect!
      this.dimAmbientLighting();

      // Get object position and size for adaptive spotlight
      const objectPosition = new THREE.Vector3();
      const bbox = new THREE.Box3().setFromObject(obj);
      let objectSize = 50; // default size

      if (!bbox.isEmpty()) {
        bbox.getCenter(objectPosition);
        // Calculate object size (diagonal of bounding box)
        const size = new THREE.Vector3();
        bbox.getSize(size);
        objectSize = Math.max(size.x, size.y, size.z);
      } else {
        obj.getWorldPosition(objectPosition);
      }

      // Calculate distance from camera to object
      const distanceToObject = this.camera.position.distanceTo(objectPosition);

      // Calculate adaptive spotlight angle based on object size and distance
      // Smaller angle for smaller objects or greater distances
      const baseAngle = Math.atan2(objectSize * 1.2, distanceToObject); // 1.2 = margin multiplier
      const spotlightAngle = Math.max(Math.PI / 12, Math.min(baseAngle, Math.PI / 6)); // Clamp between 15° and 30°

      // Create spotlight with adaptive properties
      const spotlight = new THREE.SpotLight(0xffffff, 2500); // Extremely bright white with intensity 2500
      spotlight.angle = spotlightAngle; // Adaptive angle based on object size
      spotlight.penumbra = 0.8; // Medium soft edges
      spotlight.decay = 1; // Natural decay
      spotlight.distance = distanceToObject * 2; // Adaptive distance
      spotlight.castShadow = true;

      // Configure shadow properties for better quality
      spotlight.shadow.mapSize.width = 2048;
      spotlight.shadow.mapSize.height = 2048;
      spotlight.shadow.camera.near = 0.5;
      spotlight.shadow.camera.far = 1000;

      // Position spotlight at camera position
      spotlight.position.copy(this.camera.position);

      // Create a target object for the spotlight
      const target = new THREE.Object3D();
      target.position.copy(objectPosition);
      this.scene.add(target);
      spotlight.target = target;

      // Add spotlight to scene
      this.scene.add(spotlight);
      this.selectionSpotlight = spotlight;

      const angleDegrees = (spotlightAngle * 180 / Math.PI).toFixed(1);
      console.log('🔦 [3D] SELECTION SPOTLIGHT CREATED (ADAPTIVE)!');
      console.log('   - Color: BRIGHT WHITE (0xffffff)');
      console.log('   - Intensity: 2500');
      console.log('   - Angle:', angleDegrees, 'degrees (adaptive)');
      console.log('   - Object size:', objectSize.toFixed(1));
      console.log('   - Distance to object:', distanceToObject.toFixed(1));
      console.log('   - Ambient lighting: DIMMED to 20%');
      console.log('   - Position:', spotlight.position);
      console.log('   - Target:', target.position);
    } catch (e) {
      console.warn('[3D] Failed to create selection spotlight', e);
    }
  }

  /**
   * Update the selection spotlight position to match camera position.
   * Should be called during the render loop if a spotlight is active.
   * @private
   */
  private updateSelectionSpotlight() {
    if (!this.selectionSpotlight || !this.focusedObject) return;

    try {
      // Update spotlight position to match camera
      this.selectionSpotlight.position.copy(this.camera.position);

      // Update target position to match focused object center
      if (this.selectionSpotlight.target) {
        const objectPosition = new THREE.Vector3();
        const bbox = new THREE.Box3().setFromObject(this.focusedObject);
        if (!bbox.isEmpty()) {
          bbox.getCenter(objectPosition);
        } else {
          this.focusedObject.getWorldPosition(objectPosition);
        }
        this.selectionSpotlight.target.position.copy(objectPosition);
      }
    } catch (e) {
      // Ignore errors during update
    }
  }

  /**
   * Dim the ambient scene lighting to make the spotlight more visible.
   * Reduces all scene lights to 20% of their original intensity.
   * @private
   */
  private dimAmbientLighting() {
    if (this.isAmbientDimmed) return; // Already dimmed

    try {
      this.sceneLights.forEach(light => {
        // Dim to 20% of original intensity for dramatic effect
        light.intensity = (this.originalLightIntensities.get(light) || light.intensity) * 0.2;
      });
      this.isAmbientDimmed = true;
      console.log('🔅 [3D] Ambient lighting DIMMED to 20%');
    } catch (e) {
      console.warn('[3D] Failed to dim ambient lighting', e);
    }
  }

  /**
   * Restore the ambient scene lighting to original intensities.
   * @private
   */
  private restoreAmbientLighting() {
    if (!this.isAmbientDimmed) return; // Already at normal levels

    try {
      this.sceneLights.forEach(light => {
        const originalIntensity = this.originalLightIntensities.get(light);
        if (originalIntensity !== undefined) {
          light.intensity = originalIntensity;
        }
      });
      this.isAmbientDimmed = false;
      console.log('🔆 [3D] Ambient lighting RESTORED to 100%');
    } catch (e) {
      console.warn('[3D] Failed to restore ambient lighting', e);
    }
  }

  /**
   * Remove the selection spotlight from the scene.
   * @private
   */
  private removeSelectionSpotlight() {
    if (this.selectionSpotlight) {
      try {
        // Remove spotlight target from scene
        if (this.selectionSpotlight.target) {
          this.scene.remove(this.selectionSpotlight.target);
        }
        // Remove spotlight from scene
        this.scene.remove(this.selectionSpotlight);
        // Dispose spotlight resources
        this.selectionSpotlight.dispose();
        this.selectionSpotlight = null;

        // Restore ambient lighting to normal
        this.restoreAmbientLighting();

        console.log('🔦 [3D] Selection spotlight REMOVED');
      } catch (e) {
        console.warn('[3D] Failed to remove selection spotlight', e);
        this.selectionSpotlight = null;
      }
    }
  }

  /**
   * Create a harbor (quay) crane using the standard crane factory.
   * Kept as a method so callers can explicitly request harbor cranes
   * and for future per-type customisation.
   */
  private async createHarborCraneObj(entity: any): Promise<THREE.Object3D> {
    // delegate to the shared factory which respects entity.model fallback
    return await createCrane(entity, this.models);
  }

  /**
   * Create a mobile crane using a specialised factory. If the specialised
   * loader fails, fall back to the default harbor crane model to avoid blocking.
   */
  private async createMobileCraneObj(entity: any): Promise<THREE.Object3D> {
    try {
      return await createMobileCrane(entity, this.models);
    } catch (err) {
      console.warn('[3D] mobile crane factory failed for', entity.id, 'falling back to harbor crane', err);
      return await createCrane(entity, this.models);
    }
  }

  /**
   * Pointer-down handler to support touch and pen input for selection.
   * @param event The pointer event.
   */
  private onCanvasPointerDown = (event: PointerEvent) => {
    // Only handle left button (0)
    try {
      if (event.button !== 0) return;
      // If the pointerdown started inside the GUI overlay, ignore it so GUI receives the event
      if (this.isEventInsideGui(event)) return;
      // Prevent default to avoid accidental focus/selection interfering when interacting with the canvas
      event.preventDefault?.();
      // Reuse the click handler logic
      this.onCanvasClick(event as unknown as MouseEvent);
    } catch {}
  };

  /**
   * Mouse-leave handler to hide the hover tooltip when the cursor leaves the canvas.
   * @param _ev The mouse event.
   */
  private onCanvasMouseLeave = (_ev: MouseEvent) => {
    try {
      this.zone.run(() => { this.hoverTooltipVisible = false; });
      try { this.cdr.detectChanges(); } catch {}
    } catch (e) {
      // silence
    }
  };

  /**
   * Pointer-move handler to support touch and pen input for hover tooltips.
   * @param ev The pointer event.
   */
  private onPointerMove = (ev: PointerEvent) => {
    try {
      const canvas = this.renderer?.domElement as HTMLCanvasElement | undefined;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX;
      const y = ev.clientY;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        // Create a lightweight MouseEvent-like object by reusing PointerEvent (compatible with MouseEvent signature)
        try { this.onMouseMove(ev as unknown as MouseEvent); } catch (e) { /* ignore */ }
      } else {
        // pointer is outside canvas -> hide tooltip
        try { this.zone.run(() => { this.hoverTooltipVisible = false; }); } catch {}
        try { this.cdr.detectChanges(); } catch {}
      }
    } catch {
      try { this.zone.run(() => { this.hoverTooltipVisible = false; }); } catch {}
    }
  };

  /**
   * Check if the given event occurred inside the GUI container.
   * @param ev The event to check.
   * @private
   */
  private isEventInsideGui(ev: Event & { clientX?: number; clientY?: number }): boolean {
    try {
      const container = this.guiContainerRef?.nativeElement as HTMLElement | undefined;
      if (!container) return false;

      // 1) If composedPath is available (covers Shadow DOM), check the path
      const anyEv: any = ev as any;
      if (typeof anyEv.composedPath === 'function') {
        const path = anyEv.composedPath();
        if (Array.isArray(path)) {
          for (const node of path) {
            try {
              if (node === container) return true;
              if (node && node.nodeType === 1 && container.contains(node as Node)) return true;
            } catch {}
          }
        }
      }

      // 2) Fallback to target containment
      const t = ev.target as Node | null;
      if (t && container.contains(t)) return true;

      // 3) Bounding-rect hit test using client coordinates
      if (typeof ev['clientX'] === 'number' && typeof ev['clientY'] === 'number') {
        const rect = container.getBoundingClientRect();
        const x = ev['clientX'] as number;
        const y = ev['clientY'] as number;
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return true;
      }

      return false;
    } catch {
      return false;
    }
  }

  /**
   * Check if any label sprite is currently visible.
   * @private
   */
  private isAnyLabelVisible(): boolean {
    let found = false;
    try {
      this.rootGroup.traverse(o => {
        if (found) return;
        if ((o as any).userData?.isLabel && (o as THREE.Sprite).isSprite) {
          try {
            if ((o as THREE.Sprite).visible) found = true;
          } catch {}
        }
      });
    } catch {}
    return found;
  }

  /**
   * Zoom the camera in by moving it closer to the controls target.
   * @param stepFactor The zoom step factor (default is 0.9 for 10% zoom in).
   * @private
   */
  private zoomIn(stepFactor: number = 0.9): void {
    try {
      if (!this.camera || !this.controls) return;
      const target = this.controls.target.clone();
      const dir = this.camera.position.clone().sub(target);
      const dist = Math.max(1e-6, dir.length());
      const minD = Math.max(1, this.controls.minDistance || 1);
      const newDist = Math.max(minD, dist * stepFactor);
      this.camera.position.copy(target.add(dir.normalize().multiplyScalar(newDist)));
      this.camera.updateProjectionMatrix();
      this.controls.update();
    } catch {}
  }

  /**
   * Zoom the camera out by moving it away from the controls target.
   * @param stepFactor The zoom step factor (default is 0.9 for 10% zoom out).
   * @private
   */
  private zoomOut(stepFactor: number = 0.9): void {
    try {
      if (!this.camera || !this.controls) return;
      const target = this.controls.target.clone();
      const dir = this.camera.position.clone().sub(target);
      const dist = Math.max(1e-6, dir.length());
      const maxD = Math.max(dist, this.controls.maxDistance || dist * 10);
      const newDist = Math.min(maxD, dist / stepFactor);
      this.camera.position.copy(target.add(dir.normalize().multiplyScalar(newDist)));
      this.camera.updateProjectionMatrix();
      this.controls.update();
    } catch {}
  }

  /**
   * Create and configure the WebGL renderer.
   * @param canvas The HTML canvas element to use for rendering.
   * @private
   */
  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    try {
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      // Set encoding if available
      (r as any).outputEncoding = (THREE as any).sRGBEncoding || (THREE as any).sRGBColorSpace || undefined;
    } catch {}
    return r;
  }

  /**
   * Fullscreen change handler to adjust renderer size.
   */
  private onFullscreenChange = () => {
    try {
      if (!this.renderer) return;
      try {
        const canvas = this.renderer.domElement;
        this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      } catch {}
      try { this.renderer.render(this.scene, this.camera); } catch {}
    } catch (e) {
      console.warn('[3D] onFullscreenChange failed', e);
    }
  };

  /**
   * Attempt to open the info panel for the currently focused or hovered object.
   * @private
   */
  private tryOpenInfoOnCurrentTarget() {
    try {
      // If already focused, open directly
      if (this.focusedObject) {
        // Do not open info for carparks or solarparks
        try {
          const kindRaw = (this.focusedObject as any).userData?.kind || '';
          const kind = String(kindRaw || '').toLowerCase();
          if (kind.includes('carpark') || kind.includes('solarpark')) return;
        } catch {}
        try { this.onInfoButtonClicked(); } catch {}
        return;
      }

      // Try objectPicker's selected object first (if selection logic set it)
      try {
        const picked = this.objectPicker.getSelectedObject();
        if (picked) {
          // If picked is a carpark/solarpark, do not open info
          try {
            const kindRaw = (picked as any).userData?.kind || '';
            const kind = String(kindRaw || '').toLowerCase();
            if (kind.includes('carpark') || kind.includes('solarpark')) {
              // set focus but do not open info
              this.focusedObject = picked;
              return;
            }
          } catch {}
          this.focusedObject = picked;
          try { this.onInfoButtonClicked(); } catch {}
          return;
        }
      } catch {}

      // Try hovered object as last quick attempt
      try {
        const hovered = this.objectPicker.getHoveredObject();
        if (hovered) {
          // If hovered is carpark/solarpark, set focus and do not open info
          try {
            const kindRaw = (hovered as any).userData?.kind || '';
            const kind = String(kindRaw || '').toLowerCase();
            if (kind.includes('carpark') || kind.includes('solarpark')) { this.focusedObject = hovered; return; }
          } catch {}
          this.focusedObject = hovered;
          try { this.onInfoButtonClicked(); } catch {}
          return;
        }
      } catch {}

      // If there is a visible label but focusedObject wasn't populated yet,
      // try to derive the focused object from the label so 'i' works immediately
      // after focusing (when setVisibleLabel may not have run synchronously).
      if (!this.focusedObject && this.visibleLabel) {
        try {
          // Some labels store a direct parent reference
          const parentObj = (this.visibleLabel as any).userData?.parentObject as THREE.Object3D | undefined;
          if (parentObj) {
            this.focusedObject = parentObj;
            try { this.onInfoButtonClicked(); } catch {}
            return;
          }

          // Otherwise walk up the scene graph from the sprite to find the first node
          // that looks like a selectable entity (has userData.kind)
          let p: THREE.Object3D | null = (this.visibleLabel as any).parent || null;
          while (p) {
            const ud = (p as any).userData || {};
            if (ud && ud.kind) {
              this.focusedObject = p;
              try { this.onInfoButtonClicked(); } catch {}
              return;
            }
            p = p.parent;
          }
        } catch {
          // swallow fallback errors
        }
      }

      // Build clickable objects set (same as in onCanvasClick hover logic)
      const clickableObjects: THREE.Object3D[] = [];
      const allowedKinds = new Set(['containerYard', 'yard', 'dock', 'warehouse', 'crane', 'truck', 'vessel', 'solarPark', 'carPark']);
      for (const child of this.rootGroup.children) {
        const ud = (child as any).userData || {};
        const kind = ud.kind as string | undefined;
        if (ud.selectable === true || (kind && allowedKinds.has(kind))) clickableObjects.push(child);
      }

      if (clickableObjects.length === 0) return;

      // Use last known mouse coordinates (updated by onMouseMove). If not set, use center (0,0)
      const nx = this.mouse.x;
      const ny = this.mouse.y;
      this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
      const intersects = this.raycaster.intersectObjects(clickableObjects, true);
      if (!intersects || intersects.length === 0) return;

      // Walk up to top-level selectable object
      let selectedObject: THREE.Object3D | null = intersects[0].object as THREE.Object3D | null;
      while (selectedObject && !clickableObjects.includes(selectedObject) && selectedObject.parent) selectedObject = selectedObject.parent;
      if (!selectedObject) return;

      // Focus and show label, then open info
      try {
        const objectType = (selectedObject as any).userData?.kind || (selectedObject as any).type || '';
        if (this.controls) {
          try { this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType); } catch {}
        }
        this.showLabelForObject(selectedObject);
        try { this.onInfoButtonClicked(); } catch {}
      } catch (e) {
        // ignore
      }
    } catch (e) {
      // swallow
    }
  }
}
