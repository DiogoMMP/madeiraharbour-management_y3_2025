/**
 * Data Transfer Object representing a Vessel.
 * Fields mirror the backend VesselDto: IMO, VesselName, Size, VesselTypeName, DockId, ShippingAgentId
 * Converted to camelCase to match frontend conventions.
 */
export interface VesselDTO {
  imo: string;
  vesselName: string;
  size: number;
  vesselTypeName: string;
  dockId?: string | null;
  shippingAgentId: string;
}
