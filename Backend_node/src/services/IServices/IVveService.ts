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
     * Gets all VesselVisitExecutions for a specific VVN.
     * @param vvnId - The VVN ID to filter by.
     * @returns Result containing array of VesselVisitExecution DTOs or error.
     */
    getVvesByVvnId(vvnId: string): Promise<Result<IVveDTO[]>>;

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
                    notes?: string): Promise<Result<IVveDTO>>
}