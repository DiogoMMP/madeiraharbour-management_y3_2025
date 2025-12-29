import mongoose, { Schema, Document } from 'mongoose';
import type { IVvePersistence } from '../../dataschema/IVvePersistence.js';

const VesselVisitExecutionLogSchema = new Schema({
    timestamp: { type: Date, required: true },
    userId: { type: String, required: true },
    notes: { type: String, required: true }
}, {_id: false});

const VesselVisitExecutionSchema = new Schema(
    {
        domainId: {
            type: String,
            unique: true,
            required: true
        },
        vvnId: {
            type: String,
            required: true
        },
        vesselIMO: {
            type: String,
            required: true,
            index: true
        },
        arrivalTime: {
            type: Date,
            required: true
        },
        userId: {
            type: String,
            required: true
        },
        status: {
            type: String,
            required: true,
            default: 'InProgress'
        },
        dockId: {
            type: String,
            required: false
        },
        log: {
            type: VesselVisitExecutionLogSchema,
            required: false
        }
    },
    {
        timestamps: true,
        collection: 'vesselVisitExecutions'
    }
);

VesselVisitExecutionSchema.index({ vvnId: 1 });
VesselVisitExecutionSchema.index({ vesselIMO: 1 });

export default mongoose.model<IVvePersistence & Document>('VesselVisitExecution', VesselVisitExecutionSchema);
