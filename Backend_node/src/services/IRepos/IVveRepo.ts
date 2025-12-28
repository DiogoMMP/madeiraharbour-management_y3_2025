import { VesselVisitExecution } from '../../domain/VesselVisitExecution/VesselVisitExecution.js';

export default interface IVveRepo {
    save(vve: VesselVisitExecution): Promise<VesselVisitExecution>;
    findById(id: string): Promise<VesselVisitExecution | null>;
    findAll(): Promise<VesselVisitExecution[]>;
    findByVvnId(vvnId: string): Promise<VesselVisitExecution[]>;
    exists(id: string): Promise<boolean>;
}
