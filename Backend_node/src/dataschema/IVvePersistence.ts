export interface IVveLogPersistence {
    timestamp: Date;
    userId: string;
    notes: string;
    dockId?: string;
    operations?: IOperationVvePersistence[];
}

interface IOperationVvePersistence {
    imo: string;
    operationType: string;
    dockId: string;
    startISO: Date;
    endISO: Date;
    assignedResourceId?: string;
    assignedStaffId?: string;
    status: string;
}

export interface IVvePersistence {
    _id: string;
    domainId: string;
    vvnId: string;
    vesselIMO: string; // Vessel identifier as per AC
    arrivalTime: Date;
    userId: string;
    status: string;
    dockId?: string;
    log?: IVveLogPersistence[];
    operations?: IOperationVvePersistence[];
}
