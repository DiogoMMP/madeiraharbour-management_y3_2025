import mongoose, {Schema, Document} from 'mongoose';
import type {IIncidentTypePersistence} from '../../dataschema/IIncidentTypePersistence.js';

/**
 * Mongoose sub-schema for parent incident type reference.
 */
const ParentIncidentTypeSchema = new Schema({
    parentIncidentTypeId: {type: String, required: true},
    level: {type: Number, required: true, min: 1}
}, {_id: false});

/**
 * Mongoose schema for IncidentType aggregate.
 */
const IncidentTypeSchema = new Schema(
    {
        domainId: {
            type: String,
            unique: true,
            required: true,
            index: true
        },
        name: {
            type: String,
            unique: true,
            required: true,
            maxlength: 100
        },
        description: {
            type: String,
            default: null,
            maxlength: 1000
        },
        parentIncidentType: {
            type: ParentIncidentTypeSchema,
            default: null
        },
        severityLevel: {
            type: String,
            required: true
        }
    },
    {
        timestamps: true,
        collection: 'incidentTypes'
    }
);

/**
 * Create index on parentIncidentType.parentIncidentTypeId for efficient queries
 */
IncidentTypeSchema.index({'parentIncidentType.parentIncidentTypeId': 1});

/**
 * Export the Mongoose model
 */
export default mongoose.model<IIncidentTypePersistence & Document>('IncidentType', IncidentTypeSchema);