/**
 * Data Transfer Object for Vessel Visit Notification
 */
export interface IVVNDTO {
  vvnId: string;
  imo: string;
  vesselName?: string;
  expectedArrivalDate?: Date;
  expectedDepartureDate?: Date;
  status?: string;
  [key: string]: any; // Allow additional properties
}

