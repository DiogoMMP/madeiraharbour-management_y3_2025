export interface DateDTO {
  date?: string; // ISO date-time string
}

export interface VesselVisitNotificationDTO {
  vesselVisitNotificationId: string;
  vvnStatus: string;
  vesselIMO: string;
  shippingAgentRepresentative: string;
  dateArrival?: DateDTO;
  dateDeparture?: DateDTO;
  assignedDock?: string | null;
  reason?: string | null;
}
