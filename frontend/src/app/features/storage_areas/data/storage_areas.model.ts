export interface StorageAreaDto {
  id?: number; // database id (optional)
  storageId: string;
  ocuppancy: number;
  storageType: string;
  capacity: number;
  location: string;
  rows: number;
  bays: number;
  tiers: number;
  containerId?: string[] | null;
  distances?: Record<string, number>;
}

export interface StorageAreaCreateDto {
  storageId: string;
  ocuppancy: number;
  storageType: string;
  capacity: number;
  location: string;
  rows: number;
  bays: number;
  tiers: number;
}

export interface StorageAreaUpdateDto {
  storageId: string;
  ocuppancy: number;
  storageType: string;
  capacity: number;
  location: string;
  rows: number;
  bays: number;
  tiers: number;
}
