import type {Repo} from "../../core/infra/Repo.js";
import { Incident } from "../../domain/Incident/Entities/Incident.js";

export default interface IIncidentRepo extends Repo<Incident> {
  save(incident: Incident): Promise<Incident>;
  findByDomainId(incidentId: string): Promise<Incident | null>;
  findAll(): Promise<Incident[]>;
  findByFilters(filters: any): Promise<Incident[]>;
  // Explicit filter methods
  findByVesselId(vesselId: string): Promise<Incident[]>;
  findByVvnId(vvnId: string): Promise<Incident[]>;
  findByVveId(vveId: string): Promise<Incident[]>;
  findByDateRange(start: Date, end: Date): Promise<Incident[]>;
  findBySeverity(severity: string): Promise<Incident[]>;
  findByStatus(status: string): Promise<Incident[]>;
  findByIncidentTypeId(incidentTypeId: string): Promise<Incident[]>;
  deleteById(id: string): Promise<boolean>;
}
