/**
 * Data Transfer Object representing a Dock.
 */
export interface DockDTO {
  dockId: string;
  dockName: string;
  location: string;
  length: number;
  depth: number;
  maxDraft: number;
  vesselTypes: string[];
}

