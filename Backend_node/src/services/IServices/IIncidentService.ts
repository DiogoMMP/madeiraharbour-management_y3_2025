import { Result } from "../../core/logic/Result.js";
import type {IIncidentDTO} from "../../dto/IIncidentDTO.js";

export default interface IIncidentService {
  /**
   * Creates an Incident from the given DTO and persists it.
   * @param dto - Incident input DTO
   * @returns Result containing the created Incident DTO (with assigned id) or an error
   */
  createIncident(dto: IIncidentDTO): Promise<Result<IIncidentDTO>>;

  /**
   * Updates an existing Incident by id using values from the DTO.
   * @param id - The domain id of the Incident to update
   * @param dto - Incident DTO containing fields to update (id inside dto is ignored)
   * @returns Result containing the updated Incident DTO or an error
   */
  updateIncident(id: string, dto: IIncidentDTO): Promise<Result<IIncidentDTO>>;

  /**
   * Retrieves an Incident by its domain id.
   * @param incidentId - The domain id of the Incident (e.g., INC-2025-12345)
   * @returns Result containing the Incident DTO or an error when not found
   */
  getIncident(incidentId: string): Promise<Result<IIncidentDTO>>;

  /**
   * Retrieves all incidents.
   * @returns Result containing an array of Incident DTOs
   */
  getAllIncidents(): Promise<Result<IIncidentDTO[]>>;

  /**
   * Retrieves incidents matching the provided filters.
   * Supported filters include: status, severity, incidentTypeId, start/end date range.
   * @param filters - Arbitrary filter object interpreted by repository layer
   * @returns Result containing an array of matching Incident DTOs
   */
  getFilteredIncidents(filters: any): Promise<Result<IIncidentDTO[]>>;

  // Explicit filter operations
  getIncidentsByVveId(vveId: string): Promise<Result<IIncidentDTO[]>>;
  getIncidentsByDateRange(start: Date, end: Date): Promise<Result<IIncidentDTO[]>>;
  getIncidentsBySeverity(severity: string): Promise<Result<IIncidentDTO[]>>;
  getIncidentsByStatus(status: string): Promise<Result<IIncidentDTO[]>>;
  getIncidentsByType(incidentTypeId: string): Promise<Result<IIncidentDTO[]>>;

  /**
   * Deletes an incident by domain id.
   * @param id - The domain id of the incident to delete
   * @returns Result containing true if deleted, false otherwise
   */
  deleteIncident(id: string): Promise<Result<boolean>>;
}
