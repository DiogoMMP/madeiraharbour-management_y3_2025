import { Schema, model } from 'mongoose';
import type { IComplementaryTaskRecordPersistence } from '../../dataschema/IComplementaryTaskRecordPersistence.js';

const ComplementaryTaskRecordSchema = new Schema<IComplementaryTaskRecordPersistence>(
  {
    domainId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    taskCategoryId: {
      type: String,
      required: true,
      index: true
    },
    vveId: {
      type: String,
      required: true,
      index: true
    },
    createdBy: {
      type: String,
      required: true
    },
    assignedStaff: {
      type: [String],
      required: true,
      validate: {
        validator: (v: string[]) => Array.isArray(v) && v.length > 0,
        message: 'At least one staff member must be assigned'
      }
    },
    startTime: {
      type: String,
      required: true
    },
    endTime: {
      type: String,
      required: false
    },
    status: {
      type: String,
      required: true,
      enum: ['Scheduled', 'InProgress', 'Completed', 'Cancelled', 'Suspended'],
      default: 'Scheduled'
    },
    executionMode: {
      type: String,
      required: true,
      enum: ['Parallel', 'Blocking']
    },
    notes: {
      type: String,
      required: false
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      required: true,
      default: Date.now
    }
  },
  {
    timestamps: true,
    collection: 'complementaryTaskRecords'
  }
);

// Indexes for efficient queries
ComplementaryTaskRecordSchema.index({ vveId: 1, status: 1 });
ComplementaryTaskRecordSchema.index({ taskCategoryId: 1 });
ComplementaryTaskRecordSchema.index({ createdBy: 1 });
ComplementaryTaskRecordSchema.index({ status: 1, executionMode: 1 });

export default model<IComplementaryTaskRecordPersistence>('ComplementaryTaskRecord', ComplementaryTaskRecordSchema);

