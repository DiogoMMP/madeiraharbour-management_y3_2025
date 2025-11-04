export interface OperationalCapacityDto {
  capacityKind?: string | null;
  genericValue?: number | null;
  containersPerHour?: number | null;
  containersPerTrip?: number | null;
  averageSpeedKmph?: number | null;
}

export interface PhysicalResourceDTO {
  PhysicalResourceId: string; // business code
  Id?: number | null; // internal DB id
  Description?: string | null;
  PhysicalResourceType?: string | null;
  PhysicalResourceStatus?: string | null;
  SetupMinutes?: number | null;
  OperationalCapacity?: OperationalCapacityDto | null;
  OperationalWindow?: Record<string, string> | null;
  AssignedDockName?: string | null;
  AssignedStorageAreaId?: string | null;
  Qualifications?: string[] | null;
  CreatedAt?: string | null; // ISO date
  UpdatedAt?: string | null;
}

export interface PhysicalResourceCreateDTO {
  PhysicalResourceId: string; // required
  Description?: string | null;
  PhysicalResourceType?: string | null;
  SetupMinutes?: number | null;
  OperationalCapacity?: OperationalCapacityDto | null;
  OperationalWindow?: Record<string, string> | null;
  AssignedDockName?: string | null;
  AssignedStorageAreaId?: string | null;
  QualificationsNames?: string[] | null;
}

export interface PhysicalResourceUpdateDTO {
  Description?: string | null;
  PhysicalResourceType?: string | null;
  SetupMinutes?: number | null;
  OperationalCapacity?: OperationalCapacityDto | null;
  OperationalWindow?: Record<string, string> | null;
  AssignedDockName?: string | null;
  AssignedStorageAreaId?: string | null;
  Qualifications?: string[] | null;
}
