import { Injectable } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEFAULT_CAMERA_CONFIG, CameraConfig, OBJECT_CAMERA_CONFIGS } from '../../config/camera-config';

export interface OrbitControlOptions {
  minDistance?: number;
  maxDistance?: number;
  enableDamping?: boolean;
  dampingFactor?: number;
  rotateSpeed?: number;
  zoomSpeed?: number;
  target?: THREE.Vector3;
}

@Injectable({ providedIn: 'root' })
export class CameraControlService {
  private config: CameraConfig = DEFAULT_CAMERA_CONFIG;

  /**
   * Get current camera configuration.
   */
  getConfig(): CameraConfig {
    return this.config;
  }

  /**
   * Create a perspective camera sized to the provided canvas. This function only instantiates
   * the camera; any orbit/controls are intentionally left to the caller to implement.
   *
   * Parameters:
   * - canvas: HTMLCanvasElement used to derive the initial aspect ratio.
   *
   * Returns:
   * - THREE.PerspectiveCamera ready to be added to a scene and used for rendering.
   */
  createCamera(canvas: HTMLCanvasElement): THREE.PerspectiveCamera {
    return new THREE.PerspectiveCamera(
      this.config.fov,
      canvas.clientWidth / canvas.clientHeight,
      this.config.near,
      this.config.far
    );
  }

  /**
   * Update the camera projection parameters after a canvas resize. Keeps the aspect ratio
   * in sync with the current canvas dimensions.
   *
   * Parameters:
   * - camera: Perspective camera to update.
   * - canvas: Canvas with the latest client dimensions.
   */
  updateOnResize(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement): void {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }

  /**
   * Position and orient the camera so that all provided objects fit within view.
   * This computes a world-space bounding box and places the camera at a distance
   * proportional to the largest horizontal dimension, looking at the center.
   * Returns both the center point and recommended minDistance.
   *
   * Parameters:
   * - camera: Perspective camera to move.
   * - objects: Array of root objects that should fit into view.
   *
   * Returns:
   * - Object with center Vector3 and recommended minDistance, or null if no objects.
   */
  fitToObjects(
    camera: THREE.PerspectiveCamera,
    objects: THREE.Object3D[]
  ): { center: THREE.Vector3; minDistance: number } | null {
    if (!objects || objects.length === 0) return null;

    const box = new THREE.Box3();
    for (const o of objects) box.expandByObject(o);

    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);

    // Calculate the radius from center to the furthest corner of the bounding box
    // This is the actual distance from center to the edge of the scene
    const halfSize = size.clone().multiplyScalar(0.5);
    const radius = halfSize.length(); // Distance from center to corner

    // minDistance should be slightly larger than the radius to keep camera outside objects
    // Add 20% buffer to ensure camera doesn't clip into objects at the edge
    const recommendedMinDistance = Math.max(radius * 1.2, 150);

    const maxDim = Math.max(size.x, size.z);
    const dist = Math.max(300, maxDim * 0.9);

    camera.position.set(center.x + dist, center.y + dist * 0.6, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();

    return {
      center: center.clone(),
      minDistance: recommendedMinDistance
    };
  }

  /**
   * Create and configure OrbitControls for smooth camera interaction.
   * - Right-click drag for orbiting
   * - Mouse wheel for zoom (dolly)
   * - Damping for smooth, responsive movement
   *
   * Parameters:
   * - camera: The perspective camera to control.
   * - canvas: The DOM element that will receive mouse events.
   * - options: Optional configuration for sensitivity, limits, and target (overrides config).
   *
   * Returns:
   * - Configured OrbitControls instance ready to use.
   */
  createOrbitControls(
    camera: THREE.PerspectiveCamera,
    canvas: HTMLCanvasElement,
    options?: OrbitControlOptions
  ): OrbitControls {
    const controls = new OrbitControls(camera, canvas);
    const cfg = this.config.orbitControls;

    // Enable damping for smooth, responsive movement
    controls.enableDamping = options?.enableDamping ?? cfg.enableDamping;
    controls.dampingFactor = options?.dampingFactor ?? cfg.dampingFactor;

    // Disable panning to keep focus on orbiting and zooming
    controls.enablePan = cfg.enablePan;

    // Set safe zoom limits
    controls.minDistance = options?.minDistance ?? cfg.minDistance;
    controls.maxDistance = options?.maxDistance ?? cfg.maxDistance;

    // Tune rotation and zoom sensitivity
    controls.rotateSpeed = options?.rotateSpeed ?? cfg.rotateSpeed;
    controls.zoomSpeed = options?.zoomSpeed ?? cfg.zoomSpeed;

    // Constrain camera to stay above ground (Y >= 0)
    controls.maxPolarAngle = cfg.maxPolarAngle;

    // Map right mouse button to rotation (orbit)
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE
    };

    // Set initial target if provided
    if (options?.target) {
      controls.target.copy(options.target);
    }

    controls.update();
    return controls;
  }

  /**
   * Enforce camera position constraints (e.g., Y >= 0).
   * Call this in the render loop to ensure constraints are maintained.
   *
   * Parameters:
   * - camera: The camera to constrain.
   * - minY: Minimum Y position (default: 0).
   */
  enforceCameraConstraints(camera: THREE.PerspectiveCamera, minY: number = 0): void {
    if (camera.position.y < minY) {
      camera.position.y = minY;
    }
  }

  /**
   * Focus camera on a specific object with object-type-specific settings.
   *
   * Parameters:
   * - camera: The camera to position.
   * - controls: The orbit controls to update.
   * - object: The object to focus on.
   * - objectType: Type of object (warehouse, dock, containerYard, etc.).
   *
   * Returns:
   * - The new camera target position.
   */
  focusOnObject(
    camera: THREE.PerspectiveCamera,
    controls: OrbitControls,
    object: THREE.Object3D,
    objectType: string = 'default'
  ): THREE.Vector3 {
    // Get object-specific config or use default
    const objectConfig = OBJECT_CAMERA_CONFIGS[objectType] || OBJECT_CAMERA_CONFIGS['default'];

    // Calculate object bounding box
    const box = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);

    // Calculate distance based on object size
    const maxDim = Math.max(size.x, size.y, size.z);
    // Start at a comfortable viewing distance between min and max
    // Ensure we respect minDistance to avoid being too close
    const targetDistance = Math.max(
      maxDim * 1.5,
      objectConfig.minDistance * 1.2  // Start 20% beyond minDistance
    );
    // Cap at 80% of maxDistance to leave room for zooming out
    const distance = Math.min(
      targetDistance,
      objectConfig.maxDistance * 0.8
    );

    // Position camera at an angle above the object
    const angle = Math.PI / 4; // 45 degrees
    const offsetX = Math.cos(angle) * distance;
    const offsetZ = Math.sin(angle) * distance;
    const offsetY = distance * objectConfig.offsetY;

    camera.position.set(
      center.x + offsetX,
      center.y + offsetY,
      center.z + offsetZ
    );
    camera.lookAt(center);

    // Update orbit controls with object-specific settings
    controls.target.copy(center);
    controls.minDistance = objectConfig.minDistance;
    controls.maxDistance = objectConfig.maxDistance;
    controls.rotateSpeed = objectConfig.rotateSpeed;
    controls.zoomSpeed = objectConfig.zoomSpeed;
    controls.update();

    return center.clone();
  }
}

