import type {IIncidentTypeDTO, IIncidentTypeInputDTO} from "../../dto/IIncidentTypeDTO.js";
import {Result} from "../../core/logic/Result.js";

/**
 * Service interface for IncidentType operations.
 * CRUD operations for IncidentType entity:
 * * - Create IncidentType
 * * - Get IncidentType by ID
 * * - Get IncidentTypes by Parent IncidentType ID
 * * - Get all IncidentTypes
 * * - Update IncidentType
 * * - Delete IncidentType by ID
 * * - Delete IncidentTypes by Parent IncidentType ID
 */
export default interface IIncidentTypeService {

    /**
     * Creates and saves an IncidentType.
     * Level is calculated automatically based on parent.
     * @param inputDTO - The IncidentType input data transfer object.
     * @returns Result containing the created IncidentType DTO with the assigned ID.
     */
    createIncidentType(inputDTO: IIncidentTypeInputDTO): Promise<Result<IIncidentTypeDTO>>;

    /**
     * Gets an IncidentType by ID.
     * @param id - The IncidentType ID.
     * @returns Result containing the IncidentType DTO or error.
     */
    getIncidentTypeById(id: string): Promise<Result<IIncidentTypeDTO>>;

    /**
     * Gets IncidentTypes by Parent IncidentType ID.
     * @param parentIncidentTypeId - The Parent IncidentType ID.
     * @returns Result containing array of IncidentType DTOs with the specified parent ID.
     */
    getIncidentTypesByParent(parentIncidentTypeId: string): Promise<Result<IIncidentTypeDTO[]>>;

    /**
     * Gets all IncidentTypes.
     * @returns Result containing array of all IncidentType DTOs.
     */
    getAllIncidentTypes(): Promise<Result<IIncidentTypeDTO[]>>;

    /**
     * Updates an existing IncidentType.
     * Level is recalculated if parent changes.
     * @param inputDTO - The IncidentType input data transfer object with updated data.
     * @returns Result containing the updated IncidentType DTO.
     */
    updateIncidentType(inputDTO: IIncidentTypeInputDTO): Promise<Result<IIncidentTypeDTO>>;

    /**
     * Deletes an IncidentType by ID.
     * @param id - The IncidentType ID.
     * @param cascade - If true, also deletes all descendant incident types recursively.
     * @returns Result indicating success or count of deleted items if cascade=true.
     */
    deleteIncidentTypeById(id: string, cascade?: boolean): Promise<Result<boolean | number>>;
}