export interface IVveLogPersistence {
    timestamp: Date;
    userId: string;
    notes: string;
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
    log?: IVveLogPersistence;
}
