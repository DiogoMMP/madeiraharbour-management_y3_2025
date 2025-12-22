/**
 * Data schema representing the persistence structure of an Incident Type in the database.
 */
export interface IParentIncidentTypePersistence {
    parentIncidentTypeId: string;
    level: number;
}

/**
 * Data schema interface for Incident Type persistence.
 */
export interface IIncidentTypePersistence {
    _id: string;
    domainId: string;
    name: string;
    description: string;
    parentIncidentType?: IParentIncidentTypePersistence;
    severityLevel: string;
}

