
//------------------------------------------
// Dock Interfaces
//------------------------------------------

export interface DockEntity {
  id: string;
  generalData: GeneralDataDock;
  restrictedData?: RestrictedDataDock;
}

export interface GeneralDataDock {
  name: string;
  location: string;
  length: number;
  depth: number;
  max_draft: number;
  vessel_types: string[];
}

export interface RestrictedDataDock {
  status: string;
  vesselAssigned: string;
  OngoingOperations: string[];
}

//------------------------------------------
// Vessel Interfaces
//------------------------------------------
export interface VesselEntity {
  id: string;
  generalData: GeneralDataVessel;
  restrictedData?: RestrictedDataVessel;
}

export interface GeneralDataVessel {
  name: string;
  size: number;
  type: string;
  dockID: string;
  operator: string;
}

export interface RestrictedDataVessel {
  operationalStatus: string;
  cargoOperationContainers: number
  ETA: string;
  ETD: string;
  authorityOfficer: string;
  totalCrew: number;
  crewMembers: CrewMember[];
  totalContainers: number;
  containers: Container[];
}

export interface CrewMember {
  name: string;
  citizenID: number;
  Nationality: string;
}

export interface Container {
  id: string;
  size: string;
  cargo: string;
  type: string;
}

//------------------------------------------
// Crane Interfaces
//------------------------------------------
export interface CraneEntity {
  id: string;
  generalData: GeneralDataCrane;
  restrictedData?: RestrictedDataCraneAndTruck;
}

export interface GeneralDataCrane {
  assignedDock: string;
  setupTimeMinutes: number;
  containersPerHour: number;
  operationalWindow: string;
  qualifications: string[];
}

export interface RestrictedDataCraneAndTruck {
  currentStatus: string;
  staffRequired: string;
  nextTaskAssignment: string;
}

//------------------------------------------
// Truck Interfaces
//------------------------------------------
export interface TruckEntity {
  id: string;
  generalData: GeneralDataTruck;
  restrictedData?: RestrictedDataCraneAndTruck;
}

export interface GeneralDataTruck {
  assignedArea: string;
  setupTimeMin: number;
  containersPerTrip: number;
  averageSpeedKmh: number;
  operationalWindow: string;
  qualifications: string[];
}

//------------------------------------------
// Yard Interfaces
//------------------------------------------
export interface YardEntity {
  id: string;
  generalData: GeneralDataStorageArea;
  restrictedData?: RestrictedDataStorageArea;
}

//------------------------------------------
// Warehouse Interfaces
//------------------------------------------
export interface WarehouseEntity {
  id: string;
  generalData: GeneralDataStorageArea;
  restrictedData?: RestrictedDataStorageArea;
}

export interface GeneralDataStorageArea {
  location: string;
  capacityTEU: string;
  rows: number;
  bays: number;
  tiers: number;
  docksServed: string[];
}

export interface RestrictedDataStorageArea {
  occupancyTEU: string;
  occupancyRate: string;
  distanceToDocks: distanceToDocks[];
}

export interface distanceToDocks {
  dockID: string;
  distanceMeters: number;
}

export interface OperationalStatus {
  name: string;
  docks?: DockEntity;
  vessels?: VesselEntity;
  cranes?: CraneEntity;
  trucks?: TruckEntity;
  yards?: YardEntity;
  warehouses?: WarehouseEntity;
}

export interface OperationalStatusMeta {
  fileName: string;
  displayName: string;
}
