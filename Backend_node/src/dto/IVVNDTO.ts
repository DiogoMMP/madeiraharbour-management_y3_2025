/**
 * Data Transfer Object for Vessel Visit Notification
 */
export type IVVNDTO = {
  vvnId: string;
  imo: string;
  vesselName?: string;
  expectedArrivalDate?: IDateDTO;
  expectedDepartureDate?: IDateDTO;
  status?: string;
  [key: string]: any; // Allow additional properties
}

/**
 * DTO for date value object.
 */
export interface IDateDTO {
    day: number;
    month: number;
    year: number;
}