import { Injectable } from '@angular/core';
import * as THREE from 'three';

@Injectable({ providedIn: 'root' })
export class CameraControlService {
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
    return new THREE.PerspectiveCamera(60, canvas.clientWidth / canvas.clientHeight, 0.1, 5000);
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
   *
   * Parameters:
   * - camera: Perspective camera to move.
   * - objects: Array of root objects that should fit into view.
   */
  fitToObjects(camera: THREE.PerspectiveCamera, objects: THREE.Object3D[]): void {
    if (!objects || objects.length === 0) return;
    const box = new THREE.Box3();
    for (const o of objects) box.expandByObject(o);

    const size = new THREE.Vector3(); box.getSize(size);
    const center = new THREE.Vector3(); box.getCenter(center);

    const maxDim = Math.max(size.x, size.z);
    const dist = Math.max(300, maxDim * 0.9);

    camera.position.set(center.x + dist, center.y + dist * 0.6, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  }
}
