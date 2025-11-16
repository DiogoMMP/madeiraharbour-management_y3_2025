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

  /** Collision detection configuration */
  collision: {
    /** Base safe distance buffer around objects */
    baseSafeDistance: number;
    /** Margin for bounding box expansion (prevents touching walls) */
    boundingBoxMargin: number;
    /** Proximity threshold for nearby object detection */
    proximityThreshold: number;
    /** Movement buffer multiplier (adds safety margin when approaching) */
    movementBufferMultiplier: number;
    /** Emergency buffer added when blocking movement */
    emergencyBuffer: number;
    /** Multiplier for previous distance to prevent stuck camera */
    stuckPreventionMultiplier: number;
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
  far: 5000,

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

  collision: {
    baseSafeDistance: 100,
    boundingBoxMargin: 80,
    proximityThreshold: 100,
    movementBufferMultiplier: 1.1,
    emergencyBuffer: 40,
    stuckPreventionMultiplier: 0.95,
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
    minDistance: 50,
    maxDistance: 500,
    rotateSpeed: 0.8,
    zoomSpeed: 0.7,
    offsetY: 0.3, // Look slightly down at warehouse
  },
  dock: {
    minDistance: 80,
    maxDistance: 600,
    rotateSpeed: 0.9,
    zoomSpeed: 0.8,
    offsetY: 0.4, // Look down at dock from above
  },
  containerYard: {
    minDistance: 100,
    maxDistance: 800,
    rotateSpeed: 1.0,
    zoomSpeed: 0.9,
    offsetY: 0.5, // Higher view for yard overview
  },
  default: {
    minDistance: 150,
    maxDistance: 1000,
    rotateSpeed: 0.9,
    zoomSpeed: 0.8,
    offsetY: 0.4,
  },
};

/**
 * Relaxed camera configuration.
 * Allows closer approach to objects, less aggressive collision detection.
 * Use when users need to inspect objects more closely.
 */
export const RELAXED_CAMERA_CONFIG: CameraConfig = {
  ...DEFAULT_CAMERA_CONFIG,

  orbitControls: {
    ...DEFAULT_CAMERA_CONFIG.orbitControls,
    minDistance: 50,
    rotateSpeed: 1.2,
    zoomSpeed: 1.0,
  },
};

/**
 * Strict camera configuration.
 * Maintains larger distances from objects, more aggressive collision prevention.
 * Use when safety and preventing clipping is critical.
 */
export const STRICT_CAMERA_CONFIG: CameraConfig = {
  ...DEFAULT_CAMERA_CONFIG,

  orbitControls: {
    ...DEFAULT_CAMERA_CONFIG.orbitControls,
    minDistance: 300,
    rotateSpeed: 0.7,
    zoomSpeed: 0.6,
  },

  collision: {
    ...DEFAULT_CAMERA_CONFIG.collision,
    baseSafeDistance: 150,
    boundingBoxMargin: 120,
    proximityThreshold: 150,
    movementBufferMultiplier: 1.2,
    emergencyBuffer: 60,
    stuckPreventionMultiplier: 0.98,
  },
};

/**
 * Debug camera configuration.
 * Allows very close approach and relaxed constraints for testing.
 * WARNING: May allow clipping through objects - for development only!
 */
export const DEBUG_CAMERA_CONFIG: CameraConfig = {
  ...DEFAULT_CAMERA_CONFIG,

  orbitControls: {
    ...DEFAULT_CAMERA_CONFIG.orbitControls,
    minDistance: 10,
    maxDistance: 10000,
    rotateSpeed: 1.5,
    zoomSpeed: 1.5,
  },

  collision: {
    ...DEFAULT_CAMERA_CONFIG.collision,
    baseSafeDistance: 20,
    boundingBoxMargin: 15,
    proximityThreshold: 30,
    movementBufferMultiplier: 1.02,
    emergencyBuffer: 10,
    stuckPreventionMultiplier: 0.85,
  },
};



