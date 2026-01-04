import { VesselVisitExecution } from '../../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';

export default interface IVveRepo {
    save(vve: VesselVisitExecution): Promise<VesselVisitExecution>;
    findById(id: string): Promise<VesselVisitExecution | null>;
    findAll(): Promise<VesselVisitExecution[]>;
    findByVvnId(vvnId: string): Promise<VesselVisitExecution[]>;
    exists(id: string): Promise<boolean>;
    updateBerthInfo(vveId: string, dockId: string, actualArrive: string, timestamp: string, userId: string,
                    notes?: string): Promise<VesselVisitExecution | null>;
    updateOperations(vveId: string, operations: any[], operatorId: string, notes?: string): Promise<VesselVisitExecution | null>;
    findByDateRange(startDate: Date, endDate: Date): Promise<VesselVisitExecution[]>;
}
