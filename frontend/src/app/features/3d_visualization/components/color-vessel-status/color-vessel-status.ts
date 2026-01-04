import * as THREE from 'three';
import { OperationalStatusService } from '../../services/operational-status.service';

// Map operational status token to display label and color
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  'OPERATIONAL_STATUS.UNLOADING': { label: 'Unloading', color: '#FFC107' }, // yellow
  'OPERATIONAL_STATUS.LOADING': { label: 'Loading', color: '#28A745' }, // green
  'OPERATIONAL_STATUS.MAINTENANCE': { label: 'Maintenance', color: '#DC3545' } // red
};

/**
 * Class to color vessels in a Three.js scene based on their operational status.
 * It periodically fetches status data from the OperationalStatusService and
 * applies color overlays to vessel objects in the scene.
 */
export class ColorVesselStatus {
  private rootGroup: THREE.Group;
  private svc: OperationalStatusService;
  private fileName: string | null;
  private intervalMs: number;
  private timer: any = null;
  private lastData: Map<string, string> = new Map();
  private originalMaterials: WeakMap<THREE.Object3D, THREE.Material | THREE.Material[]> = new WeakMap();

  /**
   * Constructor
   * @param rootGroup root Three.js group containing vessel objects
   * @param svc OperationalStatusService instance to fetch status data
   * @param fileName operational status file name
   * @param intervalMs interval in milliseconds to refresh data (default 30000ms)
   */
  constructor(rootGroup: any, svc: OperationalStatusService, fileName: string | null, intervalMs: number = 30000) {
    this.rootGroup = rootGroup as THREE.Group;
    this.svc = svc;
    this.fileName = fileName;
    this.intervalMs = intervalMs || 30000;
  }

  /**
   * Start the periodic fetching and applying of vessel status colors.
   */
  start() {
    // run immediately then schedule
    this.fetchAndApply().catch(e => console.warn('[ColorVesselStatus] initial fetch failed', e));
    try {
      this.stop();
      this.timer = setInterval(() => {
        this.fetchAndApply().catch(e => console.warn('[ColorVesselStatus] periodic fetch failed', e));
      }, this.intervalMs);
    } catch (e) {
      console.warn('[ColorVesselStatus] start scheduling failed', e);
    }
  }

  /**
   * Stop the periodic fetching and applying of vessel status colors.
   */
  stop() {
    try {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    } catch (e) {
      // ignore
    }
  }

  /**
   * Fetch vessel status data and apply color overlays to vessels in the scene.
   * @private
   */
  private async fetchAndApply() {
    if (!this.svc || !this.fileName) return;
    try {
      // Collect vessel ids present in the current scene
      const vesselObjs: THREE.Object3D[] = [];
      this.rootGroup.traverse((obj: THREE.Object3D) => {
        try {
          const ud = (obj as any).userData || {};
          const kind = String(ud.kind || '').toLowerCase();
          if (kind !== 'vessel') return;
          vesselObjs.push(obj);
        } catch {}
      });

      if (vesselObjs.length === 0) return;

      // Fetch status for each vessel via the correct service method
      const updates = new Map<string, string>();
      await Promise.all(vesselObjs.map(async (obj) => {
        const ud = (obj as any).userData || {};
        const id = String(ud.id || ud.name || ud.entityId || (obj as any).name || '');
        if (!id) return;
        try {
          const res = await this.svc.GetVesselStatus(String(this.fileName), id).toPromise();
          const st = (res && res.operationalStatus) ? String(res.operationalStatus) : '';
          updates.set(id, st);
        } catch (e) {
          updates.set(id, '');
        }
      }));

      // apply to scene vessels
      vesselObjs.forEach((obj: THREE.Object3D) => {
        try {
          const ud = (obj as any).userData || {};
          const id = String(ud.id || ud.name || ud.entityId || (obj as any).name || '');
          const newStatus = updates.get(id) || '';
          const prev = this.lastData.get(id) || '';
          if (newStatus === prev) {
            // still same, skip
            (obj as any).userData.operationalStatus = newStatus || undefined;
            return;
          }

          // store original material if not stored
          if (!this.originalMaterials.has(obj)) {
            // try to capture a single material (for Mesh) or array
            const mat = (obj as any).material || (obj as any).children?.[0]?.material || null;
            if (mat) this.originalMaterials.set(obj, mat);
          }

          // decide color
          const mapping = STATUS_MAP[newStatus] || null;
          if (mapping) {
            // apply an emissive / color overlay by finding meshes under this object
            obj.traverse((n: any) => {
              if (n.isMesh && n.material) {
                try {
                  // create a shallow clone of material to avoid mutating shared materials
                  const oldMat = n.material;
                  const matClone = Array.isArray(oldMat) ? oldMat.map((m: any) => m.clone()) : oldMat.clone();
                  // try setting color or emissive if present
                  if (Array.isArray(matClone)) {
                    matClone.forEach((m: any) => { try { if ('color' in m) m.color = new THREE.Color(mapping.color); if ('emissive' in m) m.emissive = new THREE.Color(mapping.color); } catch {} });
                  } else {
                    try { if ('color' in matClone) matClone.color = new THREE.Color(mapping.color); if ('emissive' in matClone) matClone.emissive = new THREE.Color(mapping.color); } catch {}
                  }
                  n.material = matClone;
                } catch (e) {
                  // ignore per-mesh errors
                }
              }
            });
          } else {
            // unknown or empty status -> restore original materials
            const orig = this.originalMaterials.get(obj);
            if (orig) {
              obj.traverse((n: any) => {
                if (n.isMesh && n.material) {
                  try {
                    n.material = orig;
                  } catch {}
                }
              });
            }
          }

          // update userData for tooltip
          (obj as any).userData.operationalStatus = newStatus || undefined;
          this.lastData.set(id, newStatus || '');
        } catch (e) {
          // ignore per-object errors
        }
      });

    } catch (e) {
      console.warn('[ColorVesselStatus] fetch failed', e);
    }
  }
}
