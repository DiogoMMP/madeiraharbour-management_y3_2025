import mongoose, { Schema, Document } from 'mongoose';
import type { IVvePersistence } from '../../dataschema/IVvePersistence.js';

const VesselVisitExecutionLogSchema = new Schema({
    timestamp: { type: Date, required: true },
    userId: { type: String, required: true },
    notes: { type: String, required: true },
    dockId: { type: String, required: false },
    operations: { type: [Object], required: false }
}, {_id: false});

const OperationVveSchema = new Schema({
    imo: { type: String, required: true },
    // operationType is free text (not an enum) to match frontend flexibility
    operationType: { type: String, required: true },
    dockId: { type: String, required: true },
    startISO: { type: Date, required: true },
    endISO: { type: Date, required: true },
    assignedResourceId: { type: String, required: false },
    assignedStaffId: { type: String, required: false },
    status: { type: String, required: true }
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
            type: [VesselVisitExecutionLogSchema],
            required: false,
            default: []
        },
        operations: {
            type: [OperationVveSchema],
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
