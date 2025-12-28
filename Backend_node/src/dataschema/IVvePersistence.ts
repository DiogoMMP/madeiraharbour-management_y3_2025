export interface IVvePersistence {
    _id: string;
    domainId: string;
    vvnId: string;
    vesselIMO: string; // Vessel identifier as per AC
    arrivalTime: Date;
    userId: string;
    status: string;
}
