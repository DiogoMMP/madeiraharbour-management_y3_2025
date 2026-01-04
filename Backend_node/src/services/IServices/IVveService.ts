import { Result } from '../../core/logic/Result.js';
import type { IVveDTO, IVveInputDTO } from '../../dto/IVveDTO.js';

export default interface IVveService {
    /**
     * Creates and saves a VesselVisitExecution.
     * @param inputDTO - The VesselVisitExecution input data transfer object.
     * @returns Result containing the created VesselVisitExecution DTO with the assigned ID.
     */
    createVve(inputDTO: IVveInputDTO): Promise<Result<IVveDTO>>;

    /**
     * Gets a VesselVisitExecution by ID.
     * @param id - The VesselVisitExecution ID.
     * @returns Result containing the VesselVisitExecution DTO or error.
     */
    getVveById(id: string): Promise<Result<IVveDTO>>;

    /**
     * Gets all VesselVisitExecutions.
     * @returns Result containing array of VesselVisitExecution DTOs or error.
     */
    getAllVves(): Promise<Result<IVveDTO[]>>;

    /**
     * Gets VesselVisitExecutions filtered by date range.
     * @param startDate - The start date (ISO 8601 format).
     * @param endDate - The end date (ISO 8601 format).
     * @returns Result containing array of VesselVisitExecution DTOs or error.
     */
    getVvesByDateRange(startDate: string, endDate: string): Promise<Result<IVveDTO[]>>;

    /**
     * Gets all VesselVisitExecutions for a specific VVN.
     * @param vvnId - The VVN ID to filter by.
     * @returns Result containing array of VesselVisitExecution DTOs or error.
     */
    getVvesByVvnId(vvnId: string): Promise<Result<IVveDTO[]>>;

    /**
     * Marks a VesselVisitExecution as completed.
     * @param id - The VesselVisitExecution ID.
     */
    completeVve(id: string): Promise<Result<IVveDTO>>;

    /**
     * Updates the status of a VesselVisitExecution.
     * @param id - The VesselVisitExecution ID.
     * @param newStatus - The new status to set.
     * @returns Result containing the updated VesselVisitExecution DTO or error.
     */
    updateVveStatus(id: string, newStatus: string): Promise<Result<IVveDTO>>;

    /**
     * Updates the berth information for a specific VesselVisitExecution.
     * @param vveId - The VesselVisitExecution ID.
     * @param dockId - The Dock ID.
     * @param actualArrive - The actual arrival time.
     * @param timestamp - The timestamp of the update.
     * @param userId - The user ID making the update.
     * @param notes - Additional notes for the update.
     * @returns Result containing the updated VesselVisitExecution DTO or error.
     */
    updateBerthInfo(vveId: string, dockId: string, actualArrive: string, timestamp: string, userId: string,
                    notes?: string): Promise<Result<IVveDTO>>;

    /**
     * Updates executed operations for an existing VVE.
     * @param vveId - VVE ID
     * @param operations - array of operation DTOs containing imo, operationType, dockId, startISO, endISO, assignedResourceId, assignedStaffId, status
     * @param operatorId - user performing the update (stored in VVE log)
     * @param notes - optional notes for the update (stored in VVE log)
     * @returns Result containing the updated VesselVisitExecution DTO or error.
     */
    updateVveOperations(vveId: string, operations: any[], operatorId: string, notes?: string): Promise<Result<IVveDTO>>;
}


