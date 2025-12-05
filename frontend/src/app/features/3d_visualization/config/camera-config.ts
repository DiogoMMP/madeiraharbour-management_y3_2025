/**
 * Configuration for camera controls in 3D visualization.
 * Adjust these values to tune camera behavior and collision detection.
 */

export interface CameraConfig {
  /** Field of view in degrees */
  fov: number;
  /** Near clipping plane distance */
  near: number;
  /** Far clipping plane distance */
  far: number;

  /** Orbit controls configuration */
  orbitControls: {
    /** Enable smooth damping for camera movement */
    enableDamping: boolean;
    /** Damping factor (lower = smoother, 0.05-0.15 recommended) */
    dampingFactor: number;
    /** Enable panning (typically disabled for orbit-only interaction) */
    enablePan: boolean;
    /** Minimum distance from target (zoom-in limit) */
    minDistance: number;
    /** Maximum distance from target (zoom-out limit) */
    maxDistance: number;
    /** Rotation speed multiplier (0.5-1.5 recommended) */
    rotateSpeed: number;
    /** Zoom speed multiplier (0.5-1.5 recommended) */
    zoomSpeed: number;
    /** Maximum polar angle (prevents camera from going below ground) */
    maxPolarAngle: number;
  };

  /** Ground constraint */
  groundConstraint: {
    /** Minimum Y position (camera cannot go below this) */
    minY: number;
  };
}

/**
 * Default camera configuration.
 * This provides balanced settings for most port visualization scenarios.
 */
export const DEFAULT_CAMERA_CONFIG: CameraConfig = {
  fov: 60,
  near: 0.1,
  // Increased far plane to allow much larger scene extents (ground may be below y=0)
  far: 15000,

  orbitControls: {
    enableDamping: true,
    dampingFactor: 0.08,
    enablePan: false,
    minDistance: 3500,
    maxDistance: 4000,
    rotateSpeed: 0.9,
    zoomSpeed: 0.8,
    maxPolarAngle: Math.PI / 2 - 0.01, // Prevent going below horizon
  },

  groundConstraint: {
    minY: 0,
  },
};

/**
 * Object-specific camera configurations.
 * Define different orbit settings for different object types.
 */
export interface ObjectCameraConfig {
  minDistance: number;
  maxDistance: number;
  rotateSpeed: number;
  zoomSpeed: number;
  offsetY: number; // Vertical offset for camera position
}

export const OBJECT_CAMERA_CONFIGS: Record<string, ObjectCameraConfig> = {
  warehouse: {
    minDistance: 800,
    maxDistance: 1200,
    rotateSpeed: 0.8,
    zoomSpeed: 0.7,
    offsetY: 0.3, // Look slightly down at warehouse
  },
  dock: {
    minDistance: 600,
    maxDistance: 1500,
    rotateSpeed: 0.85,
    zoomSpeed: 0.75,
    offsetY: 0.35, // Look down at dock facilities
  },
  containerYard: {
    minDistance: 700,
    maxDistance: 1300,
    rotateSpeed: 0.8,
    zoomSpeed: 0.75,
    offsetY: 0.3, // View container stacks from above
  },
  yard: {
    minDistance: 700,
    maxDistance: 1300,
    rotateSpeed: 0.8,
    zoomSpeed: 0.75,
    offsetY: 0.3, // Same as containerYard
  },
  crane: {
    minDistance: 400,
    maxDistance: 900,
    rotateSpeed: 0.9,
    zoomSpeed: 0.8,
    offsetY: 0.5, // View crane from elevated angle
  },
  vessel: {
    minDistance: 500,
    maxDistance: 1200,
    rotateSpeed: 0.85,
    zoomSpeed: 0.75,
    offsetY: 0.4, // View vessel from side angle
  },
  truck: {
    minDistance: 200,
    maxDistance: 600,
    rotateSpeed: 0.9,
    zoomSpeed: 0.85,
    offsetY: 0.3, // Close-up view of truck
  },
  solarPark: {
    minDistance: 600,
    maxDistance: 1200,
    rotateSpeed: 0.8,
    zoomSpeed: 0.75,
    offsetY: 0.35, // View solar panels from above
  },
  carPark: {
    minDistance: 500,
    maxDistance: 1000,
    rotateSpeed: 0.8,
    zoomSpeed: 0.75,
    offsetY: 0.35, // View car park layout from above
  },
  default: {
    minDistance: 500,
    maxDistance: 1000,
    rotateSpeed: 0.9,
    zoomSpeed: 0.8,
    offsetY: 0.4,
  },
};




