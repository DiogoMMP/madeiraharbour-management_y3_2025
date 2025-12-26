import mongoose, {Schema, Document} from 'mongoose';
import type {IComplementaryTaskCategoryPersistence} from '../../dataschema/IComplementaryTaskCategory.js';

/**
 * Mongoose sub-schema for task duration.
 */
const TaskDurationSchema = new Schema({
    duration: { type: Number, required: true },
    unit: { type: String, required: true }
}, { _id: false });

/**
 * Mongoose schema for ComplementaryTaskCategory aggregate.
 */
const ComplementaryTaskCategorySchema = new Schema(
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
        duration: {
            type: TaskDurationSchema,
            default: null
        }
    },
    {
        timestamps: true,
        collection: 'complementaryTaskCategories'
    }
);

/**
 * Export the Mongoose model for ComplementaryTaskCategory
 */
export default mongoose.model<IComplementaryTaskCategoryPersistence & Document>('ComplementaryTaskCategory', ComplementaryTaskCategorySchema);
