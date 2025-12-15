import mongoose, { Schema, Document } from 'mongoose';
import type { IOperationPlanPersistence } from '../../dataschema/IOperationPlanPersistence.js';

/**
 * Mongoose sub-schema for assigned resource within an operation.
 */
const AssignedResourceSchema = new Schema({
  resourceId: { type: String, required: true },
  type: { type: String, required: true, enum: ['PhysicalResource', 'Staff'] },
  quantity: { type: Number, required: true, min: 1 }
}, { _id: false });

/**
 * Mongoose sub-schema for time window within an operation.
 */
const TimeWindowSchema = new Schema({
  startHour: { type: Number, required: true, min: 1, max: 24 },
  endHour: { type: Number, required: true, min: 1, max: 24 }
}, { _id: false });

/**
 * Mongoose sub-schema for a single operation.
 */
const OperationSchema = new Schema({
  imo: { type: String, required: true },
  timeWindow: { type: TimeWindowSchema, required: true },
  assignedResource: { type: AssignedResourceSchema, required: true }
}, { _id: false });

/**
 * Mongoose sub-schema for date value object.
 */
const DateVOSchema = new Schema({
  day: { type: Number, required: true, min: 1, max: 31 },
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true }
}, { _id: false });

/**
 * Mongoose schema for OperationPlan aggregate.
 */
const OperationPlanSchema = new Schema(
  {
    domainId: {
      type: String,
      unique: true,
      required: true,
      index: true
    },
    day: {
      type: DateVOSchema,
      required: true,
      index: true
    },
    author: {
      type: String,
      required: true,
      index: true
    },
    algorithm: {
      type: String,
      required: true,
      enum: ['Bruteforce', 'Heuristic', 'Genetic'],
      index: true
    },
    operations: {
      type: [OperationSchema],
      required: true,
      default: []
    },
    createdAt: {
      type: DateVOSchema,
      required: true
    }
  },
  {
    timestamps: true
  }
);

// Compound index for querying plans by target day
OperationPlanSchema.index({ 'day.year': 1, 'day.month': 1, 'day.day': 1 });

export default mongoose.model<IOperationPlanPersistence & Document>(
  'OperationPlan',
  OperationPlanSchema
);

