export interface SimpleDateDTO {
  day?: number | null;
  month?: number | null;
  year?: number | null;
  // ISO-ish string used in many templates (e.g. 'YYYY-MM-DD' or full ISO). Keep optional and nullable.
  date?: string | null;
}

export interface CrewMemberDTO {
  citizenId: string | null;
  nationalityCode: string | null;
  nationalityName: string | null;
  name: string | null;
}

export interface CrewManifestDTO {
  crewMembers: CrewMemberDTO[];
}

export interface ContainerDTO {
  containerId: string | null;
  cargoTeu: number | null;
  cargoType: string | null;
  description: string | null;
  row: number | null;
  bay: number | null;
  tier: number | null;
  sizeTeu: number | null;
}

export interface CargoManifestDTO {
  loading: boolean;
  unloading: boolean;
  containers: ContainerDTO[];
  // convenience items list used in templates
  items?: Array<{ description?: string | null; weightKg?: number | null }>;
}

// DTO used by clients to create a new VVN (matches server CreateVesselVisitNotificationDTO)
export interface CreateVesselVisitNotificationDTO {
  crewManifest: CrewManifestDTO;
  dateArrival: SimpleDateDTO;
  dateDeparture: SimpleDateDTO;
  cargoManifest: CargoManifestDTO;
  vesselIMO: string;
  shippingAgentRepresentativeId?: string; // optional: server derives from cookie
  // Initial status for the VVN when created from client (e.g. 'InProgress' or 'Submitted')
  vvnStatus: string;
}

export interface VesselVisitNotificationDTO {
  vesselVisitNotificationId?: string | null;
  vvnStatus?: string | null;
  crewManifest?: CrewManifestDTO | null;
  dateArrival?: SimpleDateDTO | null;
  dateDeparture?: SimpleDateDTO | null;
  reason?: string | null;
  decisions?: string[] | null; // corrected type to array
  cargoManifest?: CargoManifestDTO | null;
  portAuthorityOfficerId?: string | null; // align with backend naming
  portAuthorityOfficerName?: string | null; // optional display name if backend provides it
  vesselIMO?: string | null;
  shippingAgentRepresentativeId?: string | null;
  // Backwards-compatible alias - some templates/components still reference 'shippingAgentRepresentativeCode'
  shippingAgentRepresentativeCode?: string | null;
  assignedDock?: string | null;
}

// Grouping DTO returned by approvedBySubmissionDateRangeGroupedByDock
export interface DockVvnsGroupDTO {
  dockId?: string | null;
  dockName?: string | null;
  vvnCount?: number | null;
  vvns?: VesselVisitNotificationDTO[] | null;
}
