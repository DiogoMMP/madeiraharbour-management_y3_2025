import mongoose, { Schema, Document } from 'mongoose';
import type { IOperationPlanPersistence } from '../../dataschema/IOperationPlanPersistence.js';

/**
 * Mongoose sub-schema for a dock.
 */
const DockSchema = new Schema({
  dockId: { type: String, required: true }
}, { _id: false });

/**
 * Mongoose sub-schema for a physical resource.
 */
const ResourceSchema = new Schema({
  resourceId: { type: String, required: true },
  dockId: { type: String, required: true },
  assignedStaffId: { type: String, default: null }
}, { _id: false });

/**
 * Mongoose sub-schema for a staff member.
 */
const StaffSchema = new Schema({
  staffId: { type: String, required: true },
  dockId: { type: String, required: true },
  assignedResourceId: { type: String, default: null }
}, { _id: false });

/**
 * Mongoose sub-schema for time window within an operation.
 * Hours in range 1-24.
 */
const TimeWindowSchema = new Schema({
  startHour: { type: Number, required: true, min: 1, max: 24 },
  endHour: { type: Number, required: true, min: 1, max: 24 }
}, { _id: false });

/**
 * Mongoose sub-schema for a single operation.
 * Operations are ordered: Preparing -> Unloading -> Loading
 */
const OperationSchema = new Schema({
  imo: { type: String, required: true },
  operationType: {
    type: String,
    required: true,
    enum: ['Preparing', 'Unloading', 'Loading']
  },
  dockId: { type: String, required: true },
  timeWindow: { type: TimeWindowSchema, required: true },
  assignedResourceId: { type: String, required: true },
  assignedStaffId: { type: String, default: null }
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
 * Mongoose sub-schema for a change log entry (audit trail).
 */
const ChangeLogSchema = new Schema({
  date: { type: DateVOSchema, required: true },
  author: { type: String, required: true },
  reason: { type: String, required: true }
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
    imo: {
      type: String,
      required: true,
      index: true,
      match: /^\d{7}$/  // 7 digit IMO number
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
    docks: {
      type: [DockSchema],
      required: true,
      default: []
    },
    resources: {
      type: [ResourceSchema],
      required: true,
      default: []
    },
    staff: {
      type: [StaffSchema],
      required: true,
      default: []
    },
    operations: {
      type: [OperationSchema],
      required: true,
      default: []
    },
    createdAt: {
      type: DateVOSchema,
      required: true
    },
    changeLogs: {
      type: [ChangeLogSchema],
      required: false,
      default: []
    },
    groupId: {
      type: String,
      required: false,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Compound index for querying plans by target day
OperationPlanSchema.index({ 'day.year': 1, 'day.month': 1, 'day.day': 1 });

const OperationPlanModel = mongoose.model<IOperationPlanPersistence & Document>(
  'OperationPlan',
  OperationPlanSchema
);

export { OperationPlanModel };
export default OperationPlanModel;
