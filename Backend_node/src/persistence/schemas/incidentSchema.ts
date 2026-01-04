import mongoose from 'mongoose';
import type {IIncidentPersistence} from '../../dataschema/IIncidentPersistence.js';

const IncidentSchema = new mongoose.Schema(
    {
        domainId: { type: String, unique: true, required: true },
        incidentTypeId: { type: String, required: true },
        startTime: { type: Date, required: true },
        endTime: { type: Date }, // Optional
        severity: { type: String, required: true }, // Stored as string value of SeverityLevel
        description: { type: String, required: true }, // Stored as string value of IncidentDescription
        userId: { type: String, required: true }, // Maps to creatorId
        affectedVves: [{ type: String }],
        duration: { type: Number },
        status: { type: String, required: true, enum: ['Active', 'Resolved'] }
    },
    {
        timestamps: true,
        collection: 'incidents'
    }
);

export default mongoose.model<IIncidentPersistence & mongoose.Document>('Incident', IncidentSchema);