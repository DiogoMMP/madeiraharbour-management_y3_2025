// Interface for IncidentType repository
import type { IncidentType } from "../../domain/IncidentType/Entities/IncidentType.js";

export default interface IIncidentTypeRepo {
    exists(id: string): Promise<boolean>;
    save(incidentType: IncidentType): Promise<IncidentType>;
    update(incidentType: IncidentType): Promise<IncidentType>;
    findById(id: string): Promise<IncidentType | null>;
    findAll(): Promise<IncidentType[]>;
    findByParent(parentIncidentTypeId: string): Promise<IncidentType[]>;
    deleteById(id: string): Promise<boolean>;
    deleteCascade(id: string): Promise<number>;
}
